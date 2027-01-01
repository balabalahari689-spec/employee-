const departmentService = require('../services/departmentService');
const { logActivity } = require('../services/activityLogService');

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const list = asyncHandler(async (_req, res) => {
  const departments = departmentService.listDepartments();
  res.json({ success: true, count: departments.length, data: departments });
});

const getById = asyncHandler(async (req, res) => {
  const department = departmentService.getDepartmentById(req.params.id);
  res.json({ success: true, data: department });
});

const create = asyncHandler(async (req, res) => {
  const department = departmentService.createDepartment(req.body);
  await logActivity({
    req,
    action: 'DEPARTMENT_CREATE',
    entityType: 'department',
    entityId: department.id,
    details: { name: department.name, code: department.code },
  });
  res.status(201).json({ success: true, message: 'Department created successfully.', data: department });
});

const update = asyncHandler(async (req, res) => {
  const department = departmentService.updateDepartment(req.params.id, req.body);
  await logActivity({
    req,
    action: 'DEPARTMENT_UPDATE',
    entityType: 'department',
    entityId: department.id,
    details: { name: department.name },
  });
  res.json({ success: true, message: 'Department updated successfully.', data: department });
});

const remove = asyncHandler(async (req, res) => {
  const department = departmentService.deleteDepartment(req.params.id);
  await logActivity({
    req,
    action: 'DEPARTMENT_DELETE',
    entityType: 'department',
    entityId: department.id,
    details: { name: department.name },
  });
  res.json({ success: true, message: 'Department deleted successfully.' });
});

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
};
