const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'global',
      unique: true,
    },
    campusName: {
      type: String,
      default: 'CampusCare Institute of Technology',
    },
    supportEmail: {
      type: String,
      default: 'support@campuscare.edu',
    },
    supportPhone: {
      type: String,
      default: '+91 80 2345 6789',
    },
    campusAddress: {
      type: String,
      default: 'Administrative Block, Ground Floor, Campus Care Cell',
    },
    allowAnonymousComplaints: {
      type: Boolean,
      default: true,
    },
    autoMoveToReviewOnAssign: {
      type: Boolean,
      default: true,
    },
    duplicateSimilarityThreshold: {
      type: Number,
      default: 0.55,
      min: 0.25,
      max: 0.95,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Settings', settingsSchema);
