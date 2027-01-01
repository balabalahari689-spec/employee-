const { runQuery, getOne, getAll } = require("../config/sqlite");

// POST /api/departments (Insert a new department into SQLite)
async function createDepartment(req, res, next) {
  try {
    const { departmentName, description } = req.body;

    if (!departmentName || departmentName.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Department name is required."
      });
    }

    const result = await runQuery(
      "INSERT INTO departments (departmentName, description) VALUES (?, ?)",
      [departmentName.trim(), description ? description.trim() : ""]
    );

    const newDepartment = await getOne("SELECT * FROM departments WHERE id = ?", [
      result.lastID
    ]);

    return res.status(201).json({
      success: true,
      message: "Department added successfully.",
      data: newDepartment
    });
  } catch (error) {
    if (error.message && error.message.includes("UNIQUE constraint failed")) {
      return res.status(409).json({
        success: false,
        message: "A department with this name already exists."
      });
    }
    next(error);
  }
}

// GET /api/departments (Fetch departments with designation count using LEFT JOIN)
async function getAllDepartments(req, res, next) {
  try {
    const departments = await getAll(
      `SELECT d.id, d.departmentName, d.description,
              COUNT(des.id) AS designationCount
       FROM departments d
       LEFT JOIN designations des ON d.id = des.departmentId
       GROUP BY d.id
       ORDER BY d.departmentName ASC`
    );

    return res.status(200).json({
      success: true,
      count: departments.length,
      data: departments
    });
  } catch (error) {
    next(error);
  }
}

// PUT /api/departments/:id (Update department details in SQLite)
async function updateDepartment(req, res, next) {
  try {
    const departmentId = Number(req.params.id);
    const { departmentName, description } = req.body;

    if (isNaN(departmentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid department ID."
      });
    }

    const existing = await getOne("SELECT * FROM departments WHERE id = ?", [departmentId]);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Department not found."
      });
    }

    const updatedName = departmentName ? departmentName.trim() : existing.departmentName;
    const updatedDescription =
      description !== undefined ? description.trim() : existing.description;

    await runQuery(
      "UPDATE departments SET departmentName = ?, description = ? WHERE id = ?",
      [updatedName, updatedDescription, departmentId]
    );

    const updated = await getOne("SELECT * FROM departments WHERE id = ?", [departmentId]);

    return res.status(200).json({
      success: true,
      message: "Department updated successfully.",
      data: updated
    });
  } catch (error) {
    if (error.message && error.message.includes("UNIQUE constraint failed")) {
      return res.status(409).json({
        success: false,
        message: "Another department already uses that name."
      });
    }
    next(error);
  }
}

// DELETE /api/departments/:id (Delete department if no designations reference it)
async function deleteDepartment(req, res, next) {
  try {
    const departmentId = Number(req.params.id);
    if (isNaN(departmentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid department ID."
      });
    }

    const existing = await getOne("SELECT * FROM departments WHERE id = ?", [departmentId]);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Department not found."
      });
    }

    await runQuery("DELETE FROM departments WHERE id = ?", [departmentId]);

    return res.status(200).json({
      success: true,
      message: "Department deleted successfully."
    });
  } catch (error) {
    if (error.message && error.message.includes("FOREIGN KEY constraint failed")) {
      return res.status(409).json({
        success: false,
        message:
          "Cannot delete this department because one or more designations are linked to it."
      });
    }
    next(error);
  }
}

// POST /api/designations (Insert a designation linked to a department)
async function createDesignation(req, res, next) {
  try {
    const { designationName, departmentId } = req.body;

    if (!designationName || designationName.trim() === "" || !departmentId) {
      return res.status(400).json({
        success: false,
        message: "Designation name and departmentId are required."
      });
    }

    const deptIdNumber = Number(departmentId);
    const department = await getOne("SELECT * FROM departments WHERE id = ?", [deptIdNumber]);
    if (!department) {
      return res.status(404).json({
        success: false,
        message: "Selected department does not exist."
      });
    }

    const result = await runQuery(
      "INSERT INTO designations (designationName, departmentId) VALUES (?, ?)",
      [designationName.trim(), deptIdNumber]
    );

    const created = await getOne(
      `SELECT des.id, des.designationName, des.departmentId, d.departmentName
       FROM designations des
       INNER JOIN departments d ON des.departmentId = d.id
       WHERE des.id = ?`,
      [result.lastID]
    );

    return res.status(201).json({
      success: true,
      message: "Designation added successfully.",
      data: created
    });
  } catch (error) {
    if (error.message && error.message.includes("UNIQUE constraint failed")) {
      return res.status(409).json({
        success: false,
        message: "This designation already exists in the selected department."
      });
    }
    next(error);
  }
}

// GET /api/designations (Fetch designations joined with departments table)
async function getAllDesignations(req, res, next) {
  try {
    const { departmentId } = req.query;

    let sql = `
      SELECT des.id, des.designationName, des.departmentId, d.departmentName
      FROM designations des
      INNER JOIN departments d ON des.departmentId = d.id
    `;
    const params = [];

    if (departmentId && !isNaN(Number(departmentId))) {
      sql += " WHERE des.departmentId = ?";
      params.push(Number(departmentId));
    }

    sql += " ORDER BY d.departmentName ASC, des.designationName ASC";

    const designations = await getAll(sql, params);

    return res.status(200).json({
      success: true,
      count: designations.length,
      data: designations
    });
  } catch (error) {
    next(error);
  }
}

// PUT /api/designations/:id (Update designation name or department in SQLite)
async function updateDesignation(req, res, next) {
  try {
    const designationId = Number(req.params.id);
    const { designationName, departmentId } = req.body;

    if (isNaN(designationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid designation ID."
      });
    }

    const existing = await getOne("SELECT * FROM designations WHERE id = ?", [designationId]);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Designation not found."
      });
    }

    const updatedName = designationName ? designationName.trim() : existing.designationName;
    const updatedDeptId = departmentId ? Number(departmentId) : existing.departmentId;

    const dept = await getOne("SELECT id FROM departments WHERE id = ?", [updatedDeptId]);
    if (!dept) {
      return res.status(404).json({
        success: false,
        message: "Selected department does not exist."
      });
    }

    await runQuery(
      "UPDATE designations SET designationName = ?, departmentId = ? WHERE id = ?",
      [updatedName, updatedDeptId, designationId]
    );

    const updated = await getOne(
      `SELECT des.id, des.designationName, des.departmentId, d.departmentName
       FROM designations des
       INNER JOIN departments d ON des.departmentId = d.id
       WHERE des.id = ?`,
      [designationId]
    );

    return res.status(200).json({
      success: true,
      message: "Designation updated successfully.",
      data: updated
    });
  } catch (error) {
    if (error.message && error.message.includes("UNIQUE constraint failed")) {
      return res.status(409).json({
        success: false,
        message: "This designation already exists in the selected department."
      });
    }
    next(error);
  }
}

// DELETE /api/designations/:id (Optional delete helper for designation management)
async function deleteDesignation(req, res, next) {
  try {
    const designationId = Number(req.params.id);
    if (isNaN(designationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid designation ID."
      });
    }

    const result = await runQuery("DELETE FROM designations WHERE id = ?", [designationId]);
    if (result.changes === 0) {
      return res.status(404).json({
        success: false,
        message: "Designation not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Designation deleted successfully."
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createDepartment: createDepartment,
  getAllDepartments: getAllDepartments,
  updateDepartment: updateDepartment,
  deleteDepartment: deleteDepartment,
  createDesignation: createDesignation,
  getAllDesignations: getAllDesignations,
  updateDesignation: updateDesignation,
  deleteDesignation: deleteDesignation
};
