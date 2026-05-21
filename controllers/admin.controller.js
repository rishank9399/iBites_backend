const Order = require("../models/Order");
const Payment = require("../models/Payment");
const Subscription = require("../models/Subscription");
const User = require("../models/User");
const Vendor = require("../models/Vendor");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/response");
const { buildPagination, getPaginationMeta } = require("../utils/query");

exports.getDashboard = asyncHandler(async (req, res) => {
  const [
    totalUsers,
    totalVendors,
    pendingVendors,
    activeSubscriptions,
    todayOrders,
    revenue,
  ] = await Promise.all([
    User.countDocuments(),
    Vendor.countDocuments(),
    Vendor.countDocuments({ isApproved: false }),
    Subscription.countDocuments({ status: "active", paymentStatus: "paid" }),
    Order.countDocuments({
      deliveryDate: {
        $gte: new Date(new Date().setHours(0, 0, 0, 0)),
        $lt: new Date(new Date().setHours(24, 0, 0, 0)),
      },
    }),
    Payment.aggregate([
      { $match: { status: "success" } },
      { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } },
    ]),
  ]);

  return sendSuccess(res, 200, "Dashboard fetched successfully", {
    totalUsers,
    totalVendors,
    pendingVendors,
    activeSubscriptions,
    todayOrders,
    revenue: revenue[0]?.total || 0,
    successfulPayments: revenue[0]?.count || 0,
  });
});

exports.listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = buildPagination(req.query);
  const filter = {};

  if (req.query.role) filter.role = req.query.role;
  if (req.query.isBlocked !== undefined) {
    filter.isBlocked = req.query.isBlocked === "true";
  }
  if (req.query.search) {
    filter.$or = [
      { name: new RegExp(req.query.search, "i") },
      { email: new RegExp(req.query.search, "i") },
      { phone: new RegExp(req.query.search, "i") },
    ];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .select("-password -refreshToken -otpHash -otpExpiresAt")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  return sendSuccess(
    res,
    200,
    "Users fetched successfully",
    users,
    getPaginationMeta(page, limit, total)
  );
});

exports.toggleBlockUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ success: false, message: "User not found" });

  user.isBlocked = req.body.isBlocked === undefined ? !user.isBlocked : req.body.isBlocked;
  if (user.isBlocked) user.refreshToken = null;
  await user.save({ validateBeforeSave: false });

  return sendSuccess(res, 200, "User block status updated successfully", {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    isBlocked: user.isBlocked,
  });
});

exports.listPayments = asyncHandler(async (req, res) => {
  const { page, limit, skip } = buildPagination(req.query);
  const filter = {};

  if (req.query.status) filter.status = req.query.status;
  if (req.query.gateway) filter.gateway = req.query.gateway;

  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .populate("userId", "name email phone")
      .populate("subscriptionId", "type status paymentStatus")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Payment.countDocuments(filter),
  ]);

  return sendSuccess(
    res,
    200,
    "Payments fetched successfully",
    payments,
    getPaginationMeta(page, limit, total)
  );
});

exports.getRevenue = asyncHandler(async (req, res) => {
  const match = { status: "success" };

  if (req.query.from || req.query.to) {
    match.createdAt = {};
    if (req.query.from) match.createdAt.$gte = new Date(req.query.from);
    if (req.query.to) match.createdAt.$lte = new Date(req.query.to);
  }

  const [summary, byGateway, byMethod] = await Promise.all([
    Payment.aggregate([
      { $match: match },
      { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } },
    ]),
    Payment.aggregate([
      { $match: match },
      { $group: { _id: "$gateway", total: { $sum: "$amount" }, count: { $sum: 1 } } },
    ]),
    Payment.aggregate([
      { $match: match },
      {
        $group: {
          _id: "$paymentMethod",
          total: { $sum: "$amount" },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  return sendSuccess(res, 200, "Revenue fetched successfully", {
    total: summary[0]?.total || 0,
    count: summary[0]?.count || 0,
    byGateway,
    byMethod,
  });
});
