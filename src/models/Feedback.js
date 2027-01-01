const mongoose = require('mongoose');
const { FEEDBACK_TYPES } = require('../config/constants');

const feedbackSchema = new mongoose.Schema(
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
    fromUserId: {
      type: Number,
      required: true,
    },
    fromName: {
      type: String,
      required: true,
      trim: true,
    },
    feedbackType: {
      type: String,
      enum: FEEDBACK_TYPES,
      required: true,
      default: 'manager',
    },
    rating: {
      type: Number,
      required: [true, 'Rating is required'],
      min: [1, 'Rating must be between 1 and 5'],
      max: [5, 'Rating must be between 1 and 5'],
    },
    learningScore: {
      type: Number,
      min: [0, 'Learning score must be between 0 and 100'],
      max: [100, 'Learning score must be between 0 and 100'],
      default: null,
    },
    period: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    comments: {
      type: String,
      required: [true, 'Feedback comments are required'],
      trim: true,
      minlength: [5, 'Comments must be at least 5 characters'],
      maxlength: 1500,
    },
    strengths: {
      type: String,
      trim: true,
      maxlength: 600,
      default: '',
    },
    improvements: {
      type: String,
      trim: true,
      maxlength: 600,
      default: '',
    },
  },
  {
    collection: 'feedback',
    timestamps: true,
  }
);

feedbackSchema.index({ employeeId: 1, period: 1 });

module.exports = mongoose.model('Feedback', feedbackSchema);
