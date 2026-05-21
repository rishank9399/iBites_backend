const express = require("express");

const adminRoutes = require("./admin.route");
const authRoutes = require("./auth.route");
const mealPlanRoutes = require("./mealPlan.route");
const notificationRoutes = require("./notification.route");
const orderRoutes = require("./order.route");
const paymentRoutes = require("./payment.route");
const reviewRoutes = require("./review.route");
const subscriptionRoutes = require("./subscription.route");
const userRoutes = require("./user.route");
const vendorRoutes = require("./vendor.route");
const { getVendorReviews } = require("../controllers/review.controller");
const { optionalAuth } = require("../middlewares/auth.middleware");

const router = express.Router();

router.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "iBites API is healthy",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.get("/vendors/:vendorId/reviews", optionalAuth, getVendorReviews);
router.use("/vendors", vendorRoutes);
router.use("/meal-plans", mealPlanRoutes);
router.use("/subscriptions", subscriptionRoutes);
router.use("/orders", orderRoutes);
router.use("/payments", paymentRoutes);
router.use("/reviews", reviewRoutes);
router.use("/notifications", notificationRoutes);
router.use("/admin", adminRoutes);

module.exports = router;
