const express = require("express");
const {
  addAddress,
  deleteAddress,
  deleteMe,
  getAddresses,
  getMe,
  setDefaultAddress,
  updateAddress,
  updateMe,
} = require("../controllers/user.controller");
const { isAuthenticated } = require("../middlewares/auth.middleware");

const router = express.Router();

router.use(isAuthenticated);

router.get("/me", getMe);
router.put("/me", updateMe);
router.delete("/me", deleteMe);

router.post("/addresses", addAddress);
router.get("/addresses", getAddresses);
router.put("/addresses/:id", updateAddress);
router.delete("/addresses/:id", deleteAddress);
router.patch("/addresses/:id/set-default", setDefaultAddress);

module.exports = router;
