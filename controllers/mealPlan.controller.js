const MealPlan = require("../models/MealPlan");
const Vendor = require("../models/Vendor");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");
const { sendSuccess } = require("../utils/response");
const { buildPagination, getPaginationMeta } = require("../utils/query");

const getVendorForUser = async (userId) => {
  const vendor = await Vendor.findOne({ userId });
  if (!vendor) throw new ApiError(404, "Vendor profile not found");
  return vendor;
};

const ensurePlanOwner = async (planId, user) => {
  const plan = await MealPlan.findById(planId);
  if (!plan) throw new ApiError(404, "Meal plan not found");

  if (user.role === "admin") return plan;

  const vendor = await getVendorForUser(user._id);
  if (!plan.vendorId.equals(vendor._id)) {
    throw new ApiError(403, "You can only manage your own meal plans");
  }

  return plan;
};

exports.createMealPlan = asyncHandler(async (req, res) => {
  const vendor = await getVendorForUser(req.user._id);
  if (!vendor.isApproved) {
    throw new ApiError(403, "Vendor approval is required before creating plans");
  }

  const plan = await MealPlan.create({
    vendorId: vendor._id,
    title: req.body.title,
    description: req.body.description,
    mealType: req.body.mealType,
    pricing: req.body.pricing,
    menu: req.body.menu,
    availableDays: req.body.availableDays,
    deliveryTime: req.body.deliveryTime,
    isActive: req.body.isActive,
  });

  return sendSuccess(res, 201, "Meal plan created successfully", plan);
});

exports.listMealPlans = asyncHandler(async (req, res) => {
  const { page, limit, skip } = buildPagination(req.query);
  const filter = {};

  if (req.query.includeInactive !== "true") filter.isActive = true;
  if (req.query.mealType) filter.mealType = req.query.mealType;
  if (req.query.vendorId) filter.vendorId = req.query.vendorId;
  if (req.query.search) filter.title = new RegExp(req.query.search, "i");

  if (req.query.city || req.query.foodType || req.query.approvedOnly !== "false") {
    const vendorFilter = {};
    if (req.query.city) vendorFilter["address.city"] = new RegExp(req.query.city, "i");
    if (req.query.foodType) vendorFilter.foodType = req.query.foodType;
    if (req.query.approvedOnly !== "false") vendorFilter.isApproved = true;

    const vendors = await Vendor.find(vendorFilter).select("_id");
    filter.vendorId = { $in: vendors.map((vendor) => vendor._id) };
  }

  const sort = {};
  if (req.query.sortBy === "price") sort["pricing.monthlyPrice"] = 1;
  else if (req.query.sortBy === "rating") sort.avgRating = -1;
  else sort.createdAt = -1;

  const [plans, total] = await Promise.all([
    MealPlan.find(filter)
      .populate("vendorId", "businessName foodType avgRating address isApproved")
      .sort(sort)
      .skip(skip)
      .limit(limit),
    MealPlan.countDocuments(filter),
  ]);

  return sendSuccess(
    res,
    200,
    "Meal plans fetched successfully",
    plans,
    getPaginationMeta(page, limit, total)
  );
});

exports.listVendorMealPlans = asyncHandler(async (req, res) => {
  const { page, limit, skip } = buildPagination(req.query);
  const filter = { vendorId: req.params.vendorId };

  if (req.query.includeInactive !== "true") filter.isActive = true;

  const [plans, total] = await Promise.all([
    MealPlan.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    MealPlan.countDocuments(filter),
  ]);

  return sendSuccess(
    res,
    200,
    "Vendor meal plans fetched successfully",
    plans,
    getPaginationMeta(page, limit, total)
  );
});

exports.updateMealPlan = asyncHandler(async (req, res) => {
  const plan = await ensurePlanOwner(req.params.id, req.user);
  const allowedFields = [
    "title",
    "description",
    "mealType",
    "pricing",
    "menu",
    "availableDays",
    "deliveryTime",
    "isActive",
  ];

  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) plan[field] = req.body[field];
  });

  await plan.save();
  return sendSuccess(res, 200, "Meal plan updated successfully", plan);
});

exports.deleteMealPlan = asyncHandler(async (req, res) => {
  const plan = await ensurePlanOwner(req.params.id, req.user);
  await plan.deleteOne();

  return sendSuccess(res, 200, "Meal plan deleted successfully");
});

exports.toggleMealPlan = asyncHandler(async (req, res) => {
  const plan = await ensurePlanOwner(req.params.id, req.user);
  plan.isActive = req.body.isActive !== undefined ? req.body.isActive : !plan.isActive;
  await plan.save();

  return sendSuccess(res, 200, "Meal plan status updated successfully", plan);
});
