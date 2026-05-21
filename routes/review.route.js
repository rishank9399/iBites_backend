const express = require("express");
const {
  createReview,
  deleteReview,
  getMyReviews,
  getVendorReviews,
  updateReview,
} = require("../controllers/review.controller");
const { isAuthenticated, optionalAuth } = require("../middlewares/auth.middleware");

const router = express.Router();

router.post("/", isAuthenticated, createReview);
router.get("/me", isAuthenticated, getMyReviews);
router.get("/vendors/:vendorId", optionalAuth, getVendorReviews);
router.put("/:id", isAuthenticated, updateReview);
router.delete("/:id", isAuthenticated, deleteReview);

module.exports = router;
