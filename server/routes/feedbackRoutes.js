const express = require('express');
const { body } = require('express-validator');
const Complaint = require('../models/Complaint');
const Feedback = require('../models/Feedback');
const { protect, authorize } = require('../middleware/auth');
const { validateRequest } = require('../middleware/errorHandler');

const router = express.Router();

router.post(
  '/',
  protect,
  authorize('student'),
  [
    body('complaintId').notEmpty().withMessage('Complaint ID is required'),
    body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
    body('comment').optional().isString().isLength({ max: 500 }),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const { complaintId, rating, comment } = req.body;
      const complaint = await Complaint.findById(complaintId);
      if (!complaint) {
        return res.status(404).json({ message: 'Complaint not found.' });
      }
      if (String(complaint.student) !== String(req.user._id)) {
        return res.status(403).json({ message: 'You can only rate your own complaints.' });
      }
      if (complaint.status !== 'Resolved') {
        return res
          .status(400)
          .json({ message: 'Feedback can only be submitted after resolution.' });
      }

      const existing = await Feedback.findOne({ complaint: complaint._id });
      if (existing) {
        return res.status(409).json({ message: 'Feedback already submitted for this complaint.' });
      }

      const feedback = await Feedback.create({
        complaint: complaint._id,
        student: req.user._id,
        department: complaint.assignedDepartment || null,
        rating: Number(rating),
        comment: comment?.trim() || '',
      });

      res.status(201).json({ message: 'Feedback submitted.', feedback });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/', protect, authorize('admin'), async (_req, res, next) => {
  try {
    const feedbacks = await Feedback.find()
      .sort({ createdAt: -1 })
      .populate('complaint', 'complaintId title status')
      .populate('student', 'fullName studentId')
      .populate('department', 'name');
    res.json({ feedbacks });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
