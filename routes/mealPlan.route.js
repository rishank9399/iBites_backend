const express = require("express");
const {
  createMealPlan,
  deleteMealPlan,
  listMealPlans,
  listVendorMealPlans,
  toggleMealPlan,
  updateMealPlan,
} = require("../controllers/mealPlan.controller");
const { isAuthenticated } = require("../middlewares/auth.middleware");

const router = express.Router();

router.get("/", listMealPlans);
router.get("/vendor/:vendorId", listVendorMealPlans);

router.post("/", isAuthenticated, createMealPlan);
router.put("/:id", isAuthenticated, updateMealPlan);
router.delete("/:id", isAuthenticated, deleteMealPlan);
router.patch("/:id/toggle-active", isAuthenticated, toggleMealPlan);

module.exports = router;
