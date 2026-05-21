const express = require("express");
const {
  getMyPayments,
  getPaymentById,
  initiatePayment,
  refundPayment,
  verifyPayment,
} = require("../controllers/payment.controller");
const { authorizeRoles, isAuthenticated } = require("../middlewares/auth.middleware");

const router = express.Router();

router.use(isAuthenticated);

router.post("/initiate", initiatePayment);
router.post("/verify", verifyPayment);
router.get("/me", getMyPayments);
router.get("/:id", getPaymentById);
router.post("/:id/refund", authorizeRoles("admin"), refundPayment);

module.exports = router;
