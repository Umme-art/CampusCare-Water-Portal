const express = require('express');
const { body } = require('express-validator');
const Complaint = require('../models/Complaint');
const Department = require('../models/Department');
const Feedback = require('../models/Feedback');
const Settings = require('../models/Settings');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { protect, authorize } = require('../middleware/auth');
const { validateRequest } = require('../middleware/errorHandler');
const { createNotification } = require('../utils/notificationHelper');
const {
  COLLEGE_BUILDINGS,
  normalizeCollegeBuilding,
  ensureWaterDefaults,
} = require('../utils/ensureWaterDefaults');

const router = express.Router();

router.use(protect, authorize('admin'));

// Admin Dashboard & Reports Analytics
router.get('/analytics', async (_req, res, next) => {
  try {
    await ensureWaterDefaults();
    const [
      allComplaints,
      departments,
      recentComplaints,
      recentFeedback,
      ratingAgg,
    ] = await Promise.all([
      Complaint.find()
        .populate('waterStation', 'stationId building floor locationDescription')
        .select(
          'status category subcategory building floor location waterStation waterStationCode priority assignedDepartment createdAt resolvedAt isDuplicate duplicateStatus'
        )
        .lean(),
      Department.find().select('name code').lean(),
      Complaint.find()
        .sort({ createdAt: -1 })
        .limit(8)
        .populate('student', 'fullName studentId email')
        .populate('assignedDepartment', 'name code')
        .populate('assignedStaff', 'fullName email')
        .populate('waterStation', 'stationId building floor locationDescription')
        .lean(),
      Feedback.find()
        .sort({ createdAt: -1 })
        .limit(20)
        .populate('complaint', 'complaintId title')
        .populate('student', 'fullName studentId')
        .populate('department', 'name')
        .lean(),
      Feedback.aggregate([{ $group: { _id: null, avg: { $avg: '$rating' } } }]),
    ]);

    let pending = 0;
    let inProgress = 0;
    let resolved = 0;
    let rejected = 0;
    let urgent = 0;
    let duplicatesDetected = 0;
    let flaggedDuplicates = 0;

    const categoryMap = new Map();
    const subcategoryMap = new Map();
    const buildingStatsMap = new Map(
      COLLEGE_BUILDINGS.map((b) => [
        b,
        {
          name: b,
          total: 0,
          count: 0,
          pending: 0,
          inProgress: 0,
          resolved: 0,
          urgent: 0,
          recurring: false,
        },
      ])
    );
    const stationFreqMap = new Map();
    const priorityMap = new Map([
      ['Low', 0],
      ['Medium', 0],
      ['High', 0],
      ['Urgent', 0],
    ]);
    const deptNameMap = new Map(departments.map((d) => [String(d._id), d.name]));
    const deptStats = new Map();

    departments.forEach((d) => {
      deptStats.set(d.name, { name: d.name, total: 0, resolved: 0 });
    });

    const monthlyMap = new Map();
    const now = new Date();
    for (let i = 5; i >= 0; i -= 1) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = dt.toLocaleString('en-US', { month: 'short', year: '2-digit' });
      monthlyMap.set(label, { month: label, submitted: 0, resolved: 0 });
    }

    allComplaints.forEach((c) => {
      if (c.status === 'Submitted' || c.status === 'Under Review') pending += 1;
      else if (c.status === 'In Progress') inProgress += 1;
      else if (c.status === 'Resolved') resolved += 1;
      else if (c.status === 'Rejected') rejected += 1;

      if (c.priority === 'Urgent' && c.status !== 'Resolved' && c.status !== 'Rejected') {
        urgent += 1;
      }

      if (c.isDuplicate || c.duplicateStatus === 'flagged' || c.duplicateStatus === 'merged') {
        duplicatesDetected += 1;
      }
      if (c.duplicateStatus === 'flagged') {
        flaggedDuplicates += 1;
      }

      categoryMap.set(c.category, (categoryMap.get(c.category) || 0) + 1);
      if (c.subcategory) {
        subcategoryMap.set(c.subcategory, (subcategoryMap.get(c.subcategory) || 0) + 1);
      }

      const bName =
        normalizeCollegeBuilding(c.building || c.waterStation?.building || '') ||
        c.building ||
        '';
      if (bName) {
        if (!buildingStatsMap.has(bName)) {
          buildingStatsMap.set(bName, {
            name: bName,
            total: 0,
            count: 0,
            pending: 0,
            inProgress: 0,
            resolved: 0,
            urgent: 0,
            recurring: false,
          });
        }
        const bEntry = buildingStatsMap.get(bName);
        bEntry.total += 1;
        bEntry.count += 1;
        if (c.status === 'Submitted' || c.status === 'Under Review') bEntry.pending += 1;
        else if (c.status === 'In Progress') bEntry.inProgress += 1;
        else if (c.status === 'Resolved') bEntry.resolved += 1;
        if (c.priority === 'Urgent' && c.status !== 'Resolved' && c.status !== 'Rejected') {
          bEntry.urgent += 1;
        }
        bEntry.recurring = bEntry.total >= 2;
      }

      const stCode = c.waterStationCode || c.waterStation?.stationId || '';
      const stKey = stCode || `${bName || c.location}::${c.floor || ''}::${c.location}`;
      if (stKey) {
        if (!stationFreqMap.has(stKey)) {
          stationFreqMap.set(stKey, {
            stationId: stCode || 'Unlinked Station',
            building: bName || c.location || 'Unspecified',
            floor: c.floor || c.waterStation?.floor || '',
            location: c.waterStation?.locationDescription || c.location || '',
            totalComplaints: 0,
            openComplaints: 0,
            latestIssue: c.subcategory || c.category,
          });
        }
        const stEntry = stationFreqMap.get(stKey);
        stEntry.totalComplaints += 1;
        if (c.status !== 'Resolved' && c.status !== 'Rejected') {
          stEntry.openComplaints += 1;
        }
      }
      priorityMap.set(c.priority, (priorityMap.get(c.priority) || 0) + 1);

      const dName = deptNameMap.get(String(c.assignedDepartment)) || 'Unassigned';
      if (!deptStats.has(dName)) {
        deptStats.set(dName, { name: dName, total: 0, resolved: 0 });
      }
      const entry = deptStats.get(dName);
      entry.total += 1;
      if (c.status === 'Resolved') entry.resolved += 1;

      const createdLabel = new Date(c.createdAt).toLocaleString('en-US', {
        month: 'short',
        year: '2-digit',
      });
      if (monthlyMap.has(createdLabel)) {
        monthlyMap.get(createdLabel).submitted += 1;
      }
      if (c.status === 'Resolved' && c.resolvedAt) {
        const resLabel = new Date(c.resolvedAt).toLocaleString('en-US', {
          month: 'short',
          year: '2-digit',
        });
        if (monthlyMap.has(resLabel)) {
          monthlyMap.get(resLabel).resolved += 1;
        }
      }
    });

    const avgRating = ratingAgg[0]?.avg ? Number(ratingAgg[0].avg.toFixed(1)) : 0;

    res.json({
      summary: {
        total: allComplaints.length,
        pending,
        inProgress,
        resolved,
        rejected,
        urgent,
        duplicatesDetected,
        flaggedDuplicates,
        avgRating,
      },
      byCategory: Array.from(categoryMap.entries()).map(([name, count]) => ({ name, count })),
      bySubcategory: Array.from(subcategoryMap.entries()).map(([name, count]) => ({ name, count })),
      byBuilding: Array.from(buildingStatsMap.values()),
      frequentStations: Array.from(stationFreqMap.values())
        .sort((a, b) => b.totalComplaints - a.totalComplaints)
        .slice(0, 8),
      byPriority: Array.from(priorityMap.entries()).map(([name, count]) => ({ name, count })),
      byDepartment: Array.from(deptStats.values()),
      monthlyTrend: Array.from(monthlyMap.values()),
      recentComplaints,
      recentFeedback,
    });
  } catch (err) {
    next(err);
  }
});

// List Students or Department Staff
router.get('/users', async (req, res, next) => {
  try {
    const query = {};
    if (req.query.role) {
      query.role = req.query.role;
    } else {
      query.role = { $in: ['student', 'staff'] };
    }
    if (req.query.search) {
      const regex = new RegExp(req.query.search.trim(), 'i');
      query.$or = [{ fullName: regex }, { email: regex }, { studentId: regex }];
    }

    const [users, complaintAgg, staffAgg] = await Promise.all([
      User.find(query)
        .sort({ createdAt: -1 })
        .populate('assignedDepartment', 'name code')
        .lean(),
      Complaint.aggregate([{ $group: { _id: '$student', count: { $sum: 1 } } }]),
      Complaint.aggregate([
        { $match: { assignedDepartment: { $ne: null } } },
        { $group: { _id: '$assignedDepartment', count: { $sum: 1 } } },
      ]),
    ]);

    const studentCompMap = new Map(complaintAgg.map((c) => [String(c._id), c.count]));
    const deptCompMap = new Map(staffAgg.map((c) => [String(c._id), c.count]));

    const enriched = users.map((u) => {
      const copy = { ...u };
      delete copy.passwordHash;
      copy.complaintCount =
        u.role === 'student'
          ? studentCompMap.get(String(u._id)) || 0
          : deptCompMap.get(String(u.assignedDepartment?._id || u.assignedDepartment)) || 0;
      return copy;
    });

    res.json({ users: enriched });
  } catch (err) {
    next(err);
  }
});

// Admin creates a Department Staff account
router.post(
  '/staff',
  [
    body('fullName').trim().notEmpty().withMessage('Full name is required'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('departmentId').notEmpty().withMessage('Service department is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const { fullName, email, departmentId, password } = req.body;
      const existing = await User.findOne({ email: email.toLowerCase() });
      if (existing) {
        return res.status(409).json({ message: 'An account with this email already exists.' });
      }
      const dept = await Department.findById(departmentId);
      if (!dept) {
        return res.status(400).json({ message: 'Selected department does not exist.' });
      }

      const passwordHash = await User.hashPassword(password);
      const staffUser = await User.create({
        fullName: fullName.trim(),
        email: email.toLowerCase().trim(),
        role: 'staff',
        department: dept.name,
        assignedDepartment: dept._id,
        passwordHash,
      });

      res.status(201).json({
        message: 'Department staff account created.',
        user: staffUser,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.patch('/users/:id/status', async (req, res, next) => {
  try {
    if (String(req.params.id) === String(req.user._id)) {
      return res.status(400).json({ message: 'You cannot suspend your own admin account.' });
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive: Boolean(req.body.isActive) },
      { new: true }
    );
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

router.get('/settings', async (_req, res, next) => {
  try {
    const settings = await Settings.findOneAndUpdate(
      { key: 'global' },
      { $setOnInsert: { key: 'global' } },
      { new: true, upsert: true }
    );
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

router.put('/settings', async (req, res, next) => {
  try {
    const updates = {};
    ['campusName', 'supportEmail', 'supportPhone', 'campusAddress'].forEach((k) => {
      if (req.body[k] !== undefined) updates[k] = String(req.body[k]).trim();
    });
    if (req.body.allowAnonymousComplaints !== undefined) {
      updates.allowAnonymousComplaints = Boolean(req.body.allowAnonymousComplaints);
    }
    if (req.body.autoMoveToReviewOnAssign !== undefined) {
      updates.autoMoveToReviewOnAssign = Boolean(req.body.autoMoveToReviewOnAssign);
    }
    if (req.body.duplicateSimilarityThreshold !== undefined) {
      const parsed = Number(req.body.duplicateSimilarityThreshold);
      if (!Number.isNaN(parsed)) {
        updates.duplicateSimilarityThreshold = Math.min(0.95, Math.max(0.25, parsed));
      }
    }

    const settings = await Settings.findOneAndUpdate(
      { key: 'global' },
      { $set: updates },
      { new: true, upsert: true }
    );
    res.json({ message: 'Settings updated.', settings });
  } catch (err) {
    next(err);
  }
});

// List flagged, merged, and dismissed duplicate complaints
router.get('/duplicates', async (_req, res, next) => {
  try {
    const duplicates = await Complaint.find({
      $or: [
        { isDuplicate: true },
        { duplicateStatus: { $in: ['flagged', 'merged', 'dismissed'] } },
      ],
    })
      .sort({ createdAt: -1 })
      .populate('student', 'fullName studentId email department')
      .populate('assignedDepartment', 'name code')
      .populate({
        path: 'duplicateOf',
        select:
          'complaintId title description category location status priority createdAt supportingCount student',
        populate: { path: 'student', select: 'fullName studentId' },
      });

    res.json({ duplicates });
  } catch (err) {
    next(err);
  }
});

// Merge duplicate complaint into the original complaint while preserving history
router.post('/duplicates/:id/merge', async (req, res, next) => {
  try {
    const duplicate = await Complaint.findById(req.params.id).populate(
      'student',
      'fullName studentId'
    );
    if (!duplicate) {
      return res.status(404).json({ message: 'Duplicate complaint not found.' });
    }
    if (duplicate.duplicateStatus === 'merged') {
      return res.status(400).json({ message: 'This complaint has already been merged.' });
    }

    const targetId = req.body.originalId || duplicate.duplicateOf;
    if (!targetId) {
      return res.status(400).json({ message: 'Original complaint reference is missing.' });
    }

    const original = await Complaint.findById(targetId);
    if (!original) {
      return res.status(404).json({ message: 'Original complaint no longer exists.' });
    }
    if (String(original._id) === String(duplicate._id)) {
      return res.status(400).json({ message: 'Cannot merge a complaint into itself.' });
    }

    original.supportingCount = (original.supportingCount || 1) + 1;
    original.supportingReports.push({
      student: duplicate.student?._id || duplicate.student,
      studentName: duplicate.isAnonymous
        ? 'Anonymous Student'
        : duplicate.student?.fullName || 'Student',
      complaintId: duplicate.complaintId,
      title: duplicate.title,
      description: duplicate.description,
      reportedAt: duplicate.createdAt,
    });
    original.statusHistory.push({
      status: original.status,
      note: `Merged duplicate complaint ${duplicate.complaintId} ("${duplicate.title}") into this complaint. Total supporting reports: ${original.supportingCount}.`,
      updatedBy: req.user._id,
      updatedByName: req.user.fullName,
      updatedAt: new Date(),
    });
    original.remarks.push({
      message: `Merged duplicate report ${duplicate.complaintId} submitted on ${new Date(duplicate.createdAt).toLocaleDateString()}.`,
      author: req.user._id,
      authorName: req.user.fullName,
      authorRole: 'admin',
      createdAt: new Date(),
    });
    await original.save();

    duplicate.isDuplicate = true;
    duplicate.duplicateStatus = 'merged';
    duplicate.duplicateOf = original._id;
    duplicate.statusHistory.push({
      status: duplicate.status,
      note: `Merged into original complaint ${original.complaintId} by ${req.user.fullName}. History preserved.`,
      updatedBy: req.user._id,
      updatedByName: req.user.fullName,
      updatedAt: new Date(),
    });
    duplicate.remarks.push({
      message: `Your report was merged into existing complaint ${original.complaintId} (${original.status}) for unified tracking.`,
      author: req.user._id,
      authorName: req.user.fullName,
      authorRole: 'admin',
      createdAt: new Date(),
    });
    await duplicate.save();

    await AuditLog.create({
      action: 'MERGE_DUPLICATE',
      performedBy: req.user._id,
      performedByName: req.user.fullName,
      performedByEmail: req.user.email,
      targetComplaintId: duplicate.complaintId,
      targetTitle: duplicate.title,
      relatedComplaintId: original.complaintId,
      details: `Merged ${duplicate.complaintId} into ${original.complaintId}.`,
    });

    await createNotification({
      recipient: duplicate.student?._id || duplicate.student,
      complaint: original._id,
      complaintCode: original.complaintId,
      title: 'Complaint Merged with Existing Case',
      message: `Your complaint ${duplicate.complaintId} was merged into ${original.complaintId} ("${original.title}").`,
      type: 'status_change',
    });

    res.json({
      message: `Merged ${duplicate.complaintId} into ${original.complaintId} successfully.`,
      duplicate,
      original,
    });
  } catch (err) {
    next(err);
  }
});

// Dismiss duplicate flag so complaint stands independently
router.post('/duplicates/:id/dismiss', async (req, res, next) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found.' });
    }

    const prevRef = complaint.duplicateOf ? String(complaint.duplicateOf) : '';
    complaint.isDuplicate = false;
    complaint.duplicateStatus = 'dismissed';
    complaint.duplicateOf = null;
    complaint.statusHistory.push({
      status: complaint.status,
      note: `Duplicate flag dismissed by ${req.user.fullName}; confirmed as a distinct complaint.`,
      updatedBy: req.user._id,
      updatedByName: req.user.fullName,
      updatedAt: new Date(),
    });
    await complaint.save();

    await AuditLog.create({
      action: 'DISMISS_DUPLICATE',
      performedBy: req.user._id,
      performedByName: req.user.fullName,
      performedByEmail: req.user.email,
      targetComplaintId: complaint.complaintId,
      targetTitle: complaint.title,
      relatedComplaintId: prevRef,
      details: 'Duplicate flag dismissed; retained as independent complaint.',
    });

    res.json({
      message: `Duplicate flag dismissed for ${complaint.complaintId}.`,
      complaint,
    });
  } catch (err) {
    next(err);
  }
});

// Admin Audit Logs (deletions, duplicate merges, dismissals)
router.get('/audit-logs', async (_req, res, next) => {
  try {
    const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(100).lean();
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
