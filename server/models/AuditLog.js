const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ['DELETE_COMPLAINT', 'MERGE_DUPLICATE', 'DISMISS_DUPLICATE'],
      required: true,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    performedByName: {
      type: String,
      required: true,
    },
    performedByEmail: {
      type: String,
      required: true,
    },
    targetComplaintId: {
      type: String,
      required: true,
    },
    targetTitle: {
      type: String,
      default: '',
    },
    relatedComplaintId: {
      type: String,
      default: '',
    },
    details: {
      type: String,
      default: '',
    },
    snapshot: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
