const express = require('express');
const { body } = require('express-validator');
const Department = require('../models/Department');
const Complaint = require('../models/Complaint');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');
const { validateRequest } = require('../middleware/errorHandler');

const router = express.Router();

router.get('/', protect, authorize('admin', 'staff'), async (_req, res, next) => {
  try {
    const [departments, complaintCounts, staffCounts] = await Promise.all([
      Department.find().sort({ name: 1 }).lean(),
      Complaint.aggregate([
        { $match: { assignedDepartment: { $ne: null } } },
        { $group: { _id: '$assignedDepartment', count: { $sum: 1 } } },
      ]),
      User.aggregate([
        { $match: { role: 'staff', assignedDepartment: { $ne: null } } },
        { $group: { _id: '$assignedDepartment', count: { $sum: 1 } } },
      ]),
    ]);

    const compMap = new Map(complaintCounts.map((c) => [String(c._id), c.count]));
    const staffMap = new Map(staffCounts.map((s) => [String(s._id), s.count]));

    const enriched = departments.map((d) => ({
      ...d,
      complaintCount: compMap.get(String(d._id)) || 0,
      staffCount: staffMap.get(String(d._id)) || 0,
    }));

    res.json({ departments: enriched });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  protect,
  authorize('admin'),
  [
    body('name').trim().notEmpty().withMessage('Department name is required'),
    body('code').trim().notEmpty().withMessage('Department code is required'),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const dept = await Department.create({
        name: req.body.name.trim(),
        code: req.body.code.trim().toUpperCase(),
        headName: req.body.headName?.trim() || '',
        contactEmail: req.body.contactEmail?.trim().toLowerCase() || '',
        description: req.body.description?.trim() || '',
      });
      res.status(201).json({ department: dept });
    } catch (err) {
      next(err);
    }
  }
);

router.put('/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    const updates = {};
    ['name', 'headName', 'contactEmail', 'description'].forEach((k) => {
      if (req.body[k] !== undefined) updates[k] = String(req.body[k]).trim();
    });
    if (req.body.code !== undefined) updates.code = String(req.body.code).trim().toUpperCase();
    if (req.body.isActive !== undefined) updates.isActive = Boolean(req.body.isActive);

    const dept = await Department.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!dept) {
      return res.status(404).json({ message: 'Department not found.' });
    }
    res.json({ department: dept });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    const linked = await Complaint.countDocuments({ assignedDepartment: req.params.id });
    if (linked > 0) {
      const dept = await Department.findByIdAndUpdate(
        req.params.id,
        { isActive: false },
        { new: true }
      );
      return res.json({
        message: 'Department deactivated because it has linked complaints.',
        department: dept,
      });
    }
    await Department.findByIdAndDelete(req.params.id);
    res.json({ message: 'Department deleted.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
