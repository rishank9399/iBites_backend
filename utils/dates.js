const toDateOnly = (value) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  date.setHours(0, 0, 0, 0);
  return date;
};

const addDays = (date, days) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

const getSubscriptionEndDate = (startDate, type) => {
  if (type === "trial") return addDays(startDate, 1);
  if (type === "weekly") return addDays(startDate, 7);
  if (type === "monthly") return addDays(startDate, 30);
  return null;
};

const isSameDay = (a, b) => {
  const left = toDateOnly(a);
  const right = toDateOnly(b);
  return !!left && !!right && left.getTime() === right.getTime();
};

module.exports = {
  addDays,
  getSubscriptionEndDate,
  isSameDay,
  toDateOnly,
};
