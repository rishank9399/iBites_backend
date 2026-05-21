const mongoose = require("mongoose");

const addressSnapshotSchema = new mongoose.Schema({
    street: String,
    city: String,
    pincode: String,
    location: {
        type: {
            type: String,
            enum: ["Point"],
            default: "Point"
        },
        coordinates: [Number]
    }
}, { _id: false });

const orderSchema = new mongoose.Schema({
    subscriptionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Subscription",
        required: true,
        index: true
    },

    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },

    vendorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Vendor",
        required: true,
        index: true
    },

    deliveryDate: {
        type: Date,
        required: true,
        index: true
    },

    // 🔥 SNAPSHOT (independent from subscription)
    deliveryAddress: addressSnapshotSchema,

    status: {
        type: String,
        enum: [
            "pending",
            "prepared",
            "out_for_delivery",
            "delivered",
            "missed",
            "cancelled"
        ],
        default: "pending",
        index: true
    },

    statusTimestamps: {
        preparedAt: Date,
        outForDeliveryAt: Date,
        deliveredAt: Date
    },

    deliveryAgentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User", // or DeliveryAgent model later
        default: null,
        index: true
    },

    failureReason: {
        type: String,
        enum: [
            "user_not_available",
            "address_issue",
            "vendor_issue",
            "delivery_issue"
        ]
    }

}, {
    timestamps: true
});


// 🔥 INDEX STRATEGY (this is where real systems win)

// today's orders for vendor
orderSchema.index({ vendorId: 1, deliveryDate: 1 });

// user history
orderSchema.index({ userId: 1, deliveryDate: -1 });

// delivery tracking
orderSchema.index({ status: 1, deliveryDate: 1 });

// agent workload
orderSchema.index({ deliveryAgentId: 1, status: 1 });

// geo optimization (future routing)
orderSchema.index({ "deliveryAddress.location": "2dsphere" });

module.exports = mongoose.model("Order", orderSchema);