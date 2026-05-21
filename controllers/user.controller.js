const bcrypt = require("bcryptjs");

const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");
const { sendSuccess } = require("../utils/response");

const publicUserFields = "-password -refreshToken -otpHash -otpExpiresAt";

exports.getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select(publicUserFields);
  if (!user) throw new ApiError(404, "User not found");

  return sendSuccess(res, 200, "User fetched successfully", user);
});

exports.updateMe = asyncHandler(async (req, res) => {
  const allowedFields = ["name", "phone", "avatar"];
  const update = {};

  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) update[field] = req.body[field];
  });

  if (req.body.password) {
    update.password = await bcrypt.hash(req.body.password, 12);
  }

  const user = await User.findByIdAndUpdate(req.user._id, update, {
    new: true,
    runValidators: true,
  }).select(publicUserFields);

  return sendSuccess(res, 200, "User updated successfully", user);
});

exports.deleteMe = asyncHandler(async (req, res) => {
  await User.findByIdAndUpdate(req.user._id, {
    isBlocked: true,
    refreshToken: null,
  });

  return sendSuccess(res, 200, "Account deactivated successfully");
});

exports.addAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) throw new ApiError(404, "User not found");

  if (req.body.isDefault || user.addresses.length === 0) {
    user.addresses.forEach((address) => {
      address.isDefault = false;
    });
  }

  user.addresses.push({
    label: req.body.label,
    street: req.body.street,
    city: req.body.city,
    pincode: req.body.pincode,
    landmark: req.body.landmark,
    location: req.body.location,
    isDefault: req.body.isDefault || user.addresses.length === 0,
  });

  await user.save();

  return sendSuccess(
    res,
    201,
    "Address added successfully",
    user.addresses[user.addresses.length - 1]
  );
});

exports.getAddresses = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select("addresses");
  if (!user) throw new ApiError(404, "User not found");

  return sendSuccess(res, 200, "Addresses fetched successfully", user.addresses);
});

exports.updateAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) throw new ApiError(404, "User not found");

  const address = user.addresses.id(req.params.id);
  if (!address) throw new ApiError(404, "Address not found");

  ["label", "street", "city", "pincode", "landmark", "location"].forEach(
    (field) => {
      if (req.body[field] !== undefined) address[field] = req.body[field];
    }
  );

  if (req.body.isDefault) {
    user.addresses.forEach((item) => {
      item.isDefault = item._id.equals(address._id);
    });
  }

  await user.save();
  return sendSuccess(res, 200, "Address updated successfully", address);
});

exports.deleteAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) throw new ApiError(404, "User not found");

  const address = user.addresses.id(req.params.id);
  if (!address) throw new ApiError(404, "Address not found");

  const wasDefault = address.isDefault;
  address.deleteOne();

  if (wasDefault && user.addresses.length > 0) {
    user.addresses[0].isDefault = true;
  }

  await user.save();
  return sendSuccess(res, 200, "Address deleted successfully");
});

exports.setDefaultAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) throw new ApiError(404, "User not found");

  const address = user.addresses.id(req.params.id);
  if (!address) throw new ApiError(404, "Address not found");

  user.addresses.forEach((item) => {
    item.isDefault = item._id.equals(address._id);
  });

  await user.save();
  return sendSuccess(res, 200, "Default address updated successfully", address);
});
