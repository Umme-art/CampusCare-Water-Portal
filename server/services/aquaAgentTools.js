const Complaint = require('../models/Complaint');
const Department = require('../models/Department');
const Settings = require('../models/Settings');
const WaterCategory = require('../models/WaterCategory');
const WaterStation = require('../models/WaterStation');
const aiClient = require('./aiClient');
const { generateComplaintId } = require('../utils/complaintId');
const { createNotification, notifyAdmins } = require('../utils/notificationHelper');
const { findBestDuplicateMatch } = require('../utils/duplicateDetector');
const {
  COLLEGE_BUILDINGS,
  normalizeCollegeBuilding,
  ensureWaterDefaults,
} = require('../utils/ensureWaterDefaults');
const { flushDB } = require('../config/db');

const SAFETY_TERMS = [
  'yellow',
  'muddy',
  'mud',
  'dirty',
  'smell',
  'odor',
  'odour',
  'taste',
  'contamination',
  'contaminated',
  'sewage',
  'worm',
  'insect',
  'algae',
  'chemical',
  'sick',
  'ill',
  'nausea',
];

const SAFETY_ADVISORY =
  'Water Safety Advisory: Please do NOT drink from the affected water source until authorized campus maintenance/health staff have inspected and tested it. AquaAI cannot confirm whether water is safe or unsafe without proper physical inspection and laboratory testing.';

function hasSafetyConcern(text = '', category = '', subcategory = '') {
  const lower = `${text} ${category} ${subcategory}`.toLowerCase();
  if (
    subcategory === 'Suspected contamination' ||
    subcategory === 'Dirty or muddy water' ||
    subcategory === 'Unpleasant smell' ||
    subcategory === 'Unusual taste' ||
    subcategory === 'Discolored water'
  ) {
    return true;
  }
  return SAFETY_TERMS.some((t) => lower.includes(t));
}

function heuristicClassify(text = '') {
  const l = text.toLowerCase();
  if (/(contaminat|sewage|worm|insect|algae|sick|nausea|chemical)/.test(l)) {
    return {
      predictedCategory: 'Water Quality',
      confidence: 0.72,
      predictedSubcategory: 'Suspected contamination',
      subcategoryConfidence: 0.7,
      predictedPriority: 'Urgent',
      priorityConfidence: 0.78,
      explanation: 'Matched contamination/health risk indicators in complaint text.',
      safetyEscalated: true,
      safetyNotice: SAFETY_ADVISORY,
      source: 'fallback_rules',
    };
  }
  if (/(yellow|brown|discolor|color|colour)/.test(l)) {
    return {
      predictedCategory: 'Water Quality',
      confidence: 0.68,
      predictedSubcategory: 'Discolored water',
      subcategoryConfidence: 0.66,
      predictedPriority: 'High',
      priorityConfidence: 0.65,
      explanation: 'Matched water discoloration terms.',
      safetyEscalated: true,
      safetyNotice: SAFETY_ADVISORY,
      source: 'fallback_rules',
    };
  }
  if (/(muddy|mud|dirty|turbid|sediment|silt)/.test(l)) {
    return {
      predictedCategory: 'Water Quality',
      confidence: 0.68,
      predictedSubcategory: 'Dirty or muddy water',
      subcategoryConfidence: 0.66,
      predictedPriority: 'Urgent',
      priorityConfidence: 0.68,
      explanation: 'Matched dirty/muddy water indicators.',
      safetyEscalated: true,
      safetyNotice: SAFETY_ADVISORY,
      source: 'fallback_rules',
    };
  }
  if (/(smell|odor|odour|stink|foul)/.test(l)) {
    return {
      predictedCategory: 'Water Quality',
      confidence: 0.65,
      predictedSubcategory: 'Unpleasant smell',
      subcategoryConfidence: 0.62,
      predictedPriority: 'High',
      priorityConfidence: 0.64,
      explanation: 'Matched unpleasant odor indicators.',
      safetyEscalated: true,
      safetyNotice: SAFETY_ADVISORY,
      source: 'fallback_rules',
    };
  }
  if (/(taste|bitter|salty|sour|metallic|strange taste)/.test(l)) {
    return {
      predictedCategory: 'Water Quality',
      confidence: 0.65,
      predictedSubcategory: 'Unusual taste',
      subcategoryConfidence: 0.62,
      predictedPriority: 'High',
      priorityConfidence: 0.64,
      explanation: 'Matched unusual taste indicators.',
      safetyEscalated: true,
      safetyNotice: SAFETY_ADVISORY,
      source: 'fallback_rules',
    };
  }
  if (/(purifier|filter|ro |uv |tds|filtration)/.test(l)) {
    const isFilter = /filter|cartridge/.test(l);
    return {
      predictedCategory: 'Water Purification Issues',
      confidence: 0.68,
      predictedSubcategory: isFilter ? 'Filter replacement required' : 'Purifier not working',
      subcategoryConfidence: 0.64,
      predictedPriority: 'High',
      priorityConfidence: 0.6,
      explanation: 'Matched water purifier/filtration terms.',
      safetyEscalated: false,
      safetyNotice: '',
      source: 'fallback_rules',
    };
  }
  if (/(leak|leaking|leakage|drip|dripping)/.test(l)) {
    return {
      predictedCategory: 'Tap and Dispenser Problems',
      confidence: 0.72,
      predictedSubcategory: 'Water leakage',
      subcategoryConfidence: 0.7,
      predictedPriority: 'High',
      priorityConfidence: 0.66,
      explanation: 'Matched water leakage terms.',
      safetyEscalated: false,
      safetyNotice: '',
      source: 'fallback_rules',
    };
  }
  if (/(cooler)/.test(l)) {
    return {
      predictedCategory: 'Tap and Dispenser Problems',
      confidence: 0.68,
      predictedSubcategory: 'Damaged water cooler',
      subcategoryConfidence: 0.64,
      predictedPriority: 'Medium',
      priorityConfidence: 0.62,
      explanation: 'Matched water cooler hardware terms.',
      safetyEscalated: false,
      safetyNotice: '',
      source: 'fallback_rules',
    };
  }
  if (/(tap|faucet|nozzle|spout)/.test(l) && /(broken|broke|damaged|stuck|crack|missing)/.test(l)) {
    return {
      predictedCategory: 'Tap and Dispenser Problems',
      confidence: 0.7,
      predictedSubcategory: 'Broken water tap',
      subcategoryConfidence: 0.68,
      predictedPriority: 'Medium',
      priorityConfidence: 0.65,
      explanation: 'Matched broken drinking water tap indicators.',
      safetyEscalated: false,
      safetyNotice: '',
      source: 'fallback_rules',
    };
  }
  if (/(dispenser)/.test(l) && /(empty|refill|ran out|dry)/.test(l)) {
    return {
      predictedCategory: 'Water Availability',
      confidence: 0.68,
      predictedSubcategory: 'Water dispenser empty',
      subcategoryConfidence: 0.66,
      predictedPriority: 'Medium',
      priorityConfidence: 0.64,
      explanation: 'Matched empty water dispenser terms.',
      safetyEscalated: false,
      safetyNotice: '',
      source: 'fallback_rules',
    };
  }
  if (/(dispenser)/.test(l)) {
    return {
      predictedCategory: 'Tap and Dispenser Problems',
      confidence: 0.64,
      predictedSubcategory: 'Dispenser not working',
      subcategoryConfidence: 0.6,
      predictedPriority: 'Medium',
      priorityConfidence: 0.6,
      explanation: 'Matched dispenser malfunction terms.',
      safetyEscalated: false,
      safetyNotice: '',
      source: 'fallback_rules',
    };
  }
  if (/(tank|hygiene|waste|garbage|trash|moss|unclean|clean)/.test(l)) {
    const sub = /tank/.test(l)
      ? 'Dirty water tank'
      : /waste|garbage|trash|cups|litter/.test(l)
        ? 'Waste accumulation near water station'
        : 'Unclean drinking area';
    return {
      predictedCategory: 'Cleanliness and Hygiene',
      confidence: 0.64,
      predictedSubcategory: sub,
      subcategoryConfidence: 0.6,
      predictedPriority: /tank/.test(l) ? 'High' : 'Medium',
      priorityConfidence: 0.6,
      explanation: 'Matched water station hygiene/cleanliness terms.',
      safetyEscalated: /tank/.test(l),
      safetyNotice: /tank/.test(l) ? SAFETY_ADVISORY : '',
      source: 'fallback_rules',
    };
  }
  if (/(no water|no drinking water|dry|stopped|interrupt|shortage|insufficient|supply)/.test(l)) {
    const sub = /interrupt/.test(l)
      ? 'Interrupted water supply'
      : /insufficient|shortage|low pressure/.test(l)
        ? 'Insufficient water supply'
        : 'No drinking water available';
    return {
      predictedCategory: 'Water Availability',
      confidence: 0.68,
      predictedSubcategory: sub,
      subcategoryConfidence: 0.64,
      predictedPriority: 'High',
      priorityConfidence: 0.62,
      explanation: 'Matched drinking water availability/supply terms.',
      safetyEscalated: false,
      safetyNotice: '',
      source: 'fallback_rules',
    };
  }
  return {
    predictedCategory: 'Water Availability',
    confidence: 0.45,
    predictedSubcategory: 'No drinking water available',
    subcategoryConfidence: 0.4,
    predictedPriority: 'Medium',
    priorityConfidence: 0.5,
    explanation: 'Defaulted drinking water classification due to brief text.',
    safetyEscalated: false,
    safetyNotice: '',
    source: 'fallback_rules',
  };
}

// 1. Tool: classify_water_complaint
async function classifyWaterComplaint({ title = '', description = '' }) {
  const cleanTitle = String(title || '').trim();
  const cleanDesc = String(description || cleanTitle).trim();
  const aiRes = await aiClient.analyzeComplaint({
    title: cleanTitle || cleanDesc.slice(0, 80),
    description: cleanDesc,
    candidates: [],
  });

  if (aiRes.ok && aiRes.data?.classification) {
    const cls = aiRes.data.classification;
    const pri = aiRes.data.priority || {};
    const safety =
      Boolean(pri.safetyEscalated) ||
      hasSafetyConcern(
        `${cleanTitle} ${cleanDesc}`,
        cls.predictedCategory,
        cls.predictedSubcategory
      );
    return {
      ok: true,
      source: 'python_ml_service',
      predictedCategory: cls.predictedCategory,
      categoryConfidence: cls.confidence,
      predictedSubcategory: cls.predictedSubcategory,
      subcategoryConfidence: cls.subcategoryConfidence,
      explanation: cls.explanation,
      predictedPriority: safety ? 'Urgent' : pri.predictedPriority || 'Medium',
      priorityConfidence: pri.confidence || 0.5,
      priorityExplanation: pri.explanation || '',
      safetyEscalated: safety,
      safetyNotice: safety ? SAFETY_ADVISORY : '',
      limitationNote: cls.limitationNote || pri.limitationNote || '',
    };
  }

  const fb = heuristicClassify(`${cleanTitle} ${cleanDesc}`);
  return {
    ok: true,
    ...fb,
    categoryConfidence: fb.confidence,
  };
}

// 2. Tool: detect_duplicate_complaint
async function detectDuplicateComplaint({
  title = '',
  description = '',
  category = '',
  subcategory = '',
  building = '',
  floor = '',
  location = '',
  waterStationCode = '',
}) {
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

  if (!candidates.length) {
    return { ok: true, duplicatesFound: false, matches: [] };
  }

  const serialized = candidates.map((c) => ({ ...c, _id: String(c._id) }));
  const effectiveLocation =
    location || [building, floor, waterStationCode].filter(Boolean).join(', ');

  const aiRes = await aiClient.analyzeComplaint({
    title: String(title || description).trim(),
    description: String(description || title).trim(),
    category,
    subcategory,
    building,
    floor,
    location: effectiveLocation,
    waterStationCode,
    candidates: serialized,
    threshold,
  });

  if (aiRes.ok && Array.isArray(aiRes.data?.duplicateMatches)) {
    const matches = aiRes.data.duplicateMatches.slice(0, 3).map((m) => ({
      _id: m._id,
      complaintId: m.complaintId,
      title: m.title,
      status: m.status,
      location: m.location || [m.building, m.floor].filter(Boolean).join(', '),
      building: m.building || '',
      floor: m.floor || '',
      category: m.category,
      subcategory: m.subcategory || '',
      similarityScore: m.similarityScore,
      similarityPercent: m.similarityPercent || Math.round((m.similarityScore || 0) * 100),
      reason: `Matched issue description, category (${m.category}), and location (${m.location}) with ${m.similarityPercent || Math.round((m.similarityScore || 0) * 100)}% similarity.`,
    }));
    return {
      ok: true,
      source: 'python_ml_service',
      duplicatesFound: matches.length > 0,
      matches,
    };
  }

  const match = findBestDuplicateMatch(
    {
      title: String(title || description).trim(),
      description: String(description || title).trim(),
      category: category || 'Water Availability',
      subcategory,
      building,
      floor,
      waterStationCode,
      location: effectiveLocation,
    },
    candidates,
    threshold
  );

  if (!match) {
    return { ok: true, source: 'node_fallback', duplicatesFound: false, matches: [] };
  }

  const pct = Math.round(match.similarityScore * 100);
  return {
    ok: true,
    source: 'node_fallback',
    duplicatesFound: true,
    matches: [
      {
        _id: String(match.complaint._id),
        complaintId: match.complaint.complaintId,
        title: match.complaint.title,
        status: match.complaint.status,
        location: match.complaint.location,
        building: match.complaint.building || '',
        floor: match.complaint.floor || '',
        category: match.complaint.category,
        subcategory: match.complaint.subcategory || '',
        similarityScore: match.similarityScore,
        similarityPercent: pct,
        reason: `Matched complaint wording and location (${match.complaint.location}) at ${pct}% similarity.`,
      },
    ],
  };
}

// 3. Tool: get_complaint_status (strictly scoped to student's own complaints for student role)
async function getComplaintStatus({ complaintId = '' }, user) {
  if (!user) {
    return { ok: false, error: 'Authentication required.' };
  }

  const baseFilter = user.role === 'admin' ? {} : { student: user._id };
  const rawCode = String(complaintId || '').trim().toUpperCase();

  let filter = { ...baseFilter };
  if (rawCode) {
    // Support full CC-2026-0001 or shorthand CC001 -> ends with 001
    const shortMatch = rawCode.match(/^CC[-_]?0*(\d+)$/);
    if (shortMatch) {
      const padded = shortMatch[1].padStart(4, '0');
      filter.$or = [{ complaintId: rawCode }, { complaintId: new RegExp(`-${padded}$`, 'i') }];
    } else {
      filter.complaintId = rawCode;
    }
  }

  const docs = await Complaint.find(filter)
    .sort({ createdAt: -1 })
    .limit(rawCode ? 5 : 8)
    .populate('assignedDepartment', 'name code')
    .populate('waterStation', 'stationId building floor locationDescription')
    .select(
      'complaintId title category subcategory building floor location waterStationCode priority status createdAt resolvedAt statusHistory assignedDepartment supportingCount'
    )
    .lean();

  if (rawCode && docs.length === 0) {
    // Distinguish between non-existent or unauthorized (without leaking other students' complaints!)
    return {
      ok: true,
      found: false,
      complaints: [],
      message:
        user.role === 'student'
          ? `No drinking water complaint matching "${rawCode}" was found under your student account.`
          : `No complaint matching "${rawCode}" exists in the database.`,
    };
  }

  return {
    ok: true,
    found: docs.length > 0,
    totalReturned: docs.length,
    complaints: docs.map((c) => ({
      complaintId: c.complaintId,
      title: c.title,
      category: c.category,
      subcategory: c.subcategory || '',
      building: c.building || '',
      floor: c.floor || '',
      location: c.location,
      waterStationCode: c.waterStationCode || c.waterStation?.stationId || '',
      priority: c.priority,
      status: c.status,
      department: c.assignedDepartment?.name || 'Pending Assignment',
      submittedAt: c.createdAt,
      resolvedAt: c.resolvedAt,
      lastUpdateNote:
        c.statusHistory && c.statusHistory.length > 0
          ? c.statusHistory[c.statusHistory.length - 1].note
          : '',
    })),
  };
}

// 4. Tool: submit_complaint (student-only, requires confirmed === true, validates drinking-water scope)
async function submitComplaint(args, user) {
  if (!user || user.role !== 'student') {
    return { ok: false, error: 'Only authenticated students can submit complaints.' };
  }
  if (args.confirmed !== true) {
    return {
      ok: false,
      requiresConfirmation: true,
      error: 'Explicit student confirmation is required before creating a complaint.',
    };
  }

  await ensureWaterDefaults();

  const title = String(args.title || '').trim();
  const description = String(args.description || '').trim();
  const category = String(args.category || '').trim();
  const subcategory = String(args.subcategory || '').trim();
  const rawBuilding = String(args.building || '').trim();
  const building = normalizeCollegeBuilding(rawBuilding);
  const floor = String(args.floor || '').trim();
  const location = String(args.location || [building, floor].filter(Boolean).join(', ')).trim();
  const waterStationCode = String(args.waterStationCode || '').trim().toUpperCase();

  if (title.length < 5 || description.length < 10) {
    return {
      ok: false,
      error: 'A descriptive title (min 5 chars) and description (min 10 chars) are required.',
    };
  }
  if (!building || !COLLEGE_BUILDINGS.includes(building) || !location) {
    return {
      ok: false,
      error: `A valid college building (${COLLEGE_BUILDINGS.join(', ')}) and water station location are required before submission.`,
    };
  }

  const catDoc = await WaterCategory.findOne({ name: category, isActive: true }).lean();
  if (!catDoc) {
    return {
      ok: false,
      error:
        'Only registered drinking-water categories are allowed (Water Availability, Water Quality, Tap and Dispenser Problems, Water Purification Issues, Cleanliness and Hygiene).',
    };
  }

  // Classify via ML + enforce water safety escalation
  const cls = await classifyWaterComplaint({ title, description });
  const safetyFlagged =
    cls.safetyEscalated || hasSafetyConcern(`${title} ${description}`, category, subcategory);

  let priority = ['Low', 'Medium', 'High', 'Urgent'].includes(args.priority)
    ? args.priority
    : cls.predictedPriority || 'Medium';
  if (safetyFlagged) {
    priority = 'Urgent';
  }

  // Link registered WaterStation if matching stationId or building+floor
  let stationDoc = null;
  if (waterStationCode) {
    stationDoc = await WaterStation.findOne({ stationId: waterStationCode }).lean();
  } else {
    stationDoc = await WaterStation.findOne({
      building: new RegExp(`^${building.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      ...(floor ? { floor: new RegExp(floor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') } : {}),
      isActive: true,
    }).lean();
  }

  // Check duplicates unless forceSubmit
  const dupCheck = await detectDuplicateComplaint({
    title,
    description,
    category,
    subcategory,
    building,
    floor,
    location,
    waterStationCode: stationDoc?.stationId || waterStationCode,
  });

  if (dupCheck.duplicatesFound && args.forceSubmit !== true) {
    return {
      ok: false,
      duplicateDetected: true,
      existingComplaint: dupCheck.matches[0],
      matches: dupCheck.matches,
      message: 'A similar drinking water complaint already exists.',
    };
  }

  // Pick suitable maintenance department (Hostel / Sanitation / Electrical / first active dept)
  const dept =
    (await Department.findOne({ isActive: true, code: { $in: ['HOSTEL', 'SAN', 'MAINT'] } }).lean()) ||
    (await Department.findOne({ isActive: true }).lean());

  const complaintId = await generateComplaintId();
  const isFlaggedDup = Boolean(dupCheck.duplicatesFound && args.forceSubmit === true);

  const complaint = await Complaint.create({
    complaintId,
    title,
    description,
    category,
    subcategory,
    building,
    floor,
    waterStation: stationDoc ? stationDoc._id : null,
    waterStationCode: stationDoc?.stationId || waterStationCode || '',
    location,
    priority,
    status: 'Submitted',
    student: user._id,
    assignedDepartment: dept ? dept._id : null,
    evidenceImage: args.evidenceImage || null,
    isAnonymous: false,
    isDuplicate: isFlaggedDup,
    duplicateStatus: isFlaggedDup ? 'flagged' : 'none',
    duplicateOf: isFlaggedDup ? dupCheck.matches[0]._id : null,
    similarityScore: isFlaggedDup ? dupCheck.matches[0].similarityScore : 0,
    aiAnalysis: {
      predictedCategory: cls.predictedCategory,
      categoryConfidence: cls.categoryConfidence || 0,
      categoryExplanation: cls.explanation || '',
      predictedSubcategory: cls.predictedSubcategory || '',
      subcategoryConfidence: cls.subcategoryConfidence || 0,
      predictedPriority: cls.predictedPriority,
      priorityConfidence: cls.priorityConfidence || 0,
      priorityExplanation: cls.priorityExplanation || '',
      safetyEscalated: safetyFlagged,
      safetyNotice: safetyFlagged ? SAFETY_ADVISORY : '',
      modelStatus: cls.source === 'python_ml_service' ? 'ai_service' : 'fallback_unavailable',
      limitationNote: cls.limitationNote || '',
    },
    statusHistory: [
      {
        status: 'Submitted',
        note: 'Drinking water complaint submitted via AquaAI Assistant.',
        updatedBy: user._id,
        updatedByName: user.fullName,
        updatedAt: new Date(),
      },
    ],
  });

  await createNotification({
    recipient: user._id,
    complaint: complaint._id,
    complaintCode: complaint.complaintId,
    title: 'Complaint Registered via AquaAI',
    message: `Your drinking water complaint "${complaint.title}" (${complaint.complaintId}) has been registered.`,
    type: 'registered',
  });

  await notifyAdmins({
    complaint: complaint._id,
    complaintCode: complaint.complaintId,
    title: safetyFlagged ? 'Urgent Water Safety Escalation (AquaAI)' : 'New Water Complaint (AquaAI)',
    message: `${complaint.complaintId}: ${complaint.title} (${complaint.priority} priority • ${building})`,
    type: 'registered',
  });

  await flushDB();

  return {
    ok: true,
    complaint: {
      _id: String(complaint._id),
      complaintId: complaint.complaintId,
      title: complaint.title,
      category: complaint.category,
      subcategory: complaint.subcategory,
      building: complaint.building,
      floor: complaint.floor,
      location: complaint.location,
      waterStationCode: complaint.waterStationCode,
      priority: complaint.priority,
      status: complaint.status,
      safetyEscalated: safetyFlagged,
      safetyNotice: safetyFlagged ? SAFETY_ADVISORY : '',
      createdAt: complaint.createdAt,
    },
  };
}

// 5. Tool: get_water_station_details
async function getWaterStationDetails({ building = '', floor = '', stationId = '' }) {
  await ensureWaterDefaults();
  const query = { isActive: true };
  if (stationId) query.stationId = String(stationId).trim().toUpperCase();
  if (building) {
    query.building = new RegExp(String(building).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }
  if (floor) {
    query.floor = new RegExp(String(floor).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }

  const [stations, counts] = await Promise.all([
    WaterStation.find(query).sort({ building: 1, floor: 1 }).limit(15).lean(),
    Complaint.aggregate([
      { $match: { waterStation: { $ne: null } } },
      {
        $group: {
          _id: '$waterStation',
          totalComplaints: { $sum: 1 },
          openComplaints: {
            $sum: { $cond: [{ $in: ['$status', ['Resolved', 'Rejected']] }, 0, 1] },
          },
        },
      },
    ]),
  ]);

  const countMap = new Map(counts.map((c) => [String(c._id), c]));
  return {
    ok: true,
    totalStations: stations.length,
    stations: stations.map((s) => {
      const st = countMap.get(String(s._id));
      return {
        stationId: s.stationId,
        building: s.building,
        floor: s.floor,
        locationDescription: s.locationDescription,
        stationType: s.stationType,
        maintenanceStatus: s.maintenanceStatus,
        totalComplaints: st ? st.totalComplaints : 0,
        openComplaints: st ? st.openComplaints : 0,
      };
    }),
  };
}

// 6. Tool: get_admin_complaint_statistics (ADMIN ONLY)
async function getAdminComplaintStatistics(_args, user) {
  if (!user || user.role !== 'admin') {
    return {
      ok: false,
      forbidden: true,
      error: 'Access Denied: Campus-wide complaint statistics are restricted to administrators only.',
    };
  }

  const complaints = await Complaint.find()
    .populate('waterStation', 'stationId building floor')
    .sort({ createdAt: -1 })
    .lean();

  const total = complaints.length;
  let pending = 0;
  let inProgress = 0;
  let resolved = 0;
  let rejected = 0;
  let potentialDuplicates = 0;
  const urgentPending = [];
  const buildingCounts = new Map();
  const categoryCounts = new Map();
  const subcategoryCounts = new Map();
  const monthlyMap = new Map();

  complaints.forEach((c) => {
    if (c.status === 'Submitted' || c.status === 'Under Review') pending += 1;
    else if (c.status === 'In Progress') inProgress += 1;
    else if (c.status === 'Resolved') resolved += 1;
    else if (c.status === 'Rejected') rejected += 1;

    if (c.isDuplicate || c.duplicateStatus === 'flagged' || c.duplicateStatus === 'merged') {
      potentialDuplicates += 1;
    }

    if (c.priority === 'Urgent' && c.status !== 'Resolved' && c.status !== 'Rejected') {
      urgentPending.push({
        complaintId: c.complaintId,
        title: c.title,
        subcategory: c.subcategory || c.category,
        building: c.building || c.location,
        floor: c.floor || '',
        status: c.status,
        createdAt: c.createdAt,
      });
    }

    const bld = c.building || c.waterStation?.building || c.location || 'Unspecified';
    buildingCounts.set(bld, (buildingCounts.get(bld) || 0) + 1);
    categoryCounts.set(c.category, (categoryCounts.get(c.category) || 0) + 1);
    const issue = c.subcategory || c.category;
    subcategoryCounts.set(issue, (subcategoryCounts.get(issue) || 0) + 1);

    const month = new Date(c.createdAt).toLocaleString('en-US', {
      month: 'short',
      year: '2-digit',
    });
    if (!monthlyMap.has(month)) monthlyMap.set(month, { month, submitted: 0, resolved: 0 });
    const mEntry = monthlyMap.get(month);
    mEntry.submitted += 1;
    if (c.status === 'Resolved') mEntry.resolved += 1;
  });

  const sortDesc = (m) =>
    Array.from(m.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

  return {
    ok: true,
    totalComplaints: total,
    pending,
    inProgress,
    resolved,
    rejected,
    urgentPendingCount: urgentPending.length,
    urgentPending: urgentPending.slice(0, 10),
    potentialDuplicates,
    topBuildings: sortDesc(buildingCounts).slice(0, 8),
    topCategories: sortDesc(categoryCounts),
    topIssues: sortDesc(subcategoryCounts).slice(0, 8),
    monthlyStats: Array.from(monthlyMap.values()),
  };
}

// 7. Tool: get_recurring_water_issues (ADMIN ONLY)
async function getRecurringWaterIssues(_args, user) {
  if (!user || user.role !== 'admin') {
    return {
      ok: false,
      forbidden: true,
      error: 'Access Denied: Campus recurring issue analytics are restricted to administrators only.',
    };
  }

  const [complaints, stations] = await Promise.all([
    Complaint.find()
      .populate('waterStation', 'stationId building floor locationDescription maintenanceStatus')
      .sort({ createdAt: -1 })
      .lean(),
    WaterStation.find({ isActive: true }).lean(),
  ]);

  const stationAgg = new Map();
  const leakLocations = new Map();
  const purificationCounts = new Map();

  complaints.forEach((c) => {
    const bld = c.building || c.waterStation?.building || c.location || 'Unspecified';
    const stCode = c.waterStationCode || c.waterStation?.stationId || '';
    const stKey = stCode || `${bld}::${c.floor || ''}::${c.location}`;
    if (!stationAgg.has(stKey)) {
      stationAgg.set(stKey, {
        stationId: stCode || 'Unlinked Station',
        building: bld,
        floor: c.floor || c.waterStation?.floor || '',
        location: c.location,
        totalComplaints: 0,
        openComplaints: 0,
        issues: [],
      });
    }
    const entry = stationAgg.get(stKey);
    entry.totalComplaints += 1;
    if (c.status !== 'Resolved' && c.status !== 'Rejected') entry.openComplaints += 1;
    entry.issues.push(c.subcategory || c.category);

    if (/leak/i.test(`${c.subcategory} ${c.title} ${c.description}`)) {
      leakLocations.set(bld, (leakLocations.get(bld) || 0) + 1);
    }
    if (
      c.category === 'Water Purification Issues' ||
      /purif|filter|ro|uv/i.test(`${c.subcategory} ${c.title}`)
    ) {
      const k = c.subcategory || c.category;
      purificationCounts.set(k, (purificationCounts.get(k) || 0) + 1);
    }
  });

  const repeatedStations = Array.from(stationAgg.values())
    .sort((a, b) => b.totalComplaints - a.totalComplaints)
    .slice(0, 8);

  const inspectionSuggested = [
    ...repeatedStations.filter((s) => s.openComplaints >= 1),
    ...stations
      .filter((s) => s.maintenanceStatus !== 'Operational')
      .map((s) => ({
        stationId: s.stationId,
        building: s.building,
        floor: s.floor,
        maintenanceStatus: s.maintenanceStatus,
        reason: `Registered status is "${s.maintenanceStatus}"`,
      })),
  ].slice(0, 8);

  return {
    ok: true,
    totalComplaintsAnalyzed: complaints.length,
    repeatedStations,
    recurringLeakageBuildings: Array.from(leakLocations.entries())
      .map(([building, count]) => ({ building, count }))
      .sort((a, b) => b.count - a.count),
    purificationProblems: Array.from(purificationCounts.entries())
      .map(([issue, count]) => ({ issue, count }))
      .sort((a, b) => b.count - a.count),
    inspectionSuggested,
  };
}

const TOOL_EXECUTORS = {
  classify_water_complaint: classifyWaterComplaint,
  detect_duplicate_complaint: detectDuplicateComplaint,
  get_complaint_status: getComplaintStatus,
  submit_complaint: submitComplaint,
  get_water_station_details: getWaterStationDetails,
  get_admin_complaint_statistics: getAdminComplaintStatistics,
  get_recurring_water_issues: getRecurringWaterIssues,
};

async function executeAgentTool(name, args, user) {
  const fn = TOOL_EXECUTORS[name];
  if (!fn) {
    return { ok: false, error: `Unknown tool "${name}".` };
  }
  return fn(args || {}, user);
}

module.exports = {
  SAFETY_ADVISORY,
  hasSafetyConcern,
  executeAgentTool,
  classifyWaterComplaint,
  detectDuplicateComplaint,
  getComplaintStatus,
  submitComplaint,
  getWaterStationDetails,
  getAdminComplaintStatistics,
  getRecurringWaterIssues,
};
