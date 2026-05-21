const express = require("express");
const {
  addPauseDate,
  cancelSubscription,
  createSubscription,
  getMySubscriptions,
  getSubscriptionById,
  pauseSubscription,
  removePauseDate,
  resumeSubscription,
} = require("../controllers/subscription.controller");
const { isAuthenticated } = require("../middlewares/auth.middleware");

const router = express.Router();

router.use(isAuthenticated);

router.post("/", createSubscription);
router.get("/me", getMySubscriptions);
router.get("/:id", getSubscriptionById);
router.patch("/:id/pause", pauseSubscription);
router.patch("/:id/resume", resumeSubscription);
router.patch("/:id/cancel", cancelSubscription);
router.post("/:id/pause-dates", addPauseDate);
router.delete("/:id/pause-dates/:date", removePauseDate);

module.exports = router;
