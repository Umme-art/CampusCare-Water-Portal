const express = require('express');
const { body } = require('express-validator');
const WaterStation = require('../models/WaterStation');
const Complaint = require('../models/Complaint');
const { protect, authorize } = require('../middleware/auth');
const { validateRequest } = require('../middleware/errorHandler');
const { ensureWaterDefaults, normalizeCollegeBuilding, COLLEGE_BUILDINGS } = require('../utils/ensureWaterDefaults');
const { flushDB } = require('../config/db');

const router = express.Router();

// List water stations (students see active stations; admin sees all + live complaint stats)
router.get('/', async (req, res, next) => {
  try {
    await ensureWaterDefaults();
    const query = {};
    if (req.query.activeOnly === 'true') query.isActive = true;
    if (req.query.building) query.building = req.query.building;
    if (req.query.floor) query.floor = req.query.floor;
    if (req.query.maintenanceStatus) query.maintenanceStatus = req.query.maintenanceStatus;

    const [stations, counts] = await Promise.all([
      WaterStation.find(query).sort({ building: 1, floor: 1, stationId: 1 }).lean(),
      Complaint.aggregate([
        { $match: { waterStation: { $ne: null } } },
        {
          $group: {
            _id: '$waterStation',
            totalComplaints: { $sum: 1 },
            unresolvedComplaints: {
              $sum: {
                $cond: [{ $in: ['$status', ['Resolved', 'Rejected']] }, 0, 1],
              },
            },
          },
        },
      ]),
    ]);

    const countMap = new Map(counts.map((c) => [String(c._id), c]));
    const enriched = stations.map((s) => {
      const c = countMap.get(String(s._id));
      return {
        ...s,
        totalComplaints: c ? c.totalComplaints : 0,
        unresolvedComplaints: c ? c.unresolvedComplaints : 0,
      };
    });

    res.json({ stations: enriched });
  } catch (err) {
    next(err);
  }
});

// Admin: register new water station
router.post(
  '/',
  protect,
  authorize('admin'),
  [
    body('stationId').trim().notEmpty().withMessage('Water station ID is required.'),
    body('building').trim().notEmpty().withMessage('Building is required.'),
    body('floor').trim().notEmpty().withMessage('Floor is required.'),
    body('locationDescription').trim().notEmpty().withMessage('Location description is required.'),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const {
        stationId,
        building,
        floor,
        locationDescription,
        stationType = 'Drinking Water Tap',
        maintenanceStatus = 'Operational',
      } = req.body;

      const normalizedBuilding = normalizeCollegeBuilding(building);
      if (!normalizedBuilding) {
        return res.status(400).json({
          message: `Building must be one of the 7 campus buildings: ${COLLEGE_BUILDINGS.join(', ')}.`,
        });
      }

      const cleanId = stationId.trim().toUpperCase();
      const exists = await WaterStation.findOne({ stationId: cleanId });
      if (exists) {
        return res.status(409).json({ message: `Water Station ${cleanId} is already registered.` });
      }

      const station = await WaterStation.create({
        stationId: cleanId,
        building: normalizedBuilding,
        floor: floor.trim(),
        locationDescription: locationDescription.trim(),
        stationType,
        maintenanceStatus,
      });

      await flushDB();
      res.status(201).json({ station });
    } catch (err) {
      next(err);
    }
  }
);

// Admin: update water station details or maintenance status
router.put('/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    const station = await WaterStation.findById(req.params.id);
    if (!station) return res.status(404).json({ message: 'Water station not found.' });

    const {
      stationId,
      building,
      floor,
      locationDescription,
      stationType,
      maintenanceStatus,
      isActive,
    } = req.body;

    if (stationId !== undefined && String(stationId).trim()) {
      station.stationId = String(stationId).trim().toUpperCase();
    }
    if (building !== undefined) {
      const normalizedBuilding = normalizeCollegeBuilding(building);
      if (!normalizedBuilding) {
        return res.status(400).json({
          message: `Building must be one of the 7 campus buildings: ${COLLEGE_BUILDINGS.join(', ')}.`,
        });
      }
      station.building = normalizedBuilding;
    }
    if (floor !== undefined) station.floor = String(floor).trim();
    if (locationDescription !== undefined) {
      station.locationDescription = String(locationDescription).trim();
    }
    if (stationType !== undefined) station.stationType = stationType;
    if (maintenanceStatus !== undefined) {
      station.maintenanceStatus = maintenanceStatus;
      if (maintenanceStatus === 'Operational') {
        station.lastServicedAt = new Date();
      }
    }
    if (isActive !== undefined) station.isActive = Boolean(isActive);

    await station.save();
    await flushDB();
    res.json({ station });
  } catch (err) {
    next(err);
  }
});

// Admin: remove water station
router.delete('/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    const station = await WaterStation.findByIdAndDelete(req.params.id);
    if (!station) return res.status(404).json({ message: 'Water station not found.' });
    await Complaint.updateMany(
      { waterStation: station._id },
      { $set: { waterStation: null } }
    );
    await flushDB();
    res.json({ message: `Water station ${station.stationId} removed.` });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
