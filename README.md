const express = require("express");
const router = express.Router();

// =======================
// AUTH ROUTES
// =======================
router.post("/auth/register");
router.post("/auth/login");
router.post("/auth/logout");
router.post("/auth/refresh-token");
router.post("/auth/send-otp");
router.post("/auth/verify-otp");

// =======================
// USER ROUTES
// =======================
router.get("/users/me");
router.put("/users/me");
router.delete("/users/me");

// Address
router.post("/users/addresses");
router.get("/users/addresses");
router.put("/users/addresses/:id");
router.delete("/users/addresses/:id");
router.patch("/users/addresses/:id/set-default");

// =======================
// VENDOR ROUTES
// =======================
router.post("/vendors");
router.get("/vendors/me");
router.put("/vendors/me");

// KYC
router.post("/vendors/kyc");
router.get("/vendors/kyc");

// =======================
// ADMIN - VENDOR
// =======================
router.get("/admin/vendors");
router.patch("/admin/vendors/:id/approve");
router.patch("/admin/vendors/:id/reject");

// =======================
// MEAL PLAN ROUTES
// =======================
router.post("/meal-plans");
router.get("/meal-plans");
router.get("/meal-plans/vendor/:vendorId");
router.put("/meal-plans/:id");
router.delete("/meal-plans/:id");
router.patch("/meal-plans/:id/toggle-active");

// =======================
// SUBSCRIPTION ROUTES
// =======================
router.post("/subscriptions");
router.get("/subscriptions/me");
router.get("/subscriptions/:id");

router.patch("/subscriptions/:id/pause");
router.patch("/subscriptions/:id/resume");
router.patch("/subscriptions/:id/cancel");

// Pause dates
router.post("/subscriptions/:id/pause-dates");
router.delete("/subscriptions/:id/pause-dates/:date");

// =======================
// ORDER ROUTES
// =======================
router.get("/orders/me");
router.get("/orders/:id");

// Vendor orders
router.get("/vendors/orders");

// Update order status
router.patch("/orders/:id/status");

// Assign delivery agent
router.patch("/orders/:id/assign-agent");

// =======================
// PAYMENT ROUTES
// =======================
router.post("/payments/initiate");
router.post("/payments/verify");

router.get("/payments/me");
router.get("/payments/:id");

router.post("/payments/:id/refund");

// =======================
// REVIEW ROUTES
// =======================
router.post("/reviews");
router.get("/vendors/:vendorId/reviews");
router.put("/reviews/:id");
router.delete("/reviews/:id");

// Admin review moderation
router.patch("/admin/reviews/:id/hide");

// =======================
// NOTIFICATION ROUTES
// =======================
router.get("/notifications");
router.patch("/notifications/:id/read");
router.patch("/notifications/read-all");

// =======================
// ADMIN ROUTES
// =======================

// Dashboard
router.get("/admin/dashboard");

// Users
router.get("/admin/users");
router.patch("/admin/users/:id/block");

// Payments / Revenue
router.get("/admin/payments");
router.get("/admin/revenue");

module.exports = router;