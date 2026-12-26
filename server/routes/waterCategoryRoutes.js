const express = require('express');
const { body } = require('express-validator');
const WaterCategory = require('../models/WaterCategory');
const { protect, authorize } = require('../middleware/auth');
const { validateRequest } = require('../middleware/errorHandler');
const { ensureWaterDefaults } = require('../utils/ensureWaterDefaults');
const { flushDB } = require('../config/db');

const router = express.Router();

// Public/Student: active drinking water categories and their active subcategories
router.get('/', async (_req, res, next) => {
  try {
    await ensureWaterDefaults();
    const docs = await WaterCategory.find({ isActive: true }).sort({ code: 1 }).lean();
    const categories = docs.map((c) => ({
      ...c,
      subcategories: (c.subcategories || []).filter((s) => s.isActive !== false),
    }));
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});

// Admin: all categories & subcategories (including inactive)
router.get('/all', protect, authorize('admin'), async (_req, res, next) => {
  try {
    await ensureWaterDefaults();
    const categories = await WaterCategory.find().sort({ code: 1 }).lean();
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});

// Admin: create a main drinking water category
router.post(
  '/',
  protect,
  authorize('admin'),
  [
    body('name').trim().notEmpty().withMessage('Category name is required.'),
    body('code').trim().notEmpty().withMessage('Category code is required.'),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const { name, code, description = '', subcategories = [] } = req.body;
      const existing = await WaterCategory.findOne({
        $or: [{ name: name.trim() }, { code: code.trim().toUpperCase() }],
      });
      if (existing) {
        return res.status(409).json({ message: 'Category name or code already exists.' });
      }
      const cleanSubs = Array.isArray(subcategories)
        ? subcategories
            .map((s) => (typeof s === 'string' ? { name: s.trim(), isActive: true } : s))
            .filter((s) => s.name)
        : [];

      const category = await WaterCategory.create({
        name: name.trim(),
        code: code.trim().toUpperCase(),
        description: String(description || '').trim(),
        subcategories: cleanSubs,
      });
      await flushDB();
      res.status(201).json({ category });
    } catch (err) {
      next(err);
    }
  }
);

// Admin: update main drinking water category
router.put(
  '/:id',
  protect,
  authorize('admin'),
  [body('name').optional().trim().notEmpty().withMessage('Category name cannot be empty.')],
  validateRequest,
  async (req, res, next) => {
    try {
      const category = await WaterCategory.findById(req.params.id);
      if (!category) return res.status(404).json({ message: 'Category not found.' });

      if (req.body.name !== undefined) category.name = req.body.name.trim();
      if (req.body.code !== undefined) category.code = req.body.code.trim().toUpperCase();
      if (req.body.description !== undefined) {
        category.description = String(req.body.description).trim();
      }
      if (req.body.isActive !== undefined) category.isActive = Boolean(req.body.isActive);

      await category.save();
      await flushDB();
      res.json({ category });
    } catch (err) {
      next(err);
    }
  }
);

// Admin: delete main category
router.delete('/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    const category = await WaterCategory.findByIdAndDelete(req.params.id);
    if (!category) return res.status(404).json({ message: 'Category not found.' });
    await flushDB();
    res.json({ message: `Category "${category.name}" deleted.` });
  } catch (err) {
    next(err);
  }
});

// Admin: add a subcategory to a main drinking water category
router.post(
  '/:id/subcategories',
  protect,
  authorize('admin'),
  [body('name').trim().notEmpty().withMessage('Subcategory name is required.')],
  validateRequest,
  async (req, res, next) => {
    try {
      const category = await WaterCategory.findById(req.params.id);
      if (!category) return res.status(404).json({ message: 'Category not found.' });

      const subName = req.body.name.trim();
      const exists = category.subcategories.some(
        (s) => s.name.toLowerCase() === subName.toLowerCase()
      );
      if (exists) {
        return res.status(409).json({ message: 'Subcategory already exists under this category.' });
      }

      category.subcategories.push({ name: subName, isActive: true });
      await category.save();
      await flushDB();
      res.status(201).json({ category });
    } catch (err) {
      next(err);
    }
  }
);

// Admin: update or toggle a subcategory
router.put('/:id/subcategories/:subId', protect, authorize('admin'), async (req, res, next) => {
  try {
    const category = await WaterCategory.findById(req.params.id);
    if (!category) return res.status(404).json({ message: 'Category not found.' });

    const sub = category.subcategories.id(req.params.subId);
    if (!sub) return res.status(404).json({ message: 'Subcategory not found.' });

    if (req.body.name !== undefined && String(req.body.name).trim()) {
      sub.name = String(req.body.name).trim();
    }
    if (req.body.isActive !== undefined) {
      sub.isActive = Boolean(req.body.isActive);
    }

    await category.save();
    await flushDB();
    res.json({ category });
  } catch (err) {
    next(err);
  }
});

// Admin: remove a subcategory
router.delete('/:id/subcategories/:subId', protect, authorize('admin'), async (req, res, next) => {
  try {
    const category = await WaterCategory.findById(req.params.id);
    if (!category) return res.status(404).json({ message: 'Category not found.' });

    const sub = category.subcategories.id(req.params.subId);
    if (!sub) return res.status(404).json({ message: 'Subcategory not found.' });

    sub.deleteOne();
    await category.save();
    await flushDB();
    res.json({ category });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
