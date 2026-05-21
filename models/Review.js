const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema({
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

    mealPlanId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "MealPlan",
        index: true
    },

    orderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Order",
        index: true
    },

    rating: {
        type: Number,
        required: true,
        min: 1,
        max: 5,
        index: true
    },

    comment: {
        type: String,
        maxlength: 500,
        trim: true
    },

    images: [{
        type: String
    }],

    isVisible: {
        type: Boolean,
        default: true,
        index: true
    }

}, {
    timestamps: true
});


// 🔥 UNIQUE CONSTRAINT (prevents spam)
reviewSchema.index({ userId: 1, vendorId: 1 }, { unique: true });


// 🔥 QUERY OPTIMIZATION

// fetch vendor reviews sorted by latest
reviewSchema.index({ vendorId: 1, createdAt: -1 });

// filter visible reviews
reviewSchema.index({ vendorId: 1, isVisible: 1 });

// rating-based queries
reviewSchema.index({ vendorId: 1, rating: -1 });

module.exports = mongoose.model("Review", reviewSchema);