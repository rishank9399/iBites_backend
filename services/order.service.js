const Order = require("../models/Order");
const { addDays, toDateOnly } = require("../utils/dates");

const dayNames = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

const generateOrdersForSubscription = async (subscription, mealPlan) => {
  const start = toDateOnly(subscription.startDate);
  const end = toDateOnly(subscription.endDate);
  const availableDays = new Set(mealPlan.availableDays || []);
  const pausedDates = new Set(
    (subscription.pausedDates || []).map((entry) => toDateOnly(entry.date).getTime())
  );
  const orders = [];

  for (let date = start; date < end; date = addDays(date, 1)) {
    const dayName = dayNames[date.getDay()];
    const dateValue = toDateOnly(date);

    if (availableDays.size > 0 && !availableDays.has(dayName)) continue;
    if (pausedDates.has(dateValue.getTime())) continue;

    orders.push({
      subscriptionId: subscription._id,
      userId: subscription.userId,
      vendorId: subscription.vendorId,
      deliveryDate: dateValue,
      deliveryAddress: subscription.deliveryAddress,
    });
  }

  if (orders.length === 0) return [];

  await Order.deleteMany({ subscriptionId: subscription._id, status: "pending" });
  return Order.insertMany(orders, { ordered: false });
};

module.exports = { generateOrdersForSubscription };
