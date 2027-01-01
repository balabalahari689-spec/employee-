const mongoose = require('mongoose');

const kpiLogSchema = new mongoose.Schema(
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
    metricName: {
      type: String,
      required: [true, 'KPI metric name is required'],
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    category: {
      type: String,
      enum: ['productivity', 'quality', 'efficiency', 'customer', 'learning', 'initiative'],
      default: 'productivity',
    },
    targetValue: {
      type: Number,
      required: [true, 'Target value is required'],
      min: [0.01, 'Target value must be greater than 0'],
    },
    actualValue: {
      type: Number,
      required: [true, 'Actual value is required'],
      min: 0,
    },
    unit: {
      type: String,
      trim: true,
      maxlength: 30,
      default: 'pts',
    },
    achievementScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    period: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    recordedDate: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Recorded date must be YYYY-MM-DD'],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    recordedByUserId: {
      type: Number,
      required: true,
    },
    recordedByName: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    collection: 'kpi_logs',
    timestamps: true,
  }
);

kpiLogSchema.pre('save', function computeScore(next) {
  if (this.targetValue > 0) {
    this.achievementScore = Math.min(
      100,
      Math.max(0, Math.round((this.actualValue / this.targetValue) * 10000) / 100)
    );
  }
  next();
});

kpiLogSchema.index({ employeeId: 1, period: 1 });

module.exports = mongoose.model('KpiLog', kpiLogSchema);
