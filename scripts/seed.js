require("dotenv").config();

const bcrypt = require("bcryptjs");
const connectDB = require("../config/db");
const MealPlan = require("../models/MealPlan");
const User = require("../models/User");
const Vendor = require("../models/Vendor");

const images = [
  "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=900&q=80",
  "https://images.unsplash.com/photo-1606491956689-2ea866880c84?w=900&q=80",
  "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=900&q=80",
];

const password = "password123";

const seed = async () => {
  await connectDB();

  const hashedPassword = await bcrypt.hash(password, 12);

  const [customer, vendorUser, admin] = await Promise.all([
    User.findOneAndUpdate(
      { email: "customer@ibites.in" },
      {
        name: "Demo Customer",
        email: "customer@ibites.in",
        phone: "9000000001",
        password: hashedPassword,
        role: "customer",
        verificationStatus: "verified",
        addresses: [{
          label: "home",
          street: "402 Sunrise Apartments",
          city: "Bengaluru",
          pincode: "560034",
          location: { type: "Point", coordinates: [77.6245, 12.9352] },
          isDefault: true,
        }],
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ),
    User.findOneAndUpdate(
      { email: "vendor@ibites.in" },
      {
        name: "Demo Vendor",
        email: "vendor@ibites.in",
        phone: "9000000002",
        password: hashedPassword,
        role: "vendor",
        verificationStatus: "verified",
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ),
    User.findOneAndUpdate(
      { email: "admin@ibites.in" },
      {
        name: "Demo Admin",
        email: "admin@ibites.in",
        phone: "9000000003",
        password: hashedPassword,
        role: "admin",
        verificationStatus: "verified",
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ),
  ]);

  const extraVendorUsers = await Promise.all(
    [4, 5].map((suffix) =>
      User.findOneAndUpdate(
        { email: `vendor${suffix}@ibites.in` },
        {
          name: `Demo Vendor ${suffix}`,
          email: `vendor${suffix}@ibites.in`,
          phone: `900000000${suffix}`,
          password: hashedPassword,
          role: "vendor",
          verificationStatus: "verified",
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      )
    )
  );

  const vendorOwners = [vendorUser, ...extraVendorUsers];

  const vendors = await Promise.all(
    [
      ["Maa's Kitchen", "both", "Koramangala", "North Indian thalis and comforting daily meals."],
      ["Annapurna Tiffins", "veg", "Indiranagar", "Simple vegetarian tiffins with rotating menus."],
      ["South Spice Co.", "both", "HSR Layout", "Idli, dosa, rice meals and homely dinners."],
    ].map(([businessName, foodType, city, description], index) =>
      Vendor.findOneAndUpdate(
        { businessName },
        {
          userId: vendorOwners[index]._id,
          businessName,
          description,
          foodType,
          kitchenImages: [images[index]],
          address: {
            street: `${12 + index} Main Road`,
            city,
            pincode: `56003${index}`,
            location: { type: "Point", coordinates: [77.5946 + index / 100, 12.9716 + index / 100] },
          },
          serviceRadiusKm: 6,
          dailyCapacity: 80,
          avgRating: 4.4 + index / 10,
          totalReviews: 24 + index * 12,
          isApproved: true,
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      )
    )
  );

  await Promise.all(
    vendors.flatMap((vendor, index) => [
      MealPlan.findOneAndUpdate(
        { vendorId: vendor._id, title: `${vendor.businessName} Lunch Plan` },
        {
          vendorId: vendor._id,
          title: `${vendor.businessName} Lunch Plan`,
          description: "Roti, sabzi, dal, rice, salad and a small sweet.",
          mealType: "lunch",
          pricing: { trial: { weekdayPrice: 149 }, weeklyPrice: 899 + index * 100, monthlyPrice: 3299 + index * 200 },
          menu: [{ day: "monday", items: [{ itemName: "Thali", quantity: 1, unit: "plate" }] }],
          availableDays: ["monday", "tuesday", "wednesday", "thursday", "friday"],
          deliveryTime: { start: 720, end: 840 },
          isActive: true,
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      ),
      MealPlan.findOneAndUpdate(
        { vendorId: vendor._id, title: `${vendor.businessName} Dinner Plan` },
        {
          vendorId: vendor._id,
          title: `${vendor.businessName} Dinner Plan`,
          description: "Light dinner with rotis, seasonal sabzi, dal and rice.",
          mealType: "dinner",
          pricing: { trial: { weekdayPrice: 129 }, weeklyPrice: 799 + index * 100, monthlyPrice: 2999 + index * 200 },
          menu: [{ day: "monday", items: [{ itemName: "Dinner combo", quantity: 1, unit: "plate" }] }],
          availableDays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"],
          deliveryTime: { start: 1140, end: 1260 },
          isActive: true,
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      ),
    ])
  );

  console.log("Seed complete");
  console.log(`Demo logins: customer@ibites.in, vendor@ibites.in, admin@ibites.in / ${password}`);
  console.log(`Reference customer id: ${customer._id}`);
  process.exit(0);
};

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
