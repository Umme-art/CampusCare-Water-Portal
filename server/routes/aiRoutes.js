const express = require('express');
const { body } = require('express-validator');
const Complaint = require('../models/Complaint');
const Department = require('../models/Department');
const WaterStation = require('../models/WaterStation');
const Settings = require('../models/Settings');
const { protect, authorize } = require('../middleware/auth');
const { validateRequest } = require('../middleware/errorHandler');
const aiClient = require('../services/aiClient');
const { findBestDuplicateMatch } = require('../utils/duplicateDetector');

const router = express.Router();

function buildFallbackInsights(complaints) {
  const total = complaints.length;
  if (total === 0) {
    return {
      totalAnalyzed: 0,
      summaryMetrics: {
        topCategory: null,
        topSubcategory: null,
        topBuilding: null,
        topStation: null,
        pendingUrgentCount: 0,
        pendingHighPriorityCount: 0,
        potentialDuplicatesCount: 0,
        repeatedStationsCount: 0,
        purificationIssuesCount: 0,
        leakageIssuesCount: 0,
      },
      topCategories: [],
      topSubcategories: [],
      topBuildings: [],
      topStations: [],
      purificationProblems: [],
      recurringLeakages: [],
      pendingUrgentComplaints: [],
      pendingHighPriority: [],
      potentialDuplicates: [],
      monthlyTrends: [],
      textualInsights: [
        'No drinking water complaints registered yet in MongoDB. AI insights will populate automatically once students submit water complaints.',
      ],
    };
  }

  const catMap = new Map();
  const subMap = new Map();
  const bldMap = new Map();
  const stationMap = new Map();
  const purifMap = new Map();
  const leakMap = new Map();
  const pendingUrgentComplaints = [];
  const pendingHighPriority = [];
  const potentialDuplicates = [];
  let purifTotal = 0;
  let leakTotal = 0;
  let resolvedCount = 0;

  complaints.forEach((c) => {
    const issueLabel = c.subcategory || c.category || 'Water Availability';
    const bldLabel = c.building || c.location || 'Unspecified';
    const stationLabel = c.waterStationCode
      ? `${c.waterStationCode} (${bldLabel})`
      : `${bldLabel} — ${c.location || 'Drinking Point'}`;

    catMap.set(c.category, (catMap.get(c.category) || 0) + 1);
    subMap.set(issueLabel, (subMap.get(issueLabel) || 0) + 1);
    bldMap.set(bldLabel, (bldMap.get(bldLabel) || 0) + 1);

    const stKey = stationLabel.toLowerCase();
    if (!stationMap.has(stKey)) {
      stationMap.set(stKey, {
        station: stationLabel,
        stationCode: c.waterStationCode || '',
        building: bldLabel,
        count: 0,
        unresolvedCount: 0,
        topIssue: issueLabel,
      });
    }
    const stEntry = stationMap.get(stKey);
    stEntry.count += 1;
    if (c.status !== 'Resolved' && c.status !== 'Rejected') stEntry.unresolvedCount += 1;

    if (
      c.category === 'Water Purification Issues' ||
      /purif|filter|tds|uv|ro/i.test(issueLabel)
    ) {
      purifTotal += 1;
      purifMap.set(issueLabel, (purifMap.get(issueLabel) || 0) + 1);
    }

    if (/leak/i.test(`${issueLabel} ${c.title} ${c.description}`)) {
      leakTotal += 1;
      if (!leakMap.has(bldLabel)) {
        leakMap.set(bldLabel, {
          location: bldLabel,
          count: 0,
          unresolvedCount: 0,
          latestTitle: c.title,
        });
      }
      const lEntry = leakMap.get(bldLabel);
      lEntry.count += 1;
      if (c.status !== 'Resolved' && c.status !== 'Rejected') lEntry.unresolvedCount += 1;
    }

    if (c.status === 'Resolved') resolvedCount += 1;

    if (c.status !== 'Resolved' && c.status !== 'Rejected') {
      if (c.priority === 'Urgent') pendingUrgentComplaints.push(c);
      if (c.priority === 'Urgent' || c.priority === 'High') pendingHighPriority.push(c);
    }

    if (c.isDuplicate || c.duplicateStatus === 'flagged' || c.duplicateStatus === 'merged') {
      potentialDuplicates.push(c);
    }
  });

  const topCategories = Array.from(catMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
  const topSubcategories = Array.from(subMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
  const topBuildings = Array.from(bldMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
  const topStations = Array.from(stationMap.values()).sort((a, b) => b.count - a.count).slice(0, 8);
  const repeatedStations = topStations.filter((s) => s.count >= 2);
  const purificationProblems = Array.from(purifMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
  const recurringLeakages = Array.from(leakMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const textualInsights = [];
  if (topSubcategories[0]) {
    textualInsights.push(
      `Most frequently reported issue: '${topSubcategories[0].name}' (${topSubcategories[0].count} of ${total} complaints).`
    );
  }
  if (topBuildings[0] && topBuildings[0].count >= 2) {
    textualInsights.push(
      `${topBuildings[0].name} has received multiple drinking water complaints (${topBuildings[0].count} complaints). The administration should inspect the affected water stations.`
    );
  } else if (repeatedStations[0]) {
    textualInsights.push(
      `Water station '${repeatedStations[0].station}' recorded ${repeatedStations[0].count} repeated complaints.`
    );
  } else if (topBuildings[0]) {
    textualInsights.push(
      `${topBuildings[0].name} currently has the highest complaint volume (${topBuildings[0].count}).`
    );
  }
  if (pendingUrgentComplaints.length > 0) {
    textualInsights.push(
      `${pendingUrgentComplaints.length} pending Urgent drinking water complaint(s) require immediate inspection.`
    );
  }
  textualInsights.push(
    `Overall resolution rate across ${total} drinking water complaint(s) is ${Math.round((resolvedCount / total) * 100)}%.`
  );

  return {
    totalAnalyzed: total,
    summaryMetrics: {
      topCategory: topCategories[0]?.name || null,
      topSubcategory: topSubcategories[0]?.name || null,
      topBuilding: topBuildings[0]?.name || null,
      topStation: topStations[0]?.station || null,
      pendingUrgentCount: pendingUrgentComplaints.length,
      pendingHighPriorityCount: pendingHighPriority.length,
      potentialDuplicatesCount: potentialDuplicates.length,
      repeatedStationsCount: repeatedStations.length,
      purificationIssuesCount: purifTotal,
      leakageIssuesCount: leakTotal,
    },
    topCategories,
    topSubcategories,
    topBuildings,
    topStations,
    purificationProblems,
    recurringLeakages,
    pendingUrgentComplaints: pendingUrgentComplaints.slice(0, 10),
    pendingHighPriority: pendingHighPriority.slice(0, 10),
    potentialDuplicates: potentialDuplicates.slice(0, 10),
    monthlyTrends: [],
    textualInsights,
  };
}

// Student / Admin / Staff live drinking-water complaint analysis
router.post(
  '/analyze',
  protect,
  authorize('student', 'admin', 'staff'),
  [
    body('title').optional().isString(),
    body('description').optional().isString(),
    body('location').optional().isString(),
    body('building').optional().isString(),
    body('floor').optional().isString(),
    body('waterStationCode').optional().isString(),
    body('category').optional().isString(),
    body('subcategory').optional().isString(),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const title = String(req.body.title || '').trim();
      const description = String(req.body.description || '').trim();
      const location = String(req.body.location || '').trim();
      const building = String(req.body.building || '').trim();
      const floor = String(req.body.floor || '').trim();
      const waterStationCode = String(req.body.waterStationCode || '').trim();
      const category = String(req.body.category || '').trim();
      const subcategory = String(req.body.subcategory || '').trim();

      if (title.length < 3 && description.length < 5) {
        return res
          .status(400)
          .json({ message: 'Please enter a complaint title or description to analyze.' });
      }

      const settings = (await Settings.findOne({ key: 'global' }).lean()) || {
        duplicateSimilarityThreshold: 0.52,
      };
      const threshold =
        typeof settings.duplicateSimilarityThreshold === 'number'
          ? settings.duplicateSimilarityThreshold
          : 0.52;

      const candidates = await Complaint.find({
        status: { $ne: 'Rejected' },
        duplicateStatus: { $ne: 'merged' },
      })
        .select(
          'complaintId title description category subcategory building floor waterStationCode location status createdAt supportingCount'
        )
        .lean();

      const serializedCandidates = candidates.map((c) => ({
        ...c,
        _id: String(c._id),
      }));

      const aiRes = await aiClient.analyzeComplaint({
        title,
        description,
        location,
        building,
        floor,
        waterStationCode,
        category,
        subcategory,
        candidates: serializedCandidates,
        threshold,
      });

      if (aiRes.ok) {
        return res.json({
          aiAvailable: true,
          ...aiRes.data,
        });
      }

      const fallbackMatch = findBestDuplicateMatch(
        {
          title,
          description,
          category: category || 'Water Availability',
          subcategory,
          building,
          floor,
          waterStationCode,
          location,
        },
        candidates,
        threshold
      );

      const fallbackMatches = fallbackMatch
        ? [
            {
              _id: String(fallbackMatch.complaint._id),
              complaintId: fallbackMatch.complaint.complaintId,
              title: fallbackMatch.complaint.title,
              status: fallbackMatch.complaint.status,
              location: fallbackMatch.complaint.location,
              building: fallbackMatch.complaint.building || '',
              floor: fallbackMatch.complaint.floor || '',
              waterStationCode: fallbackMatch.complaint.waterStationCode || '',
              category: fallbackMatch.complaint.category,
              subcategory: fallbackMatch.complaint.subcategory || '',
              createdAt: fallbackMatch.complaint.createdAt,
              supportingCount: fallbackMatch.complaint.supportingCount || 1,
              similarityScore: fallbackMatch.similarityScore,
              similarityPercent: Math.round(fallbackMatch.similarityScore * 100),
              breakdown: fallbackMatch.breakdown,
            },
          ]
        : [];

      return res.json({
        aiAvailable: false,
        fallbackMessage:
          'Python AI classification service is temporarily unavailable. Baseline duplicate detection remains active; please choose category, subcategory, and priority manually.',
        classification: null,
        priority: null,
        duplicateMatches: fallbackMatches,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Admin AI Insights derived from real MongoDB drinking water complaint records
router.get('/insights', protect, authorize('admin'), async (_req, res, next) => {
  try {
    const [complaints, departments, stations, health] = await Promise.all([
      Complaint.find()
        .sort({ createdAt: -1 })
        .populate('assignedDepartment', 'name code')
        .populate('waterStation', 'stationId building floor locationDescription')
        .populate('duplicateOf', 'complaintId')
        .lean(),
      Department.find().select('name code').lean(),
      WaterStation.find().lean(),
      aiClient.checkAIHealth(),
    ]);

    const serialized = complaints.map((c) => ({
      _id: String(c._id),
      complaintId: c.complaintId,
      title: c.title,
      description: c.description,
      category: c.category,
      subcategory: c.subcategory || '',
      building: c.building || c.waterStation?.building || '',
      floor: c.floor || c.waterStation?.floor || '',
      waterStationCode: c.waterStationCode || c.waterStation?.stationId || '',
      location: c.location,
      priority: c.priority,
      status: c.status,
      departmentName: c.assignedDepartment?.name || 'Unassigned',
      isDuplicate: Boolean(c.isDuplicate),
      duplicateStatus: c.duplicateStatus || 'none',
      similarityScore: c.similarityScore || 0,
      originalComplaintId: c.duplicateOf?.complaintId || '',
      createdAt: c.createdAt,
    }));

    const [verifiedCount, correctedCount] = await Promise.all([
      Complaint.countDocuments({ 'adminVerification.verifiedAt': { $ne: null } }),
      Complaint.countDocuments({
        $or: [
          { 'adminVerification.categoryCorrected': true },
          { 'adminVerification.subcategoryCorrected': true },
          { 'adminVerification.priorityCorrected': true },
        ],
      }),
    ]);

    const aiRes = await aiClient.generateInsights({
      complaints: serialized,
      departments: departments.map((d) => ({ _id: String(d._id), name: d.name })),
      stations: stations.map((s) => ({
        stationId: s.stationId,
        building: s.building,
        floor: s.floor,
        maintenanceStatus: s.maintenanceStatus,
      })),
    });

    if (aiRes.ok) {
      return res.json({
        aiServiceOnline: true,
        modelMeta: health.models || null,
        verifiedFeedbackStats: { verifiedCount, correctedCount },
        ...aiRes.data,
      });
    }

    const fallback = buildFallbackInsights(serialized);
    return res.json({
      aiServiceOnline: false,
      modelMeta: null,
      verifiedFeedbackStats: { verifiedCount, correctedCount },
      ...fallback,
    });
  } catch (err) {
    next(err);
  }
});

// Admin triggers model retraining using ONLY admin-verified records
router.post('/retrain', protect, authorize('admin'), async (_req, res, next) => {
  try {
    const verifiedComplaints = await Complaint.find({
      'adminVerification.verifiedAt': { $ne: null },
    })
      .select('title description category subcategory priority adminVerification')
      .lean();

    const verifiedRecords = verifiedComplaints.map((c) => ({
      title: c.title,
      description: c.description,
      category: c.adminVerification?.verifiedCategory || c.category,
      subcategory: c.adminVerification?.verifiedSubcategory || c.subcategory || '',
      priority: c.adminVerification?.verifiedPriority || c.priority,
    }));

    const aiRes = await aiClient.retrainModels({ verifiedRecords });
    if (!aiRes.ok) {
      return res.status(503).json({
        message: 'Python AI service is currently offline and cannot retrain models.',
      });
    }

    if (verifiedComplaints.length > 0) {
      await Complaint.updateMany(
        { _id: { $in: verifiedComplaints.map((c) => c._id) } },
        { $set: { 'adminVerification.usedForTraining': true } }
      );
    }

    res.json({
      message: `Drinking Water AI models retrained with ${verifiedRecords.length} admin-verified record(s).`,
      models: aiRes.data.models,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
