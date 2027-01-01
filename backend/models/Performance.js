const mongoose = require("mongoose");

// Schema for tracking employee tasks, completion percentages, ratings, and feedback
const performanceSchema = new mongoose.Schema({
  employeeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Employee",
    required: [true, "Employee ID is required"]
  },
  taskName: {
    type: String,
    required: [true, "Task name is required"],
    trim: true
  },
  taskDescription: {
    type: String,
    default: "",
    trim: true
  },
  completionPercentage: {
    type: Number,
    required: [true, "Completion percentage is required"],
    min: [0, "Completion percentage must be between 0 and 100"],
    max: [100, "Completion percentage must be between 0 and 100"]
  },
  rating: {
    type: Number,
    required: [true, "Rating is required"],
    min: [1, "Rating must be between 1 and 5"],
    max: [5, "Rating must be between 1 and 5"]
  },
  feedback: {
    type: String,
    default: "",
    trim: true
  },
  reviewDate: {
    type: Date,
    default: Date.now
  },
  // Reference to the admin user who created the review (optional for legacy records)
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model("Performance", performanceSchema);
