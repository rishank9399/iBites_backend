const MealPlan = require("../models/MealPlan");
const Order = require("../models/Order");
const Subscription = require("../models/Subscription");
const User = require("../models/User");
const Vendor = require("../models/Vendor");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");
const { sendSuccess } = require("../utils/response");
const { buildPagination, getPaginationMeta } = require("../utils/query");
const {
  getSubscriptionEndDate,
  isSameDay,
  toDateOnly,
} = require("../utils/dates");
const { createNotification } = require("../services/notification.service");

const getAmountForType = (plan, type) => {
  if (type === "trial") {
    return (
      plan.pricing?.trial?.weekdayPrice ??
      plan.pricing?.trial?.weekendPrice ??
      plan.pricing?.weeklyPrice ??
      0
    );
  }
  if (type === "weekly") return plan.pricing?.weeklyPrice ?? 0;
  if (type === "monthly") return plan.pricing?.monthlyPrice ?? 0;
  return null;
};

const getAddressSnapshot = async (userId, addressId, addressBody) => {
  if (addressBody) return addressBody;

  const user = await User.findById(userId).select("addresses");
  if (!user) throw new ApiError(404, "User not found");

  const address = addressId
    ? user.addresses.id(addressId)
    : user.addresses.find((item) => item.isDefault);

  if (!address) throw new ApiError(400, "Delivery address is required");

  return {
    street: address.street,
    city: address.city,
    pincode: address.pincode,
    location: address.location,
  };
};

const findSubscriptionForAccess = async (id, user) => {
  const subscription = await Subscription.findById(id)
    .populate("mealPlanId")
    .populate("vendorId", "userId businessName");

  if (!subscription) throw new ApiError(404, "Subscription not found");
  if (user.role === "admin") return subscription;
  if (subscription.userId.equals(user._id)) return subscription;
  if (subscription.vendorId?.userId?.equals(user._id)) return subscription;

  throw new ApiError(403, "You cannot access this subscription");
};

exports.createSubscription = asyncHandler(async (req, res) => {
  const { mealPlanId, type, startDate, addressId, deliveryAddress } = req.body;
  if (!mealPlanId || !type || !startDate) {
    throw new ApiError(400, "mealPlanId, type and startDate are required");
  }

  const plan = await MealPlan.findById(mealPlanId).populate("vendorId");
  if (!plan || !plan.isActive) throw new ApiError(404, "Active meal plan not found");
  if (!plan.vendorId?.isApproved) throw new ApiError(403, "Vendor is not approved");

  const normalizedStart = toDateOnly(startDate);
  if (!normalizedStart) throw new ApiError(400, "Invalid startDate");

  const endDate = getSubscriptionEndDate(normalizedStart, type);
  if (!endDate) throw new ApiError(400, "Invalid subscription type");

  const amountPaid = getAmountForType(plan, type);
  if (amountPaid === null) throw new ApiError(400, "Invalid subscription type");

  const subscription = await Subscription.create({
    userId: req.user._id,
    vendorId: plan.vendorId._id,
    mealPlanId: plan._id,
    mealPlanSnapshot: {
      title: plan.title,
      mealType: plan.mealType,
      pricing: plan.pricing,
      vendorId: plan.vendorId._id,
    },
    type,
    startDate: normalizedStart,
    endDate,
    deliveryAddress: await getAddressSnapshot(
      req.user._id,
      addressId,
      deliveryAddress
    ),
    amountPaid,
    paymentStatus: "pending",
  });

  await createNotification({
    userId: req.user._id,
    title: "Subscription created",
    body: "Complete payment to activate meal deliveries.",
    type: "subscription_update",
    referenceId: subscription._id,
  });

  return sendSuccess(
    res,
    201,
    "Subscription created successfully",
    subscription
  );
});

exports.getMySubscriptions = asyncHandler(async (req, res) => {
  const { page, limit, skip } = buildPagination(req.query);
  const filter =
    req.user.role === "vendor"
      ? { vendorId: (await Vendor.findOne({ userId: req.user._id }))?._id }
      : { userId: req.user._id };

  if (req.query.status) filter.status = req.query.status;
  if (!filter.vendorId && req.user.role === "vendor") {
    return sendSuccess(res, 200, "Subscriptions fetched successfully", [], {
      page,
      limit,
      total: 0,
      pages: 1,
    });
  }

  const [subscriptions, total] = await Promise.all([
    Subscription.find(filter)
      .populate("mealPlanId", "title mealType")
      .populate("vendorId", "businessName")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Subscription.countDocuments(filter),
  ]);

  return sendSuccess(
    res,
    200,
    "Subscriptions fetched successfully",
    subscriptions,
    getPaginationMeta(page, limit, total)
  );
});

exports.getSubscriptionById = asyncHandler(async (req, res) => {
  const subscription = await findSubscriptionForAccess(req.params.id, req.user);
  return sendSuccess(res, 200, "Subscription fetched successfully", subscription);
});

exports.pauseSubscription = asyncHandler(async (req, res) => {
  const subscription = await findSubscriptionForAccess(req.params.id, req.user);
  if (!subscription.userId.equals(req.user._id) && req.user.role !== "admin") {
    throw new ApiError(403, "Only customers can pause their subscription");
  }

  subscription.status = "paused";
  await subscription.save();

  return sendSuccess(res, 200, "Subscription paused successfully", subscription);
});

exports.resumeSubscription = asyncHandler(async (req, res) => {
  const subscription = await findSubscriptionForAccess(req.params.id, req.user);
  if (!subscription.userId.equals(req.user._id) && req.user.role !== "admin") {
    throw new ApiError(403, "Only customers can resume their subscription");
  }

  subscription.status = "active";
  await subscription.save();

  return sendSuccess(res, 200, "Subscription resumed successfully", subscription);
});

exports.cancelSubscription = asyncHandler(async (req, res) => {
  const subscription = await findSubscriptionForAccess(req.params.id, req.user);
  if (!subscription.userId.equals(req.user._id) && req.user.role !== "admin") {
    throw new ApiError(403, "Only customers can cancel their subscription");
  }

  subscription.status = "cancelled";
  await subscription.save();
  await Order.updateMany(
    { subscriptionId: subscription._id, status: { $in: ["pending", "prepared"] } },
    { status: "cancelled" }
  );

  return sendSuccess(res, 200, "Subscription cancelled successfully", subscription);
});

exports.addPauseDate = asyncHandler(async (req, res) => {
  const subscription = await findSubscriptionForAccess(req.params.id, req.user);
  if (!subscription.userId.equals(req.user._id) && req.user.role !== "admin") {
    throw new ApiError(403, "Only customers can update pause dates");
  }

  const date = toDateOnly(req.body.date);
  if (!date) throw new ApiError(400, "Valid date is required");

  if (date < toDateOnly(subscription.startDate) || date >= toDateOnly(subscription.endDate)) {
    throw new ApiError(400, "Pause date must be inside subscription dates");
  }

  const exists = subscription.pausedDates.some((item) => isSameDay(item.date, date));
  if (!exists) subscription.pausedDates.push({ date });

  await subscription.save();
  await Order.updateOne(
    { subscriptionId: subscription._id, deliveryDate: date, status: "pending" },
    { status: "cancelled" }
  );

  return sendSuccess(res, 200, "Pause date added successfully", subscription);
});

exports.removePauseDate = asyncHandler(async (req, res) => {
  const subscription = await findSubscriptionForAccess(req.params.id, req.user);
  if (!subscription.userId.equals(req.user._id) && req.user.role !== "admin") {
    throw new ApiError(403, "Only customers can update pause dates");
  }

  const date = toDateOnly(req.params.date);
  if (!date) throw new ApiError(400, "Valid date is required");

  subscription.pausedDates = subscription.pausedDates.filter(
    (item) => !isSameDay(item.date, date)
  );

  await subscription.save();
  return sendSuccess(res, 200, "Pause date removed successfully", subscription);
});

exports.findSubscriptionForAccess = findSubscriptionForAccess;
