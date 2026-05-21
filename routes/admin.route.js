const express = require("express");
const {
  getDashboard,
  getRevenue,
  listPayments,
  listUsers,
  toggleBlockUser,
} = require("../controllers/admin.controller");
const {
  approveVendor,
  listVendorsForAdmin,
  rejectVendor,
} = require("../controllers/vendor.controller");
const { hideReview } = require("../controllers/review.controller");
const { authorizeRoles, isAuthenticated } = require("../middlewares/auth.middleware");

const router = express.Router();

router.use(isAuthenticated, authorizeRoles("admin"));

router.get("/dashboard", getDashboard);
router.get("/users", listUsers);
router.patch("/users/:id/block", toggleBlockUser);
router.get("/vendors", listVendorsForAdmin);
router.patch("/vendors/:id/approve", approveVendor);
router.patch("/vendors/:id/reject", rejectVendor);
router.patch("/reviews/:id/hide", hideReview);
router.get("/payments", listPayments);
router.get("/revenue", getRevenue);

module.exports = router;
