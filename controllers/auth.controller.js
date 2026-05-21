const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");

const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");
const { sendSuccess } = require("../utils/response");
const { getRefreshCookieOptions } = require("../utils/cookies");
const {
  generateAccessToken,
  generateRefreshToken,
} = require("../helpers/jwt.helper");

const allowedRoles = ["customer", "vendor", "admin"];

const sanitizeUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  avatar: user.avatar,
  verificationStatus: user.verificationStatus,
  isBlocked: user.isBlocked,
});

const issueTokens = async (res, user) => {
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  user.refreshToken = await bcrypt.hash(refreshToken, 12);
  await user.save({ validateBeforeSave: false });

  res.cookie("refreshToken", refreshToken, getRefreshCookieOptions());

  return accessToken;
};

exports.registerUser = asyncHandler(async (req, res) => {
  const { name, username, email, password, phone } = req.body;
  let { role = "customer" } = req.body;

  if (!name && !username) throw new ApiError(400, "Name is required");
  if (!email || !password) {
    throw new ApiError(400, "Email and password are required");
  }

  role = allowedRoles.includes(role) ? role : "customer";
  const adminRegistrationKey = process.env.ADMIN_REGISTRATION_KEY;
  if (
    role === "admin" &&
    (!adminRegistrationKey ||
      req.headers["x-admin-registration-key"] !== adminRegistrationKey)
  ) {
    throw new ApiError(403, "Admin registration is not allowed");
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) throw new ApiError(409, "User already exists");

  const user = await User.create({
    name: (name || username).trim(),
    email: normalizedEmail,
    phone,
    password: await bcrypt.hash(password, 12),
    role,
  });

  const accessToken = await issueTokens(res, user);

  return sendSuccess(res, 201, "User created successfully", {
    user: sanitizeUser(user),
    accessToken,
  });
});

exports.loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new ApiError(400, "Email and password are required");
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select(
    "+password +refreshToken"
  );

  if (!user) throw new ApiError(401, "Invalid email or password");
  if (user.isBlocked) throw new ApiError(403, "Account is blocked");

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) throw new ApiError(401, "Invalid email or password");

  const accessToken = await issueTokens(res, user);

  return sendSuccess(res, 200, "Login successful", {
    user: sanitizeUser(user),
    accessToken,
  });
});

exports.logoutUser = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken;

  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.REFRESH_TOKEN_SECRET);
      await User.findByIdAndUpdate(decoded._id, { $unset: { refreshToken: "" } });
    } catch {
      // Cookie will still be cleared below.
    }
  }

  res.clearCookie("refreshToken", getRefreshCookieOptions());
  return sendSuccess(res, 200, "Logout successful");
});

exports.refreshToken = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken;
  if (!token) throw new ApiError(401, "Refresh token required");

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.REFRESH_TOKEN_SECRET);
  } catch {
    res.clearCookie("refreshToken", getRefreshCookieOptions());
    throw new ApiError(403, "Invalid refresh token");
  }

  const user = await User.findById(decoded._id).select("+refreshToken");
  if (!user || !user.refreshToken) throw new ApiError(403, "Invalid refresh token");
  if (user.isBlocked) throw new ApiError(403, "Account is blocked");

  const isMatch = await bcrypt.compare(token, user.refreshToken);
  if (!isMatch) {
    user.refreshToken = null;
    await user.save({ validateBeforeSave: false });
    res.clearCookie("refreshToken", getRefreshCookieOptions());
    throw new ApiError(403, "Refresh token reuse detected");
  }

  const accessToken = await issueTokens(res, user);
  return sendSuccess(res, 200, "Token refreshed", { accessToken });
});

exports.sendOtp = asyncHandler(async (req, res) => {
  const email = req.body.email || req.user?.email;
  if (!email) throw new ApiError(400, "Email is required");

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select(
    "+otpHash +otpExpiresAt"
  );
  if (!user) throw new ApiError(404, "User not found");

  const otp = crypto.randomInt(100000, 999999).toString();
  user.otpHash = await bcrypt.hash(otp, 12);
  user.otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await user.save({ validateBeforeSave: false });

  const data =
    process.env.NODE_ENV === "production"
      ? undefined
      : { otp, expiresAt: user.otpExpiresAt };

  return sendSuccess(res, 200, "OTP generated successfully", data);
});

exports.verifyOtp = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;
  if (!email || !otp) throw new ApiError(400, "Email and OTP are required");

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select(
    "+otpHash +otpExpiresAt"
  );
  if (!user || !user.otpHash || !user.otpExpiresAt) {
    throw new ApiError(400, "OTP not requested");
  }

  if (user.otpExpiresAt.getTime() < Date.now()) {
    throw new ApiError(400, "OTP expired");
  }

  const isValid = await bcrypt.compare(String(otp), user.otpHash);
  if (!isValid) throw new ApiError(400, "Invalid OTP");

  user.otpHash = null;
  user.otpExpiresAt = null;
  user.verificationStatus = "verified";
  await user.save({ validateBeforeSave: false });

  return sendSuccess(res, 200, "OTP verified successfully");
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (!email) throw new ApiError(400, "Email is required");

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select(
    "+otpHash +otpExpiresAt"
  );

  // Keep the response generic so account existence is not exposed.
  if (!user) {
    return sendSuccess(res, 200, "If the account exists, a reset OTP was generated");
  }

  const otp = crypto.randomInt(100000, 999999).toString();
  user.otpHash = await bcrypt.hash(otp, 12);
  user.otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await user.save({ validateBeforeSave: false });

  const data =
    process.env.NODE_ENV === "production"
      ? undefined
      : { otp, expiresAt: user.otpExpiresAt };

  return sendSuccess(res, 200, "Password reset OTP generated successfully", data);
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const { email, otp, password } = req.body;
  if (!email || !otp || !password) {
    throw new ApiError(400, "Email, OTP and password are required");
  }
  if (password.length < 6) throw new ApiError(400, "Password must be at least 6 characters");

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select(
    "+password +otpHash +otpExpiresAt +refreshToken"
  );
  if (!user || !user.otpHash || !user.otpExpiresAt) {
    throw new ApiError(400, "Password reset OTP was not requested");
  }
  if (user.otpExpiresAt.getTime() < Date.now()) throw new ApiError(400, "OTP expired");

  const isValid = await bcrypt.compare(String(otp), user.otpHash);
  if (!isValid) throw new ApiError(400, "Invalid OTP");

  user.password = await bcrypt.hash(password, 12);
  user.refreshToken = null;
  user.otpHash = null;
  user.otpExpiresAt = null;
  await user.save({ validateBeforeSave: false });

  res.clearCookie("refreshToken", getRefreshCookieOptions());
  return sendSuccess(res, 200, "Password reset successfully");
});
