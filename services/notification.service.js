const Notification = require("../models/Notification");

const createNotification = async ({
  userId,
  title,
  body,
  type = "system",
  referenceId,
  metadata,
}) => {
  if (!userId || !title || !body) return null;

  return Notification.create({
    userId,
    title,
    body,
    type,
    referenceId,
    metadata,
    status: "sent",
  });
};

module.exports = { createNotification };
