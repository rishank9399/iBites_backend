const MealPlan = require("../models/MealPlan");
const Order = require("../models/Order");
const Review = require("../models/Review");
const Vendor = require("../models/Vendor");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");
const { sendSuccess } = require("../utils/response");
const { buildPagination, getPaginationMeta } = require("../utils/query");

const recalculateRatings = async (vendorId, mealPlanId) => {
  const vendorStats = await Review.aggregate([
    { $match: { vendorId, isVisible: true } },
    {
      $group: {
        _id: "$vendorId",
        avgRating: { $avg: "$rating" },
        totalReviews: { $sum: 1 },
      },
    },
  ]);

  await Vendor.findByIdAndUpdate(vendorId, {
    avgRating: vendorStats[0]?.avgRating || 0,
    totalReviews: vendorStats[0]?.totalReviews || 0,
  });

  if (!mealPlanId) return;

  const planStats = await Review.aggregate([
    { $match: { mealPlanId, isVisible: true } },
    {
      $group: {
        _id: "$mealPlanId",
        avgRating: { $avg: "$rating" },
        totalRatings: { $sum: 1 },
      },
    },
  ]);

  await MealPlan.findByIdAndUpdate(mealPlanId, {
    avgRating: planStats[0]?.avgRating || 0,
    totalRatings: planStats[0]?.totalRatings || 0,
  });
};

exports.createReview = asyncHandler(async (req, res) => {
  const { vendorId, mealPlanId, orderId, rating, comment, images } = req.body;
  if (!vendorId || !rating) throw new ApiError(400, "vendorId and rating are required");

  if (orderId) {
    const order = await Order.findById(orderId);
    if (!order) throw new ApiError(404, "Order not found");
    if (!order.userId.equals(req.user._id)) {
      throw new ApiError(403, "You can only review your own orders");
    }
    if (order.status !== "delivered") {
      throw new ApiError(400, "Only delivered orders can be reviewed");
    }
  }

  const review = await Review.create({
    userId: req.user._id,
    vendorId,
    mealPlanId,
    orderId,
    rating,
    comment,
    images,
  });

  await recalculateRatings(review.vendorId, review.mealPlanId);

  return sendSuccess(res, 201, "Review created successfully", review);
});

exports.getVendorReviews = asyncHandler(async (req, res) => {
  const { page, limit, skip } = buildPagination(req.query);
  const filter = { vendorId: req.params.vendorId };

  if (req.user?.role !== "admin") filter.isVisible = true;
  if (req.query.rating) filter.rating = Number(req.query.rating);

  const [reviews, total] = await Promise.all([
    Review.find(filter)
      .populate("userId", "name avatar")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Review.countDocuments(filter),
  ]);

  return sendSuccess(
    res,
    200,
    "Reviews fetched successfully",
    reviews,
    getPaginationMeta(page, limit, total)
  );
});

exports.getMyReviews = asyncHandler(async (req, res) => {
  const { page, limit, skip } = buildPagination(req.query);

  const [reviews, total] = await Promise.all([
    Review.find({ userId: req.user._id })
      .populate("vendorId", "businessName")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Review.countDocuments({ userId: req.user._id }),
  ]);

  return sendSuccess(
    res,
    200,
    "Reviews fetched successfully",
    reviews,
    getPaginationMeta(page, limit, total)
  );
});

exports.updateReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) throw new ApiError(404, "Review not found");
  if (!review.userId.equals(req.user._id) && req.user.role !== "admin") {
    throw new ApiError(403, "You can only update your own reviews");
  }

  ["rating", "comment", "images"].forEach((field) => {
    if (req.body[field] !== undefined) review[field] = req.body[field];
  });

  await review.save();
  await recalculateRatings(review.vendorId, review.mealPlanId);

  return sendSuccess(res, 200, "Review updated successfully", review);
});

exports.deleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) throw new ApiError(404, "Review not found");
  if (!review.userId.equals(req.user._id) && req.user.role !== "admin") {
    throw new ApiError(403, "You can only delete your own reviews");
  }

  const { vendorId, mealPlanId } = review;
  await review.deleteOne();
  await recalculateRatings(vendorId, mealPlanId);

  return sendSuccess(res, 200, "Review deleted successfully");
});

exports.hideReview = asyncHandler(async (req, res) => {
  const review = await Review.findByIdAndUpdate(
    req.params.id,
    { isVisible: req.body.isVisible === undefined ? false : req.body.isVisible },
    { new: true, runValidators: true }
  );

  if (!review) throw new ApiError(404, "Review not found");

  await recalculateRatings(review.vendorId, review.mealPlanId);

  return sendSuccess(res, 200, "Review visibility updated successfully", review);
});
