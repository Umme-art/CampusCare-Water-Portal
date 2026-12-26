const mongoose = require('mongoose');

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected'],
      required: true,
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    updatedByName: {
      type: String,
      default: 'System',
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const remarkSchema = new mongoose.Schema(
  {
    message: {
      type: String,
      required: true,
      trim: true,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    authorName: {
      type: String,
      default: 'Administration',
    },
    authorRole: {
      type: String,
      default: 'admin',
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const supportingReportSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    studentName: {
      type: String,
      default: 'Student',
    },
    complaintId: {
      type: String,
      default: '',
    },
    title: {
      type: String,
      default: '',
    },
    description: {
      type: String,
      default: '',
    },
    reportedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const complaintSchema = new mongoose.Schema(
  {
    complaintId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Complaint title is required'],
      trim: true,
      minlength: 5,
      maxlength: 160,
    },
    description: {
      type: String,
      required: [true, 'Complaint description is required'],
      trim: true,
      minlength: 10,
      maxlength: 3000,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
    },
    subcategory: {
      type: String,
      trim: true,
      default: '',
    },
    building: {
      type: String,
      trim: true,
      default: '',
    },
    floor: {
      type: String,
      trim: true,
      default: '',
    },
    waterStation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WaterStation',
      default: null,
    },
    waterStationCode: {
      type: String,
      trim: true,
      default: '',
    },
    location: {
      type: String,
      required: [true, 'Location / Building is required'],
      trim: true,
    },
    priority: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Urgent'],
      default: 'Medium',
    },
    status: {
      type: String,
      enum: ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected'],
      default: 'Submitted',
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedDepartment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    assignedStaff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    evidenceImage: {
      type: String,
      default: null,
    },
    isAnonymous: {
      type: Boolean,
      default: false,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
    },
    isDuplicate: {
      type: Boolean,
      default: false,
    },
    duplicateStatus: {
      type: String,
      enum: ['none', 'flagged', 'merged', 'dismissed'],
      default: 'none',
    },
    duplicateOf: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Complaint',
      default: null,
    },
    similarityScore: {
      type: Number,
      default: 0,
    },
    supportingCount: {
      type: Number,
      default: 1,
    },
    supportingReports: {
      type: [supportingReportSchema],
      default: [],
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
    remarks: {
      type: [remarkSchema],
      default: [],
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    aiAnalysis: {
      predictedCategory: { type: String, default: null },
      categoryConfidence: { type: Number, default: 0 },
      categoryExplanation: { type: String, default: '' },
      predictedSubcategory: { type: String, default: null },
      subcategoryConfidence: { type: Number, default: 0 },
      subcategoryExplanation: { type: String, default: '' },
      predictedPriority: {
        type: String,
        enum: ['Low', 'Medium', 'High', 'Urgent', null],
        default: null,
      },
      priorityConfidence: { type: Number, default: 0 },
      priorityExplanation: { type: String, default: '' },
      safetyEscalated: { type: Boolean, default: false },
      safetyNotice: { type: String, default: '' },
      modelStatus: {
        type: String,
        enum: ['ai_service', 'fallback_unavailable', 'not_run'],
        default: 'not_run',
      },
      limitationNote: { type: String, default: '' },
      similarComplaintRefs: {
        type: [
          {
            complaint: { type: mongoose.Schema.Types.ObjectId, ref: 'Complaint' },
            complaintId: { type: String, default: '' },
            title: { type: String, default: '' },
            status: { type: String, default: '' },
            location: { type: String, default: '' },
            similarityScore: { type: Number, default: 0 },
          },
        ],
        default: [],
      },
    },
    adminVerification: {
      verifiedCategory: { type: String, default: null },
      verifiedSubcategory: { type: String, default: null },
      verifiedPriority: {
        type: String,
        enum: ['Low', 'Medium', 'High', 'Urgent', null],
        default: null,
      },
      categoryCorrected: { type: Boolean, default: false },
      subcategoryCorrected: { type: Boolean, default: false },
      priorityCorrected: { type: Boolean, default: false },
      verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      verifiedByName: { type: String, default: '' },
      verifiedAt: { type: Date, default: null },
      verificationNote: { type: String, default: '' },
      usedForTraining: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

complaintSchema.index({ student: 1, createdAt: -1 });
complaintSchema.index({ assignedDepartment: 1, status: 1 });
complaintSchema.index({ duplicateStatus: 1, isDuplicate: 1 });

module.exports = mongoose.model('Complaint', complaintSchema);
