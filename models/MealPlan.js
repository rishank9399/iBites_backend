const mongoose = require("mongoose");

const menuItemSchema = new mongoose.Schema({
    itemName: {
        type: String,
        required: true,
        trim: true
    },
    quantity: {
        type: Number,
        required: true,
        min: 1
    },
    unit: {
        type: String,
        enum: ["pieces", "bowl", "plate", "ml", "gm"],
        required: true
    }
}, { _id: false });

const dailyMenuSchema = new mongoose.Schema({
    day: {
        type: String,
        enum: ["monday","tuesday","wednesday","thursday","friday","saturday","sunday"],
        required: true
    },
    items: [menuItemSchema]
}, { _id: false });

const pricingSchema = new mongoose.Schema({
    trial: {
        weekdayPrice: { type: Number, min: 0 },
        weekendPrice: { type: Number, min: 0 }
    },
    weeklyPrice: {
        type: Number,
        min: 0
    },
    monthlyPrice: {
        type: Number,
        min: 0
    }
}, { _id: false });

const mealPlanSchema = new mongoose.Schema({
    vendorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Vendor",
        required: true,
        index: true
    },

    title: {
        type: String,
        required: true,
        trim: true,
        index: true
    },

    description: {
        type: String,
        maxlength: 500
    },

    mealType: {
        type: String,
        enum: ["breakfast","lunch","dinner"],
        required: true,
        index: true
    },

    pricing: pricingSchema,

    menu: [dailyMenuSchema], // 🔥 flexible & scalable

    availableDays: [{
        type: String,
        enum: ["monday","tuesday","wednesday","thursday","friday","saturday","sunday"]
    }],

    deliveryTime: {
        start: {
            type: Number, // minutes from midnight (e.g. 720 = 12:00)
            required: true
        },
        end: {
            type: Number,
            required: true
        }
    },

    isActive: {
        type: Boolean,
        default: true,
        index: true
    },

    avgRating: {
        type: Number,
        default: 0,
        min: 0,
        max: 5
    },

    totalRatings: {
        type: Number,
        default: 0
    }

}, {
    timestamps: true
});


// 🔥 INDEXES (this is where real systems win)

// fetch vendor plans quickly
mealPlanSchema.index({ vendorId: 1, isActive: 1 });

// filtering plans
mealPlanSchema.index({ mealType: 1, isActive: 1 });

// sorting by rating
mealPlanSchema.index({ avgRating: -1 });

// future-proof (pricing filters)
mealPlanSchema.index({ "pricing.monthlyPrice": 1 });

module.exports = mongoose.model("MealPlan", mealPlanSchema);