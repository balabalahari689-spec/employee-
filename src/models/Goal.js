const mongoose = require('mongoose');
const { GOAL_STATUSES } = require('../config/constants');

const goalSchema = new mongoose.Schema(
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
    title: {
      type: String,
      required: [true, 'Goal title is required'],
      trim: true,
      minlength: [3, 'Goal title must be at least 3 characters'],
      maxlength: [160, 'Goal title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    category: {
      type: String,
      enum: ['delivery', 'quality', 'learning', 'leadership', 'collaboration', 'innovation'],
      default: 'delivery',
    },
    targetValue: {
      type: Number,
      required: [true, 'Target value is required'],
      min: [1, 'Target value must be positive'],
      default: 100,
    },
    currentValue: {
      type: Number,
      default: 0,
      min: 0,
    },
    unit: {
      type: String,
      trim: true,
      maxlength: 30,
      default: '%',
    },
    weight: {
      type: Number,
      min: 1,
      max: 100,
      default: 100,
    },
    progressPercent: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    status: {
      type: String,
      enum: GOAL_STATUSES,
      default: 'not_started',
      index: true,
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },
    dueDate: {
      type: String,
      required: [true, 'Due date is required'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Due date must be YYYY-MM-DD'],
    },
    period: {
      type: String,
      trim: true,
      required: true,
      index: true,
    },
    assignedByUserId: {
      type: Number,
      required: true,
    },
    assignedByName: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    collection: 'goals',
    timestamps: true,
  }
);

goalSchema.pre('save', function computeProgress(next) {
  if (this.targetValue > 0) {
    const pct = Math.min(100, Math.max(0, Math.round((this.currentValue / this.targetValue) * 10000) / 100));
    this.progressPercent = pct;
    if (pct >= 100 && this.status !== 'cancelled') {
      this.status = 'completed';
    } else if (pct > 0 && this.status === 'not_started') {
      this.status = 'in_progress';
    }
  }
  next();
});

goalSchema.index({ employeeId: 1, period: 1 });

module.exports = mongoose.model('Goal', goalSchema);
