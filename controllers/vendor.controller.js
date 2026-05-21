const Vendor = require("../models/Vendor");
const User = require("../models/User");
const MealPlan = require("../models/MealPlan");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");
const { sendSuccess } = require("../utils/response");
const { buildPagination, getPaginationMeta } = require("../utils/query");
const { createNotification } = require("../services/notification.service");

const getMyVendorOrThrow = async (userId) => {
  const vendor = await Vendor.findOne({ userId });
  if (!vendor) throw new ApiError(404, "Vendor profile not found");
  return vendor;
};

exports.createVendor = asyncHandler(async (req, res) => {
  const existing = await Vendor.findOne({ userId: req.user._id });
  if (existing) throw new ApiError(409, "Vendor profile already exists");

  const vendor = await Vendor.create({
    userId: req.user._id,
    businessName: req.body.businessName,
    description: req.body.description,
    foodType: req.body.foodType,
    kitchenImages: req.body.kitchenImages,
    address: req.body.address,
    serviceRadiusKm: req.body.serviceRadiusKm,
    dailyCapacity: req.body.dailyCapacity,
    kycDocs: req.body.kycDocs,
  });

  await User.findByIdAndUpdate(req.user._id, {
    role: "vendor",
    verificationStatus: "in_process",
  });

  return sendSuccess(res, 201, "Vendor profile created successfully", vendor);
});

exports.getMyVendor = asyncHandler(async (req, res) => {
  const vendor = await getMyVendorOrThrow(req.user._id);
  return sendSuccess(res, 200, "Vendor profile fetched successfully", vendor);
});

exports.listPublicVendors = asyncHandler(async (req, res) => {
  const { page, limit, skip } = buildPagination(req.query);
  const filter = { isApproved: true };

  if (req.query.foodType) filter.foodType = req.query.foodType;
  if (req.query.city) filter["address.city"] = new RegExp(req.query.city, "i");
  if (req.query.search) {
    filter.$or = [
      { businessName: new RegExp(req.query.search, "i") },
      { description: new RegExp(req.query.search, "i") },
    ];
  }

  const sort = {};
  if (req.query.sortBy === "rating") sort.avgRating = -1;
  else sort.createdAt = -1;

  const [vendors, total] = await Promise.all([
    Vendor.find(filter)
      .select("-kycDocs")
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Vendor.countDocuments(filter),
  ]);

  return sendSuccess(
    res,
    200,
    "Vendors fetched successfully",
    vendors,
    getPaginationMeta(page, limit, total)
  );
});

exports.getPublicVendorById = asyncHandler(async (req, res) => {
  const vendor = await Vendor.findOne({
    _id: req.params.id,
    isApproved: true,
  }).select("-kycDocs");

  if (!vendor) throw new ApiError(404, "Vendor not found");

  return sendSuccess(res, 200, "Vendor fetched successfully", vendor);
});

exports.updateMyVendor = asyncHandler(async (req, res) => {
  const allowedFields = [
    "businessName",
    "description",
    "foodType",
    "kitchenImages",
    "address",
    "serviceRadiusKm",
    "dailyCapacity",
  ];
  const update = {};

  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) update[field] = req.body[field];
  });

  const vendor = await Vendor.findOneAndUpdate({ userId: req.user._id }, update, {
    new: true,
    runValidators: true,
  });

  if (!vendor) throw new ApiError(404, "Vendor profile not found");

  return sendSuccess(res, 200, "Vendor profile updated successfully", vendor);
});

exports.submitKyc = asyncHandler(async (req, res) => {
  const vendor = await getMyVendorOrThrow(req.user._id);
  const docs = Array.isArray(req.body.docs) ? req.body.docs : [req.body];

  docs.forEach((doc) => {
    vendor.kycDocs.push({
      docType: doc.docType,
      url: doc.url,
      status: "pending",
    });
  });

  await vendor.save();
  await User.findByIdAndUpdate(req.user._id, { verificationStatus: "in_process" });

  return sendSuccess(res, 201, "KYC submitted successfully", vendor.kycDocs);
});

exports.getKyc = asyncHandler(async (req, res) => {
  const vendor = await getMyVendorOrThrow(req.user._id);
  return sendSuccess(res, 200, "KYC fetched successfully", vendor.kycDocs);
});

exports.listVendorsForAdmin = asyncHandler(async (req, res) => {
  const { page, limit, skip } = buildPagination(req.query);
  const filter = {};

  if (req.query.isApproved !== undefined) {
    filter.isApproved = req.query.isApproved === "true";
  }
  if (req.query.foodType) filter.foodType = req.query.foodType;
  if (req.query.city) filter["address.city"] = new RegExp(req.query.city, "i");

  const [vendors, total] = await Promise.all([
    Vendor.find(filter)
      .populate("userId", "name email phone verificationStatus isBlocked")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Vendor.countDocuments(filter),
  ]);

  return sendSuccess(
    res,
    200,
    "Vendors fetched successfully",
    vendors,
    getPaginationMeta(page, limit, total)
  );
});

exports.approveVendor = asyncHandler(async (req, res) => {
  const vendor = await Vendor.findById(req.params.id);
  if (!vendor) throw new ApiError(404, "Vendor not found");

  vendor.isApproved = true;
  vendor.kycDocs.forEach((doc) => {
    doc.status = "approved";
  });
  await vendor.save();

  await User.findByIdAndUpdate(vendor.userId, {
    role: "vendor",
    verificationStatus: "verified",
  });

  await createNotification({
    userId: vendor.userId,
    title: "Vendor approved",
    body: "Your iBites vendor profile is now approved.",
    type: "system",
    referenceId: vendor._id,
  });

  return sendSuccess(res, 200, "Vendor approved successfully", vendor);
});

exports.rejectVendor = asyncHandler(async (req, res) => {
  const vendor = await Vendor.findById(req.params.id);
  if (!vendor) throw new ApiError(404, "Vendor not found");

  vendor.isApproved = false;
  vendor.kycDocs.forEach((doc) => {
    doc.status = "rejected";
  });
  await vendor.save();

  await User.findByIdAndUpdate(vendor.userId, {
    verificationStatus: "not_verified",
  });

  await MealPlan.updateMany({ vendorId: vendor._id }, { isActive: false });

  await createNotification({
    userId: vendor.userId,
    title: "Vendor verification rejected",
    body: req.body.reason || "Your vendor verification was rejected.",
    type: "system",
    referenceId: vendor._id,
  });

  return sendSuccess(res, 200, "Vendor rejected successfully", vendor);
});

exports.getMyVendorOrThrow = getMyVendorOrThrow;
