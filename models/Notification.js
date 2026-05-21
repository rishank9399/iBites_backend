const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },

    title: {
        type: String,
        required: true,
        trim: true
    },

    body: {
        type: String,
        required: true,
        trim: true
    },

    type: {
        type: String,
        enum: [
            "order_update",
            "payment_update",
            "subscription_update",
            "promotion",
            "system"
        ],
        required: true,
        index: true
    },

    referenceId: {
        type: mongoose.Schema.Types.ObjectId,
        // dynamic reference (order/payment/subscription)
        index: true
    },

    channel: {
        type: String,
        enum: ["in_app","push","email"],
        default: "in_app",
        index: true
    },

    isRead: {
        type: Boolean,
        default: false,
        index: true
    },

    status: {
        type: String,
        enum: ["pending","sent","failed"],
        default: "pending",
        index: true
    },

    metadata: {
        type: Object // flexible payload (deep links, extra info)
    }

}, {
    timestamps: true
});


// 🔥 INDEXES (high volume optimization)

// fetch latest notifications for user
notificationSchema.index({ userId: 1, createdAt: -1 });

// unread count (very frequent query)
notificationSchema.index({ userId: 1, isRead: 1 });

// filter by type
notificationSchema.index({ userId: 1, type: 1 });

// cleanup old notifications (TTL index - optional)
notificationSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 60 * 60 * 24 * 30 } // 30 days
);

module.exports = mongoose.model("Notification", notificationSchema);