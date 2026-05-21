const mongoose = require("mongoose");

const refundSchema = new mongoose.Schema({
    amount: {
        type: Number,
        required: true,
        min: 0
    },
    reason: {
        type: String
    },
    refundedAt: {
        type: Date,
        default: Date.now
    }
}, { _id: false });

const paymentSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },

    subscriptionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Subscription",
        required: true
    },

    amount: {
        type: Number,
        required: true,
        min: 0
    },

    currency: {
        type: String,
        default: "INR"
    },

    paymentMethod: {
        type: String,
        enum: ["upi","card","netbanking","wallet"],
        required: true,
        index: true
    },

    transactionId: {
        type: String,
        required: true,
        unique: true
    },

    gateway: {
        type: String,
        enum: ["razorpay","stripe","cashfree"],
        required: true
    },

    status: {
        type: String,
        enum: ["pending","success","failed","refunded"],
        default: "pending"
    },

    gatewayResponse: {
        type: Object // store raw response for debugging
    },

    refund: refundSchema

}, {
    timestamps: true
});


// 🔥 INDEXES (critical for finance systems)

// user payment history
paymentSchema.index({ userId: 1, createdAt: -1 });

// subscription payments
paymentSchema.index({ subscriptionId: 1 });

// status filtering
paymentSchema.index({ status: 1 });

module.exports = mongoose.model("Payment", paymentSchema);