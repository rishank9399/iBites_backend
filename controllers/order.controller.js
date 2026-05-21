const Order = require("../models/Order");
const Vendor = require("../models/Vendor");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");
const { sendSuccess } = require("../utils/response");
const { buildPagination, getPaginationMeta } = require("../utils/query");
const { toDateOnly } = require("../utils/dates");
const { createNotification } = require("../services/notification.service");

const statusTimestampMap = {
  prepared: "preparedAt",
  out_for_delivery: "outForDeliveryAt",
  delivered: "deliveredAt",
};

const getVendorForUser = async (userId) => {
  const vendor = await Vendor.findOne({ userId });
  if (!vendor) throw new ApiError(404, "Vendor profile not found");
  return vendor;
};

const ensureOrderAccess = async (orderId, user) => {
  const order = await Order.findById(orderId)
    .populate("subscriptionId", "type status paymentStatus")
    .populate("vendorId", "userId businessName")
    .populate("userId", "name email phone");

  if (!order) throw new ApiError(404, "Order not found");
  if (user.role === "admin") return order;
  if (order.userId?._id?.equals(user._id)) return order;
  if (order.vendorId?.userId?.equals(user._id)) return order;
  if (order.deliveryAgentId?.equals(user._id)) return order;

  throw new ApiError(403, "You cannot access this order");
};

exports.getMyOrders = asyncHandler(async (req, res) => {
  const { page, limit, skip } = buildPagination(req.query);
  const filter = { userId: req.user._id };

  if (req.query.status) filter.status = req.query.status;
  if (req.query.date) filter.deliveryDate = toDateOnly(req.query.date);

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .populate("vendorId", "businessName")
      .populate("subscriptionId", "type status")
      .sort({ deliveryDate: -1 })
      .skip(skip)
      .limit(limit),
    Order.countDocuments(filter),
  ]);

  return sendSuccess(
    res,
    200,
    "Orders fetched successfully",
    orders,
    getPaginationMeta(page, limit, total)
  );
});

exports.getOrderById = asyncHandler(async (req, res) => {
  const order = await ensureOrderAccess(req.params.id, req.user);
  return sendSuccess(res, 200, "Order fetched successfully", order);
});

exports.getVendorOrders = asyncHandler(async (req, res) => {
  const vendor = await getVendorForUser(req.user._id);
  const { page, limit, skip } = buildPagination(req.query);
  const filter = { vendorId: vendor._id };

  if (req.query.status) filter.status = req.query.status;
  if (req.query.date) filter.deliveryDate = toDateOnly(req.query.date);

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .populate("userId", "name phone email")
      .populate("subscriptionId", "type status")
      .sort({ deliveryDate: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Order.countDocuments(filter),
  ]);

  return sendSuccess(
    res,
    200,
    "Vendor orders fetched successfully",
    orders,
    getPaginationMeta(page, limit, total)
  );
});

exports.updateOrderStatus = asyncHandler(async (req, res) => {
  const order = await ensureOrderAccess(req.params.id, req.user);
  const { status, failureReason } = req.body;

  if (!status) throw new ApiError(400, "Status is required");

  const vendorOwnsOrder = order.vendorId?.userId?.equals(req.user._id);
  const agentOwnsOrder = order.deliveryAgentId?.equals(req.user._id);

  if (req.user.role !== "admin" && !vendorOwnsOrder && !agentOwnsOrder) {
    throw new ApiError(403, "Only vendor, assigned agent or admin can update orders");
  }

  order.status = status;
  if (failureReason) order.failureReason = failureReason;
  if (statusTimestampMap[status]) {
    order.statusTimestamps[statusTimestampMap[status]] = new Date();
  }

  await order.save();

  await createNotification({
    userId: order.userId._id || order.userId,
    title: "Order updated",
    body: `Your order status is now ${status}.`,
    type: "order_update",
    referenceId: order._id,
  });

  return sendSuccess(res, 200, "Order status updated successfully", order);
});

exports.assignDeliveryAgent = asyncHandler(async (req, res) => {
  const order = await ensureOrderAccess(req.params.id, req.user);
  const vendorOwnsOrder = order.vendorId?.userId?.equals(req.user._id);

  if (req.user.role !== "admin" && !vendorOwnsOrder) {
    throw new ApiError(403, "Only vendor or admin can assign delivery agent");
  }

  if (!req.body.deliveryAgentId) {
    throw new ApiError(400, "deliveryAgentId is required");
  }

  order.deliveryAgentId = req.body.deliveryAgentId;
  await order.save();

  return sendSuccess(res, 200, "Delivery agent assigned successfully", order);
});
