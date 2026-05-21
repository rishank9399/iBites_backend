const crypto = require("crypto");

const MealPlan = require("../models/MealPlan");
const Payment = require("../models/Payment");
const Subscription = require("../models/Subscription");
const Vendor = require("../models/Vendor");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");
const { sendSuccess } = require("../utils/response");
const { buildPagination, getPaginationMeta } = require("../utils/query");
const { generateOrdersForSubscription } = require("../services/order.service");
const { createNotification } = require("../services/notification.service");

const ensurePaymentAccess = async (paymentId, user) => {
  const payment = await Payment.findById(paymentId)
    .populate("subscriptionId")
    .populate("userId", "name email phone");

  if (!payment) throw new ApiError(404, "Payment not found");
  if (user.role === "admin") return payment;
  if (payment.userId?._id?.equals(user._id)) return payment;

  throw new ApiError(403, "You cannot access this payment");
};

exports.initiatePayment = asyncHandler(async (req, res) => {
  const { subscriptionId, paymentMethod, gateway = "razorpay" } = req.body;
  if (!subscriptionId || !paymentMethod) {
    throw new ApiError(400, "subscriptionId and paymentMethod are required");
  }

  const subscription = await Subscription.findById(subscriptionId);
  if (!subscription) throw new ApiError(404, "Subscription not found");
  if (!subscription.userId.equals(req.user._id) && req.user.role !== "admin") {
    throw new ApiError(403, "You can only pay for your own subscription");
  }

  const existingPending = await Payment.findOne({
    subscriptionId,
    status: "pending",
  });

  if (existingPending) {
    return sendSuccess(res, 200, "Pending payment already exists", existingPending);
  }

  const payment = await Payment.create({
    userId: subscription.userId,
    subscriptionId,
    amount: subscription.amountPaid,
    currency: req.body.currency || "INR",
    paymentMethod,
    gateway,
    transactionId:
      req.body.transactionId || `ibites_${Date.now()}_${crypto.randomUUID()}`,
    gatewayResponse: {
      mode: "initiated",
      clientReferenceId: req.body.clientReferenceId,
    },
  });

  return sendSuccess(res, 201, "Payment initiated successfully", payment);
});

exports.verifyPayment = asyncHandler(async (req, res) => {
  const { paymentId, transactionId, gatewayResponse, status = "success" } = req.body;

  if (!paymentId && !transactionId) {
    throw new ApiError(400, "paymentId or transactionId is required");
  }

  const payment = paymentId
    ? await Payment.findById(paymentId)
    : await Payment.findOne({ transactionId });

  if (!payment) throw new ApiError(404, "Payment not found");
  if (!payment.userId.equals(req.user._id) && req.user.role !== "admin") {
    throw new ApiError(403, "You can only verify your own payment");
  }

  const wasSuccessful = payment.status === "success";
  payment.status = status === "failed" ? "failed" : "success";
  payment.gatewayResponse = {
    ...(payment.gatewayResponse || {}),
    ...(gatewayResponse || {}),
    verifiedAt: new Date(),
  };
  await payment.save();

  const subscription = await Subscription.findById(payment.subscriptionId);
  if (!subscription) throw new ApiError(404, "Subscription not found");

  if (payment.status === "success") {
    subscription.paymentStatus = "paid";
    subscription.status = "active";
    await subscription.save();

    const plan = await MealPlan.findById(subscription.mealPlanId);
    if (plan) await generateOrdersForSubscription(subscription, plan);

    if (!wasSuccessful) {
      await Vendor.findByIdAndUpdate(subscription.vendorId, {
        $inc: { activeSubscriptions: 1 },
      });
    }
  } else {
    subscription.paymentStatus = "failed";
    await subscription.save();
  }

  await createNotification({
    userId: subscription.userId,
    title: "Payment updated",
    body:
      payment.status === "success"
        ? "Your subscription payment was successful."
        : "Your subscription payment failed.",
    type: "payment_update",
    referenceId: payment._id,
  });

  return sendSuccess(res, 200, "Payment verified successfully", payment);
});

exports.getMyPayments = asyncHandler(async (req, res) => {
  const { page, limit, skip } = buildPagination(req.query);
  const filter = { userId: req.user._id };

  if (req.query.status) filter.status = req.query.status;

  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .populate("subscriptionId", "type status")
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

exports.getPaymentById = asyncHandler(async (req, res) => {
  const payment = await ensurePaymentAccess(req.params.id, req.user);
  return sendSuccess(res, 200, "Payment fetched successfully", payment);
});

exports.refundPayment = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) throw new ApiError(404, "Payment not found");
  if (payment.status !== "success") {
    throw new ApiError(400, "Only successful payments can be refunded");
  }

  const amount = req.body.amount || payment.amount;
  if (amount > payment.amount) throw new ApiError(400, "Refund exceeds payment");

  payment.status = "refunded";
  payment.refund = {
    amount,
    reason: req.body.reason,
    refundedAt: new Date(),
  };
  await payment.save();

  await Subscription.findByIdAndUpdate(payment.subscriptionId, {
    paymentStatus: "refunded",
    status: "cancelled",
  });

  await createNotification({
    userId: payment.userId,
    title: "Payment refunded",
    body: "Your payment refund has been processed.",
    type: "payment_update",
    referenceId: payment._id,
  });

  return sendSuccess(res, 200, "Payment refunded successfully", payment);
});
