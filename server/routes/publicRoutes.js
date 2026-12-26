const express = require('express');
const { body } = require('express-validator');
const Complaint = require('../models/Complaint');
const Department = require('../models/Department');
const Feedback = require('../models/Feedback');
const Settings = require('../models/Settings');
const { validateRequest } = require('../middleware/errorHandler');

const router = express.Router();

router.get('/stats', async (_req, res, next) => {
  try {
    const [totalComplaints, resolvedComplaints, activeComplaints, departmentsCount, ratingAgg] =
      await Promise.all([
        Complaint.countDocuments(),
        Complaint.countDocuments({ status: 'Resolved' }),
        Complaint.countDocuments({
          status: { $in: ['Submitted', 'Under Review', 'In Progress'] },
        }),
        Department.countDocuments({ isActive: true }),
        Feedback.aggregate([{ $group: { _id: null, avg: { $avg: '$rating' } } }]),
      ]);

    const avgRating = ratingAgg[0]?.avg ? Number(ratingAgg[0].avg.toFixed(1)) : 0;

    res.json({
      totalComplaints,
      resolvedComplaints,
      activeComplaints,
      departmentsCount,
      avgRating,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/departments', async (_req, res, next) => {
  try {
    const departments = await Department.find({ isActive: true })
      .sort({ name: 1 })
      .select('name code headName contactEmail description');
    res.json({ departments });
  } catch (err) {
    next(err);
  }
});

router.get('/settings', async (_req, res, next) => {
  try {
    const settings = await Settings.findOneAndUpdate(
      { key: 'global' },
      { $setOnInsert: { key: 'global' } },
      { new: true, upsert: true, lean: true }
    );
    res.json({
      campusName: settings.campusName,
      supportEmail: settings.supportEmail,
      supportPhone: settings.supportPhone,
      campusAddress: settings.campusAddress,
      allowAnonymousComplaints: settings.allowAnonymousComplaints,
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/contact',
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('message').trim().isLength({ min: 5 }).withMessage('Message is too short'),
  ],
  validateRequest,
  async (req, res) => {
    res.status(200).json({
      message: `Thank you, ${req.body.name}. Your inquiry has been forwarded to the CampusCare Helpdesk.`,
    });
  }
);

module.exports = router;
