const express = require("express");
const {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} = require("../controllers/notification.controller");
const { isAuthenticated } = require("../middlewares/auth.middleware");

const router = express.Router();

router.use(isAuthenticated);

router.get("/", getNotifications);
router.patch("/read-all", markAllNotificationsRead);
router.patch("/:id/read", markNotificationRead);

module.exports = router;
