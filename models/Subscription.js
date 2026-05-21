const mongoose = require("mongoose");

const pausedSchema = new mongoose.Schema({
    date: {
        type: Date,
        required: true
    }
}, { _id: false });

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

const mealPlanSnapshotSchema = new mongoose.Schema({
    title: String,
    mealType: String,
    pricing: Object, // snapshot of pricing
    vendorId: mongoose.Schema.Types.ObjectId
}, { _id: false });

const subscriptionSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    vendorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Vendor",
        required: true
    },

    mealPlanId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "MealPlan",
        required: true,
        index: true
    },

    // 🔥 SNAPSHOT (CRITICAL)
    mealPlanSnapshot: mealPlanSnapshotSchema,

    type: {
        type: String,
        enum: ["trial","weekly","monthly"],
        required: true,
        index: true
    },

    startDate: {
        type: Date,
        required: true,
        index: true
    },

    endDate: {
        type: Date,
        required: true
    },

    deliveryAddress: addressSnapshotSchema, // 🔥 snapshot, not ref

    status: {
        type: String,
        enum: ["active","paused","cancelled","completed"],
        default: "active",
        index: true
    },

    pausedDates: [pausedSchema],

    amountPaid: {
        type: Number,
        required: true,
        min: 0
    },

    paymentStatus: {
        type: String,
        enum: ["pending","paid","failed","refunded"],
        default: "pending"
    }

}, {
    timestamps: true
});


// 🔥 INDEXES (real-world usage)

// get all active subscriptions of user
subscriptionSchema.index({ userId: 1, status: 1 });

// vendor workload
subscriptionSchema.index({ vendorId: 1, status: 1 });

// active deliveries by date
subscriptionSchema.index({ startDate: 1, endDate: 1 });

// filtering by payment
subscriptionSchema.index({ paymentStatus: 1 });

// geo queries (delivery optimization later)
subscriptionSchema.index({ "deliveryAddress.location": "2dsphere" });

module.exports = mongoose.model("Subscription", subscriptionSchema);