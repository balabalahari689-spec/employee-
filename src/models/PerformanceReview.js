const mongoose = require('mongoose');

const performanceReviewSchema = new mongoose.Schema(
  {
    employeeId: {
      type: Number,
      required: [true, 'employeeId (SQLite reference) is required'],
      index: true,
      min: 1,
    },
    employeeName: {
      type: String,
      required: true,
      trim: true,
    },
    departmentName: {
      type: String,
      trim: true,
      default: '',
    },
    period: {
      type: String,
      required: [true, 'Review period is required'],
      trim: true,
      index: true,
    },
    scores: {
      goals: { type: Number, required: true, min: 0, max: 100 },
      kpis: { type: Number, required: true, min: 0, max: 100 },
      attendance: { type: Number, required: true, min: 0, max: 100 },
      feedback: { type: Number, required: true, min: 0, max: 100 },
      learning: { type: Number, required: true, min: 0, max: 100 },
    },
    weights: {
      goals: { type: Number, default: 0.35 },
      kpis: { type: Number, default: 0.25 },
      attendance: { type: Number, default: 0.15 },
      feedback: { type: Number, default: 0.15 },
      learning: { type: Number, default: 0.10 },
    },
    finalScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    rating: {
      type: String,
      enum: [
        'Outstanding',
        'Exceeds Expectations',
        'Meets Expectations',
        'Needs Improvement',
        'Unsatisfactory',
      ],
      required: true,
    },
    remarks: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    metricsSnapshot: {
      goalsCount: { type: Number, default: 0 },
      kpisCount: { type: Number, default: 0 },
      feedbackCount: { type: Number, default: 0 },
      attendancePresentDays: { type: Number, default: 0 },
      attendanceTotalDays: { type: Number, default: 0 },
    },
    reviewerUserId: {
      type: Number,
      required: true,
    },
    reviewerName: {
      type: String,
      trim: true,
      default: '',
    },
    reviewedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: 'performance_reviews',
    timestamps: true,
  }
);

performanceReviewSchema.index({ employeeId: 1, period: 1 }, { unique: true });

module.exports = mongoose.model('PerformanceReview', performanceReviewSchema);
