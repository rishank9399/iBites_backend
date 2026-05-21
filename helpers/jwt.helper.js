const jwt = require("jsonwebtoken");

const requireSecret = (name) => {
  const secret = process.env[name];
  if (!secret) {
    throw new Error(`${name} is required`);
  }
  return secret;
};

const generateAccessToken = (user) => {
  return jwt.sign(
    { _id: user._id, role: user.role },
    requireSecret("ACCESS_TOKEN_SECRET"),
    { expiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN || "15m" }
  );
};

const generateRefreshToken = (user) => {
  return jwt.sign(
    { _id: user._id },
    requireSecret("REFRESH_TOKEN_SECRET"),
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || "7d" }
  );
};

module.exports = { generateAccessToken, generateRefreshToken };
