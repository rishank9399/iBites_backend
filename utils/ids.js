const mongoose = require("mongoose");
const ApiError = require("./ApiError");

const ensureObjectId = (id, label = "id") => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, `Invalid ${label}`);
  }
};

module.exports = { ensureObjectId };
