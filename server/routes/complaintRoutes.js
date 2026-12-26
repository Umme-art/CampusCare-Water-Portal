const express = require('express');
const { body } = require('express-validator');
const Complaint = require('../models/Complaint');
const Department = require('../models/Department');
const Feedback = require('../models/Feedback');
const Notification = require('../models/Notification');
const Settings = require('../models/Settings');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const WaterCategory = require('../models/WaterCategory');
const WaterStation = require('../models/WaterStation');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const { uploadEvidence } = require('../middleware/upload');
const { validateRequest } = require('../middleware/errorHandler');
const { generateComplaintId } = require('../utils/complaintId');
const { createNotification, notifyAdmins } = require('../utils/notificationHelper');
const { findBestDuplicateMatch } = require('../utils/duplicateDetector');
const {
  COLLEGE_BUILDINGS,
  normalizeCollegeBuilding,
  ensureWaterDefaults,
} = require('../utils/ensureWaterDefaults');
const aiClient = require('../services/aiClient');
const { flushDB } = require('../config/db');

const router = express.Router();

async function attachFeedbackToList(complaints) {
  if (!complaints.length) return [];
  const ids = complaints.map((c) => c._id);
  const feedbacks = await Feedback.find({ complaint: { $in: ids } }).lean();
  const fbMap = new Map(feedbacks.map((f) => [String(f.complaint), f]));
  return complaints.map((c) => {
    const obj = typeof c.toObject === 'function' ? c.toObject() : { ...c };
    obj.feedback = fbMap.get(String(obj._id)) || null;
    return obj;
  });
}

function sanitizeAnonymous(complaintObj, viewer) {
  if (!complaintObj.isAnonymous) return complaintObj;
  const isOwner = viewer && String(viewer._id) === String(complaintObj.student?._id || complaintObj.student);
  const isAdmin = viewer && viewer.role === 'admin';
  if (isOwner || isAdmin) return complaintObj;
  return {
    ...complaintObj,
    student: { fullName: 'Anonymous Student', studentId: 'Hidden' },
  };
}

// Public / Student Complaint Tracking by Complaint ID
router.get('/track/:complaintId', optionalAuth, async (req, res, next) => {
  try {
    const code = req.params.complaintId.trim().toUpperCase();
    const complaint = await Complaint.findOne({ complaintId: code })
      .populate('assignedDepartment', 'name code')
      .populate('assignedStaff', 'fullName email')
      .populate('waterStation', 'stationId building floor locationDescription stationType maintenanceStatus')
      .populate('student', 'fullName studentId department');

    if (!complaint) {
      return res
        .status(404)
        .json({ message: `No complaint found with tracking ID "${code}".` });
    }

    const feedback = await Feedback.findOne({ complaint: complaint._id }).lean();
    const obj = complaint.toObject();
    obj.feedback = feedback || null;
    obj.isOwner =
      Boolean(req.user) && String(req.user._id) === String(complaint.student?._id || complaint.student);

    res.json({ complaint: sanitizeAnonymous(obj, req.user) });
  } catch (err) {
    next(err);
  }
});

// Student submits a new complaint
router.post(
  '/',
  protect,
  authorize('student'),
  uploadEvidence.single('evidenceImage'),
  [
    body('title').trim().isLength({ min: 5, max: 160 }).withMessage('Title must be 5–160 characters'),
    body('description')
      .trim()
      .isLength({ min: 10, max: 3000 })
      .withMessage('Description must be at least 10 characters'),
    body('category').trim().notEmpty().withMessage('Main water category is required'),
    body('priority')
      .isIn(['Low', 'Medium', 'High', 'Urgent'])
      .withMessage('Invalid priority level'),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      await ensureWaterDefaults();
      const {
        title,
        description,
        category,
        subcategory = '',
        department,
        building = '',
        floor = '',
        waterStation = '',
        waterStationCode = '',
        location = '',
        priority,
        isAnonymous,
      } = req.body;

      // Enforce specialized drinking-water category scope
      const categoryDoc = await WaterCategory.findOne({
        name: category.trim(),
        isActive: true,
      }).lean();
      if (!categoryDoc) {
        return res.status(400).json({
          message:
            'Only registered drinking-water categories are accepted (e.g., Water Availability, Water Quality, Tap and Dispenser Problems, Water Purification Issues, Cleanliness and Hygiene).',
        });
      }

      let stationDoc = null;
      if (waterStation) {
        stationDoc = await WaterStation.findById(waterStation).lean().catch(() => null);
      } else if (waterStationCode) {
        stationDoc = await WaterStation.findOne({
          stationId: String(waterStationCode).trim().toUpperCase(),
        }).lean();
      }

      const rawBuildingInput = String(building || stationDoc?.building || '').trim();
      const resolvedBuilding = normalizeCollegeBuilding(rawBuildingInput);
      if (!resolvedBuilding || !COLLEGE_BUILDINGS.includes(resolvedBuilding)) {
        return res.status(400).json({
          message: `Please select a valid college building (${COLLEGE_BUILDINGS.join(', ')}).`,
        });
      }
      const resolvedFloor = String(floor || stationDoc?.floor || '').trim();
      const resolvedStationCode = String(
        stationDoc?.stationId || waterStationCode || ''
      )
        .trim()
        .toUpperCase();
      const resolvedLocation =
        String(location || '').trim() ||
        [resolvedBuilding, resolvedFloor, stationDoc?.locationDescription]
          .filter(Boolean)
          .join(', ');

      if (!resolvedLocation) {
        return res.status(400).json({
          message: 'Please provide the college building / water station location.',
        });
      }

      let deptDoc = null;
      if (department) {
        deptDoc = await Department.findById(department);
      }

      const settings = (await Settings.findOne({ key: 'global' }).lean()) || {
        allowAnonymousComplaints: true,
        duplicateSimilarityThreshold: 0.55,
      };

      const threshold =
        typeof settings.duplicateSimilarityThreshold === 'number'
          ? settings.duplicateSimilarityThreshold
          : 0.55;

      const candidateComplaints = await Complaint.find({
        status: { $ne: 'Rejected' },
        duplicateStatus: { $ne: 'merged' },
      })
        .select(
          'complaintId title description category subcategory building floor waterStationCode location status createdAt supportingCount'
        )
        .lean();

      const serializedCandidates = candidateComplaints.map((c) => ({
        ...c,
        _id: String(c._id),
      }));

      const aiRes = await aiClient.analyzeComplaint({
        title: title.trim(),
        description: description.trim(),
        location: resolvedLocation,
        building: resolvedBuilding,
        floor: resolvedFloor,
        waterStationCode: resolvedStationCode,
        category: category.trim(),
        subcategory: String(subcategory || '').trim(),
        candidates: serializedCandidates,
        threshold,
      });

      let match = null;
      let duplicateMatches = [];

      if (aiRes.ok) {
        duplicateMatches = aiRes.data.duplicateMatches || [];
        if (duplicateMatches.length > 0) {
          const top = duplicateMatches[0];
          match = {
            complaint: {
              _id: top._id,
              complaintId: top.complaintId,
              title: top.title,
              status: top.status,
              createdAt: top.createdAt,
              location: top.location,
              category: top.category,
              subcategory: top.subcategory || '',
              supportingCount: top.supportingCount || 1,
            },
            similarityScore: top.similarityScore,
            breakdown: top.breakdown || {},
          };
        }
      } else {
        match = findBestDuplicateMatch(
          {
            title: title.trim(),
            description: description.trim(),
            category: category.trim(),
            subcategory: String(subcategory || '').trim(),
            building: resolvedBuilding,
            floor: resolvedFloor,
            waterStationCode: resolvedStationCode,
            location: resolvedLocation,
          },
          candidateComplaints,
          threshold
        );
        if (match) {
          duplicateMatches = [
            {
              _id: String(match.complaint._id),
              complaintId: match.complaint.complaintId,
              title: match.complaint.title,
              status: match.complaint.status,
              location: match.complaint.location,
              category: match.complaint.category,
              subcategory: match.complaint.subcategory || '',
              createdAt: match.complaint.createdAt,
              supportingCount: match.complaint.supportingCount || 1,
              similarityScore: match.similarityScore,
              similarityPercent: Math.round(match.similarityScore * 100),
            },
          ];
        }
      }

      const forceSubmit = String(req.body.forceSubmit) === 'true';

      if (match && !forceSubmit) {
        return res.status(409).json({
          duplicateDetected: true,
          message: 'A similar complaint has already been registered.',
          similarityScore: match.similarityScore,
          similarityPercent: Math.round(match.similarityScore * 100),
          breakdown: match.breakdown,
          existingComplaint: {
            _id: match.complaint._id,
            complaintId: match.complaint.complaintId,
            title: match.complaint.title,
            status: match.complaint.status,
            createdAt: match.complaint.createdAt,
            location: match.complaint.location,
            category: match.complaint.category,
            subcategory: match.complaint.subcategory || '',
            supportingCount: match.complaint.supportingCount || 1,
          },
          similarMatches: duplicateMatches.slice(0, 3),
        });
      }

      const anonymousAllowed = settings.allowAnonymousComplaints !== false;
      const finalAnonymous = anonymousAllowed && String(isAnonymous) === 'true';

      const complaintId = await generateComplaintId();
      const evidenceImage = req.file ? `/uploads/${req.file.filename}` : null;

      const isFlaggedDuplicate = Boolean(match && forceSubmit);

      const aiAnalysisPayload = aiRes.ok
        ? {
            predictedCategory: aiRes.data.classification?.predictedCategory || null,
            categoryConfidence: aiRes.data.classification?.confidence || 0,
            categoryExplanation: aiRes.data.classification?.explanation || '',
            predictedSubcategory: aiRes.data.classification?.predictedSubcategory || null,
            subcategoryConfidence: aiRes.data.classification?.subcategoryConfidence || 0,
            subcategoryExplanation: aiRes.data.classification?.subcategoryExplanation || '',
            predictedPriority: aiRes.data.priority?.predictedPriority || null,
            priorityConfidence: aiRes.data.priority?.confidence || 0,
            priorityExplanation: aiRes.data.priority?.explanation || '',
            safetyEscalated: Boolean(aiRes.data.priority?.safetyEscalated),
            safetyNotice: aiRes.data.priority?.safetyNotice || '',
            modelStatus: 'ai_service',
            limitationNote:
              aiRes.data.classification?.limitationNote ||
              aiRes.data.priority?.limitationNote ||
              '',
            similarComplaintRefs: duplicateMatches.slice(0, 3).map((m) => ({
              complaint: m._id || null,
              complaintId: m.complaintId || '',
              title: m.title || '',
              status: m.status || '',
              location: m.location || '',
              similarityScore: m.similarityScore || 0,
            })),
          }
        : {
            predictedCategory: null,
            categoryConfidence: 0,
            categoryExplanation: '',
            predictedSubcategory: null,
            subcategoryConfidence: 0,
            subcategoryExplanation: '',
            predictedPriority: null,
            priorityConfidence: 0,
            priorityExplanation: '',
            safetyEscalated: false,
            safetyNotice: '',
            modelStatus: 'fallback_unavailable',
            limitationNote:
              'Python AI service was unavailable at submission time; baseline duplicate detection was used.',
            similarComplaintRefs: match
              ? [
                  {
                    complaint: match.complaint._id,
                    complaintId: match.complaint.complaintId,
                    title: match.complaint.title,
                    status: match.complaint.status,
                    location: match.complaint.location,
                    similarityScore: match.similarityScore,
                  },
                ]
              : [],
          };

      const complaint = await Complaint.create({
        complaintId,
        title: title.trim(),
        description: description.trim(),
        category: category.trim(),
        subcategory: String(subcategory || '').trim(),
        building: resolvedBuilding,
        floor: resolvedFloor,
        waterStation: stationDoc ? stationDoc._id : null,
        waterStationCode: resolvedStationCode,
        location: resolvedLocation,
        priority,
        status: 'Submitted',
        student: req.user._id,
        assignedDepartment: deptDoc ? deptDoc._id : null,
        evidenceImage,
        isAnonymous: finalAnonymous,
        isDuplicate: isFlaggedDuplicate,
        duplicateStatus: isFlaggedDuplicate ? 'flagged' : 'none',
        duplicateOf: isFlaggedDuplicate ? match.complaint._id : null,
        similarityScore: isFlaggedDuplicate ? match.similarityScore : 0,
        aiAnalysis: aiAnalysisPayload,
        statusHistory: [
          {
            status: 'Submitted',
            note: isFlaggedDuplicate
              ? `Water complaint registered (flagged as ${Math.round(match.similarityScore * 100)}% similar to ${match.complaint.complaintId}).`
              : 'Drinking water complaint registered by student.',
            updatedBy: req.user._id,
            updatedByName: finalAnonymous ? 'Student (Anonymous)' : req.user.fullName,
            updatedAt: new Date(),
          },
        ],
      });

      const populated = await Complaint.findById(complaint._id)
        .populate('assignedDepartment', 'name code')
        .populate('waterStation', 'stationId building floor locationDescription stationType')
        .populate('student', 'fullName studentId');

      await createNotification({
        recipient: req.user._id,
        complaint: complaint._id,
        complaintCode: complaint.complaintId,
        title: 'Complaint Registered',
        message: `Your complaint "${complaint.title}" (${complaint.complaintId}) has been registered.`,
        type: 'registered',
      });

      await notifyAdmins({
        complaint: complaint._id,
        complaintCode: complaint.complaintId,
        title: isFlaggedDuplicate ? 'Potential Duplicate Complaint Flagged' : 'New Campus Complaint',
        message: isFlaggedDuplicate
          ? `${complaint.complaintId}: "${complaint.title}" flagged (${Math.round(match.similarityScore * 100)}% similar to ${match.complaint.complaintId}).`
          : `${complaint.complaintId}: ${complaint.title} (${complaint.priority} priority)`,
        type: 'registered',
      });

      await complaint.save().catch(() => {});
      await flushDB();
      res.status(201).json({
        message: 'Complaint submitted successfully.',
        complaint: populated,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Student's own complaints + summary stats
router.get('/my', protect, authorize('student'), async (req, res, next) => {
  try {
    const query = { student: req.user._id };
    if (req.query.status) query.status = req.query.status;
    if (req.query.category) query.category = req.query.category;
    if (req.query.search) {
      const regex = new RegExp(req.query.search.trim(), 'i');
      query.$or = [{ complaintId: regex }, { title: regex }, { location: regex }];
    }

    const [filtered, allMine] = await Promise.all([
      Complaint.find(query)
        .sort({ createdAt: -1 })
        .populate('assignedDepartment', 'name code')
        .populate('assignedStaff', 'fullName email')
        .populate('waterStation', 'stationId building floor locationDescription'),
      Complaint.find({ student: req.user._id }).select('status category subcategory').lean(),
    ]);

    const withFeedback = await attachFeedbackToList(filtered);

    const countByStatus = {
      Submitted: 0,
      'Under Review': 0,
      'In Progress': 0,
      Resolved: 0,
      Rejected: 0,
    };
    const catCount = new Map();
    allMine.forEach((c) => {
      if (countByStatus[c.status] !== undefined) countByStatus[c.status] += 1;
      if (c.category) catCount.set(c.category, (catCount.get(c.category) || 0) + 1);
    });

    res.json({
      complaints: withFeedback,
      stats: {
        total: allMine.length,
        pending: countByStatus.Submitted + countByStatus['Under Review'],
        inProgress: countByStatus['In Progress'],
        resolved: countByStatus.Resolved,
        rejected: countByStatus.Rejected,
        breakdown: Object.entries(countByStatus).map(([name, value]) => ({ name, value })),
        byCategory: Array.from(catCount.entries()).map(([name, count]) => ({ name, count })),
      },
    });
  } catch (err) {
    next(err);
  }
});

// Admin & Department Staff list complaints with filters
router.get('/', protect, authorize('admin', 'staff'), async (req, res, next) => {
  try {
    const query = {};

    if (req.user.role === 'staff') {
      if (!req.user.assignedDepartment) {
        return res.json({ complaints: [] });
      }
      query.assignedDepartment = req.user.assignedDepartment._id || req.user.assignedDepartment;
    } else if (req.query.department) {
      query.assignedDepartment = req.query.department;
    }

    if (req.query.status) query.status = req.query.status;
    if (req.query.category) query.category = req.query.category;
    if (req.query.subcategory) query.subcategory = req.query.subcategory;
    if (req.query.building) {
      const normalized = normalizeCollegeBuilding(req.query.building);
      query.building = normalized || req.query.building.trim();
    }
    if (req.query.floor) query.floor = new RegExp(req.query.floor.trim(), 'i');
    if (req.query.waterStation) {
      const ws = req.query.waterStation.trim();
      if (/^[a-f\d]{24}$/i.test(ws)) {
        query.waterStation = ws;
      } else {
        query.waterStationCode = new RegExp(ws, 'i');
      }
    }
    if (req.query.priority) query.priority = req.query.priority;
    if (req.query.duplicateStatus) query.duplicateStatus = req.query.duplicateStatus;

    if (req.query.dateFrom || req.query.dateTo) {
      query.createdAt = {};
      if (req.query.dateFrom) query.createdAt.$gte = new Date(req.query.dateFrom);
      if (req.query.dateTo) {
        const end = new Date(req.query.dateTo);
        end.setHours(23, 59, 59, 999);
        query.createdAt.$lte = end;
      }
    }

    if (req.query.search) {
      const regex = new RegExp(req.query.search.trim(), 'i');
      query.$or = [
        { complaintId: regex },
        { title: regex },
        { location: regex },
        { building: regex },
        { waterStationCode: regex },
        { subcategory: regex },
      ];
    }

    const complaints = await Complaint.find(query)
      .sort({ createdAt: -1 })
      .populate('student', 'fullName studentId email department')
      .populate('assignedDepartment', 'name code')
      .populate('assignedStaff', 'fullName email')
      .populate('waterStation', 'stationId building floor locationDescription stationType maintenanceStatus')
      .populate('duplicateOf', 'complaintId title status');

    const withFeedback = await attachFeedbackToList(complaints);
    const sanitized = withFeedback.map((c) => sanitizeAnonymous(c, req.user));

    res.json({ complaints: sanitized });
  } catch (err) {
    next(err);
  }
});

// Single complaint details (RBAC verified)
router.get('/:id', protect, async (req, res, next) => {
  try {
    const complaint = await Complaint.findById(req.params.id)
      .populate('student', 'fullName studentId email department')
      .populate('assignedDepartment', 'name code')
      .populate('assignedStaff', 'fullName email');

    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found.' });
    }

    if (req.user.role === 'student' && String(complaint.student._id) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    if (
      req.user.role === 'staff' &&
      String(complaint.assignedDepartment?._id) !==
        String(req.user.assignedDepartment?._id || req.user.assignedDepartment)
    ) {
      return res.status(403).json({ message: 'Access denied for this department complaint.' });
    }

    const feedback = await Feedback.findOne({ complaint: complaint._id }).lean();
    const obj = complaint.toObject();
    obj.feedback = feedback || null;
    res.json({ complaint: sanitizeAnonymous(obj, req.user) });
  } catch (err) {
    next(err);
  }
});

// Admin assigns complaint to department / staff
router.patch('/:id/assign', protect, authorize('admin'), async (req, res, next) => {
  try {
    const { departmentId, staffId, priority, remark } = req.body;
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found.' });
    }

    const dept = await Department.findById(departmentId);
    if (!dept) {
      return res.status(400).json({ message: 'Valid department is required.' });
    }

    complaint.assignedDepartment = dept._id;
    complaint.assignedStaff = staffId || null;
    if (priority && ['Low', 'Medium', 'High', 'Urgent'].includes(priority)) {
      complaint.priority = priority;
    }

    const settings = await Settings.findOne({ key: 'global' }).lean();
    if (
      complaint.status === 'Submitted' &&
      (!settings || settings.autoMoveToReviewOnAssign !== false)
    ) {
      complaint.status = 'Under Review';
      complaint.statusHistory.push({
        status: 'Under Review',
        note: remark || `Assigned to ${dept.name}.`,
        updatedBy: req.user._id,
        updatedByName: req.user.fullName,
        updatedAt: new Date(),
      });
    }

    if (remark) {
      complaint.remarks.push({
        message: remark,
        author: req.user._id,
        authorName: req.user.fullName,
        authorRole: req.user.role,
        createdAt: new Date(),
      });
    }

    await complaint.save();

    await createNotification({
      recipient: complaint.student,
      complaint: complaint._id,
      complaintCode: complaint.complaintId,
      title: 'Complaint Assigned',
      message: `Your complaint ${complaint.complaintId} has been assigned to ${dept.name}.`,
      type: 'assigned',
    });

    if (staffId) {
      await createNotification({
        recipient: staffId,
        complaint: complaint._id,
        complaintCode: complaint.complaintId,
        title: 'New Assigned Ticket',
        message: `You have been assigned complaint ${complaint.complaintId}: "${complaint.title}".`,
        type: 'assigned',
      });
    } else {
      const deptStaff = await User.find({
        role: 'staff',
        assignedDepartment: dept._id,
        isActive: { $ne: false },
      }).select('_id');
      await Promise.all(
        deptStaff.map((st) =>
          createNotification({
            recipient: st._id,
            complaint: complaint._id,
            complaintCode: complaint.complaintId,
            title: 'Department Ticket Assigned',
            message: `Complaint ${complaint.complaintId} ("${complaint.title}") was routed to ${dept.name}.`,
            type: 'assigned',
          })
        )
      );
    }

    const populated = await Complaint.findById(complaint._id)
      .populate('student', 'fullName studentId email department')
      .populate('assignedDepartment', 'name code')
      .populate('assignedStaff', 'fullName email');

    const feedback = await Feedback.findOne({ complaint: complaint._id }).lean();
    const obj = populated.toObject();
    obj.feedback = feedback || null;

    res.json({ message: 'Complaint assigned.', complaint: obj });
  } catch (err) {
    next(err);
  }
});

// Admin or assigned Department Staff updates complaint status
router.patch(
  '/:id/status',
  protect,
  authorize('admin', 'staff'),
  [
    body('status')
      .isIn(['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected'])
      .withMessage('Invalid status value'),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const { status, remark, rejectionReason } = req.body;
      const complaint = await Complaint.findById(req.params.id);
      if (!complaint) {
        return res.status(404).json({ message: 'Complaint not found.' });
      }

      if (
        req.user.role === 'staff' &&
        String(complaint.assignedDepartment) !==
          String(req.user.assignedDepartment?._id || req.user.assignedDepartment)
      ) {
        return res.status(403).json({
          message: 'You are not authorized to update complaints outside your department.',
        });
      }

      if (status === 'Rejected' && (!rejectionReason || !rejectionReason.trim())) {
        return res.status(400).json({ message: 'Rejection reason is required.' });
      }

      complaint.status = status;
      if (status === 'Rejected') {
        complaint.rejectionReason = rejectionReason.trim();
      }
      if (status === 'Resolved') {
        complaint.resolvedAt = new Date();
      }

      complaint.statusHistory.push({
        status,
        note:
          status === 'Rejected'
            ? `Rejected: ${rejectionReason.trim()}`
            : remark || `Status changed to ${status}.`,
        updatedBy: req.user._id,
        updatedByName: req.user.fullName,
        updatedAt: new Date(),
      });

      if (remark && remark.trim()) {
        complaint.remarks.push({
          message: remark.trim(),
          author: req.user._id,
          authorName: req.user.fullName,
          authorRole: req.user.role,
          createdAt: new Date(),
        });
      }

      await complaint.save();

      await createNotification({
        recipient: complaint.student,
        complaint: complaint._id,
        complaintCode: complaint.complaintId,
        title: status === 'Resolved' ? 'Complaint Resolved!' : `Status Updated: ${status}`,
        message:
          status === 'Resolved'
            ? `Your complaint ${complaint.complaintId} has been resolved. Please share your feedback!`
            : status === 'Rejected'
              ? `Your complaint ${complaint.complaintId} was rejected: ${rejectionReason.trim()}`
              : `Your complaint ${complaint.complaintId} is now "${status}".`,
        type: status === 'Resolved' ? 'resolved' : 'status_change',
      });

      const populated = await Complaint.findById(complaint._id)
        .populate('student', 'fullName studentId email department')
        .populate('assignedDepartment', 'name code')
        .populate('assignedStaff', 'fullName email');

      const feedback = await Feedback.findOne({ complaint: complaint._id }).lean();
      const obj = populated.toObject();
      obj.feedback = feedback || null;

      res.json({
        message: `Complaint status updated to ${status}.`,
        complaint: sanitizeAnonymous(obj, req.user),
      });
    } catch (err) {
      next(err);
    }
  }
);

// Add remark without changing status
router.post(
  '/:id/remarks',
  protect,
  authorize('admin', 'staff'),
  [body('message').trim().notEmpty().withMessage('Remark message cannot be empty')],
  validateRequest,
  async (req, res, next) => {
    try {
      const complaint = await Complaint.findById(req.params.id);
      if (!complaint) {
        return res.status(404).json({ message: 'Complaint not found.' });
      }

      if (
        req.user.role === 'staff' &&
        String(complaint.assignedDepartment) !==
          String(req.user.assignedDepartment?._id || req.user.assignedDepartment)
      ) {
        return res.status(403).json({
          message: 'You are not authorized to comment on complaints outside your department.',
        });
      }

      complaint.remarks.push({
        message: req.body.message.trim(),
        author: req.user._id,
        authorName: req.user.fullName,
        authorRole: req.user.role,
        createdAt: new Date(),
      });

      await complaint.save();

      await createNotification({
        recipient: complaint.student,
        complaint: complaint._id,
        complaintCode: complaint.complaintId,
        title: 'New Administrative Remark',
        message: `${req.user.fullName} added a remark on ${complaint.complaintId}: "${req.body.message.trim()}"`,
        type: 'remark',
      });

      const populated = await Complaint.findById(complaint._id)
        .populate('student', 'fullName studentId email department')
        .populate('assignedDepartment', 'name code')
        .populate('assignedStaff', 'fullName email');

      const feedback = await Feedback.findOne({ complaint: complaint._id }).lean();
      const obj = populated.toObject();
      obj.feedback = feedback || null;

      res.json({
        message: 'Remark added.',
        complaint: sanitizeAnonymous(obj, req.user),
      });
    } catch (err) {
      next(err);
    }
  }
);

// Student supports an existing complaint instead of creating a duplicate
router.post('/:id/support', protect, authorize('student'), async (req, res, next) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return res.status(404).json({ message: 'Existing complaint not found.' });
    }

    const alreadyOwner = String(complaint.student) === String(req.user._id);
    const alreadySupported = (complaint.supportingReports || []).some(
      (r) => String(r.student) === String(req.user._id)
    );

    if (alreadyOwner || alreadySupported) {
      return res.status(200).json({
        message: `You are already linked to ${complaint.complaintId}.`,
        complaint,
        alreadyLinked: true,
      });
    }

    complaint.supportingCount = (complaint.supportingCount || 1) + 1;
    complaint.supportingReports.push({
      student: req.user._id,
      studentName: req.user.fullName,
      complaintId: 'SUPPORT',
      title: req.body.title?.trim() || complaint.title,
      description: req.body.description?.trim() || 'Reported the same campus issue.',
      reportedAt: new Date(),
    });
    complaint.statusHistory.push({
      status: complaint.status,
      note: `Supporting report added by ${req.user.fullName} (total reports: ${complaint.supportingCount}).`,
      updatedBy: req.user._id,
      updatedByName: req.user.fullName,
      updatedAt: new Date(),
    });

    await complaint.save();

    await createNotification({
      recipient: req.user._id,
      complaint: complaint._id,
      complaintCode: complaint.complaintId,
      title: 'Added Support to Existing Complaint',
      message: `Your report has been linked to ${complaint.complaintId} ("${complaint.title}").`,
      type: 'status_change',
    });

    res.json({
      message: `Your report was added to ${complaint.complaintId} (supporting count: ${complaint.supportingCount}).`,
      complaint,
    });
  } catch (err) {
    next(err);
  }
});

// Admin verifies or corrects AI-predicted category & priority (Module 6 feedback loop)
router.patch(
  '/:id/verify-ai',
  protect,
  authorize('admin'),
  [
    body('verifiedCategory').optional().trim().notEmpty().withMessage('Category cannot be empty.'),
    body('verifiedSubcategory').optional().trim(),
    body('verifiedPriority')
      .optional()
      .isIn(['Low', 'Medium', 'High', 'Urgent'])
      .withMessage('Invalid priority.'),
    validateRequest,
  ],
  async (req, res, next) => {
    try {
      const complaint = await Complaint.findById(req.params.id);
      if (!complaint) {
        return res.status(404).json({ message: 'Complaint not found.' });
      }

      const {
        verifiedCategory,
        verifiedSubcategory,
        verifiedPriority,
        verificationNote = '',
        applyToComplaint = true,
      } = req.body;

      const finalCategory = verifiedCategory ? verifiedCategory.trim() : complaint.category;
      const finalSubcategory =
        verifiedSubcategory !== undefined
          ? String(verifiedSubcategory).trim()
          : complaint.subcategory || '';
      const finalPriority = verifiedPriority || complaint.priority;

      const aiPredCat = complaint.aiAnalysis?.predictedCategory;
      const aiPredSub = complaint.aiAnalysis?.predictedSubcategory;
      const aiPredPri = complaint.aiAnalysis?.predictedPriority;

      const categoryCorrected = Boolean(aiPredCat && finalCategory !== aiPredCat);
      const subcategoryCorrected = Boolean(
        aiPredSub && finalSubcategory && finalSubcategory !== aiPredSub
      );
      const priorityCorrected = Boolean(aiPredPri && finalPriority !== aiPredPri);

      complaint.adminVerification = {
        verifiedCategory: finalCategory,
        verifiedSubcategory: finalSubcategory || null,
        verifiedPriority: finalPriority,
        categoryCorrected,
        subcategoryCorrected,
        priorityCorrected,
        verifiedBy: req.user._id,
        verifiedByName: req.user.fullName,
        verifiedAt: new Date(),
        verificationNote: String(verificationNote || '').trim(),
        usedForTraining: false,
      };

      if (applyToComplaint !== false) {
        complaint.category = finalCategory;
        if (finalSubcategory) complaint.subcategory = finalSubcategory;
        complaint.priority = finalPriority;
      }

      complaint.statusHistory.push({
        status: complaint.status,
        note: `Admin verified AI classification (${finalCategory}${
          finalSubcategory ? ` > ${finalSubcategory}` : ''
        } / ${finalPriority})${verificationNote ? `: ${String(verificationNote).trim()}` : ''}`,
        updatedBy: req.user._id,
        updatedByName: req.user.fullName,
        updatedAt: new Date(),
      });

      await complaint.save();
      await flushDB();

      const updated = await Complaint.findById(complaint._id)
        .populate('assignedDepartment', 'name code')
        .populate('waterStation', 'stationId building floor locationDescription stationType')
        .populate('student', 'fullName studentId email department yearSemester')
        .populate('duplicateOf', 'complaintId title status createdAt');

      res.json({
        message: 'AI prediction verified and saved as labelled training feedback.',
        complaint: updated,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Admin permanently deletes a complaint and writes an audit log entry
router.delete('/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    const complaint = await Complaint.findById(req.params.id).populate(
      'student',
      'fullName studentId email'
    );
    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found.' });
    }

    const reason = req.body?.reason?.trim() || 'Removed by administrator.';

    await AuditLog.create({
      action: 'DELETE_COMPLAINT',
      performedBy: req.user._id,
      performedByName: req.user.fullName,
      performedByEmail: req.user.email,
      targetComplaintId: complaint.complaintId,
      targetTitle: complaint.title,
      details: reason,
      snapshot: {
        category: complaint.category,
        location: complaint.location,
        status: complaint.status,
        priority: complaint.priority,
        studentName: complaint.student?.fullName || 'Unknown',
        createdAt: complaint.createdAt,
      },
    });

    await Promise.all([
      Feedback.deleteMany({ complaint: complaint._id }),
      Notification.deleteMany({ complaint: complaint._id }),
      Complaint.updateMany(
        { duplicateOf: complaint._id },
        { $set: { duplicateOf: null, duplicateStatus: 'none', isDuplicate: false } }
      ),
      Complaint.findByIdAndDelete(complaint._id),
    ]);

    res.json({
      message: `Complaint ${complaint.complaintId} permanently deleted and logged.`,
      deletedComplaintId: complaint.complaintId,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
