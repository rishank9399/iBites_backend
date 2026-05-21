const express = require("express");
const {
  createVendor,
  getKyc,
  getMyVendor,
  getPublicVendorById,
  listPublicVendors,
  submitKyc,
  updateMyVendor,
} = require("../controllers/vendor.controller");
const { getVendorOrders: listVendorOrders } = require("../controllers/order.controller");
const { isAuthenticated, authorizeRoles } = require("../middlewares/auth.middleware");

const router = express.Router();

router.get("/", listPublicVendors);
router.get("/:id", (req, res, next) => {
  if (req.params.id === "me" || req.params.id === "kyc" || req.params.id === "orders") {
    return next();
  }
  return getPublicVendorById(req, res, next);
});

router.use(isAuthenticated);

router.post("/", createVendor);
router.get("/me", authorizeRoles("vendor", "admin"), getMyVendor);
router.put("/me", authorizeRoles("vendor", "admin"), updateMyVendor);
router.post("/kyc", authorizeRoles("vendor", "admin"), submitKyc);
router.get("/kyc", authorizeRoles("vendor", "admin"), getKyc);
router.get("/orders", authorizeRoles("vendor", "admin"), listVendorOrders);

module.exports = router;
