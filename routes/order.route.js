const express = require("express");
const {
  assignDeliveryAgent,
  getMyOrders,
  getOrderById,
  updateOrderStatus,
} = require("../controllers/order.controller");
const { isAuthenticated } = require("../middlewares/auth.middleware");

const router = express.Router();

router.use(isAuthenticated);

router.get("/me", getMyOrders);
router.get("/:id", getOrderById);
router.patch("/:id/status", updateOrderStatus);
router.patch("/:id/assign-agent", assignDeliveryAgent);

module.exports = router;
