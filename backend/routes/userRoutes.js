const express = require("express");
const router = express.Router();
const userController = require("../controllers/userController");
const authenticateUser = require("../middleware/authMiddleware");
const { authorizeAdmin } = require("../middleware/roleMiddleware");
const { validateObjectIdParam } = require("../middleware/validationMiddleware");

// All user management endpoints are restricted to Admin users
router.use(authenticateUser);
router.use(authorizeAdmin);

router.get("/", userController.getAllUsers);
router.post("/", userController.createUser);
router.put("/:id", validateObjectIdParam("id"), userController.updateUser);
router.delete("/:id", validateObjectIdParam("id"), userController.deleteUser);

module.exports = router;
