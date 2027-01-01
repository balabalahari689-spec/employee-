const Performance = require("../models/Performance");
const Employee = require("../models/Employee");

// POST /api/performance (Admin adds a performance review)
async function createPerformance(req, res, next) {
  try {
    const {
      employeeId,
      taskName,
      taskDescription,
      completionPercentage,
      rating,
      feedback,
      reviewDate
    } = req.body;

    // Make sure the employee exists
    const employee = await Employee.findById(employeeId);
    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found."
      });
    }

    const performance = await Performance.create({
      employeeId: employeeId,
      taskName: taskName.trim(),
      taskDescription: taskDescription ? taskDescription.trim() : "",
      completionPercentage: Number(completionPercentage),
      rating: Number(rating),
      feedback: feedback ? feedback.trim() : "",
      reviewDate: reviewDate ? new Date(reviewDate) : new Date(),
      reviewedBy: req.user._id
    });

    const populated = await Performance.findById(performance._id)
      .populate("employeeId", "employeeCode fullName department designation")
      .populate("reviewedBy", "name email");

    return res.status(201).json({
      success: true,
      message: "Performance review added successfully.",
      data: populated
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/performance (Admin views all performance reviews with search/filter/sort)
async function getAllPerformance(req, res, next) {
  try {
    const { employeeId, rating, search, sortBy, order } = req.query;

    const filter = {};

    if (employeeId && employeeId.trim() !== "") {
      filter.employeeId = employeeId.trim();
    }

    if (rating && rating.trim() !== "") {
      const ratingNumber = Number(rating);
      if (isNaN(ratingNumber) || ratingNumber < 1 || ratingNumber > 5) {
        return res.status(400).json({
          success: false,
          message: "Rating filter must be between 1 and 5."
        });
      }
      filter.rating = ratingNumber;
    }

    // Case-insensitive search by task name
    if (search && search.trim() !== "") {
      filter.taskName = { $regex: search.trim(), $options: "i" };
    }

    let sortOptions = { reviewDate: -1 };
    const sortDirection = order === "asc" ? 1 : -1;

    if (sortBy === "rating") {
      sortOptions = { rating: sortDirection };
    } else if (sortBy === "completionPercentage") {
      sortOptions = { completionPercentage: sortDirection };
    } else if (sortBy === "reviewDate") {
      sortOptions = { reviewDate: sortDirection };
    }

    const records = await Performance.find(filter)
      .populate("employeeId", "employeeCode fullName department designation")
      .populate("reviewedBy", "name email")
      .sort(sortOptions);

    // Calculate average rating across the returned reviews
    let ratingSum = 0;
    let completionSum = 0;
    for (let i = 0; i < records.length; i++) {
      ratingSum += records[i].rating;
      completionSum += records[i].completionPercentage;
    }

    const averageRating =
      records.length > 0 ? Number((ratingSum / records.length).toFixed(2)) : 0;
    const averageCompletion =
      records.length > 0 ? Number((completionSum / records.length).toFixed(2)) : 0;

    return res.status(200).json({
      success: true,
      count: records.length,
      summary: {
        averageRating: averageRating,
        averageCompletion: averageCompletion
      },
      data: records
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/performance/my-performance (Employee views own performance & average rating)
async function getMyPerformance(req, res, next) {
  try {
    const employeeId = req.user.employeeId;

    if (!employeeId) {
      return res.status(400).json({
        success: false,
        message: "No employee profile is linked to this user account."
      });
    }

    const records = await Performance.find({ employeeId: employeeId })
      .populate("reviewedBy", "name email")
      .sort({ reviewDate: -1 });

    // Calculate average rating using Mongoose aggregation
    const statsResult = await Performance.aggregate([
      { $match: { employeeId: employeeId } },
      {
        $group: {
          _id: "$employeeId",
          averageRating: { $avg: "$rating" },
          averageCompletion: { $avg: "$completionPercentage" },
          totalReviews: { $sum: 1 }
        }
      }
    ]);

    const summary =
      statsResult.length > 0
        ? {
            averageRating: Number(statsResult[0].averageRating.toFixed(2)),
            averageCompletion: Number(statsResult[0].averageCompletion.toFixed(2)),
            totalReviews: statsResult[0].totalReviews
          }
        : {
            averageRating: 0,
            averageCompletion: 0,
            totalReviews: 0
          };

    return res.status(200).json({
      success: true,
      summary: summary,
      data: records
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/performance/:id
async function getPerformanceById(req, res, next) {
  try {
    const record = await Performance.findById(req.params.id)
      .populate("employeeId", "employeeCode fullName department designation")
      .populate("reviewedBy", "name email");

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Performance record not found."
      });
    }

    if (
      req.user.role !== "admin" &&
      (!req.user.employeeId ||
        record.employeeId._id.toString() !== req.user.employeeId.toString())
    ) {
      return res.status(403).json({
        success: false,
        message: "Access forbidden. You cannot view another employee's performance record."
      });
    }

    return res.status(200).json({
      success: true,
      data: record
    });
  } catch (error) {
    next(error);
  }
}

// PUT /api/performance/:id (Admin updates a performance review)
async function updatePerformance(req, res, next) {
  try {
    const {
      taskName,
      taskDescription,
      completionPercentage,
      rating,
      feedback,
      reviewDate
    } = req.body;

    const updates = {};
    if (taskName !== undefined) updates.taskName = taskName.trim();
    if (taskDescription !== undefined) updates.taskDescription = taskDescription.trim();
    if (completionPercentage !== undefined) {
      const completionNum = Number(completionPercentage);
      if (isNaN(completionNum) || completionNum < 0 || completionNum > 100) {
        return res.status(400).json({
          success: false,
          message: "Completion percentage must be between 0 and 100."
        });
      }
      updates.completionPercentage = completionNum;
    }
    if (rating !== undefined) {
      const ratingNum = Number(rating);
      if (isNaN(ratingNum) || ratingNum < 1 || ratingNum > 5) {
        return res.status(400).json({
          success: false,
          message: "Rating must be between 1 and 5."
        });
      }
      updates.rating = ratingNum;
    }
    if (feedback !== undefined) updates.feedback = feedback.trim();
    if (reviewDate !== undefined) updates.reviewDate = new Date(reviewDate);

    const updatedRecord = await Performance.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true
    })
      .populate("employeeId", "employeeCode fullName department designation")
      .populate("reviewedBy", "name email");

    if (!updatedRecord) {
      return res.status(404).json({
        success: false,
        message: "Performance record not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Performance record updated successfully.",
      data: updatedRecord
    });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/performance/:id (Admin deletes a performance review)
async function deletePerformance(req, res, next) {
  try {
    const deleted = await Performance.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Performance record not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Performance record deleted successfully."
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createPerformance: createPerformance,
  getAllPerformance: getAllPerformance,
  getMyPerformance: getMyPerformance,
  getPerformanceById: getPerformanceById,
  updatePerformance: updatePerformance,
  deletePerformance: deletePerformance
};
