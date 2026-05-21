const mongoose = require("mongoose");

const kycSchema = new mongoose.Schema({
    docType: {
        type: String,
        enum: ["aadhar", "pan", "fssai", "other"],
        required: true
    },
    url: {
        type: String,
        required: true
    },
    status: {
        type: String,
        enum: ["pending", "approved", "rejected"],
        default: "pending"
    }
}, { _id: false });

const vendorSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        unique: true, // one vendor per user
        index: true
    },

    businessName: {
        type: String,
        required: true,
        trim: true,
        index: true
    },

    description: {
        type: String,
        maxlength: 500
    },

    foodType: {
        type: String,
        enum: ["veg", "nonveg", "both"],
        required: true,
        index: true
    },

    kitchenImages: [{
        type: String
    }],

    address: {
        street: { type: String, required: true },
        city: { type: String, required: true, index: true },
        pincode: {
            type: String,
            match: [/^[0-9]{6}$/, "Invalid pincode"]
        },
        location: {
            type: {
                type: String,
                enum: ["Point"],
                default: "Point"
            },
            coordinates: {
                type: [Number], // [lng, lat]
                required: true
            }
        }
    },

    serviceRadiusKm: {
        type: Number,
        default: 5,
        min: 1,
        max: 50
    },

    avgRating: {
        type: Number,
        default: 0,
        min: 0,
        max: 5
    },

    totalReviews: {
        type: Number,
        default: 0
    },

    dailyCapacity: {
        type: Number,
        required: true,
        min: 1
    },

    activeSubscriptions: {
        type: Number,
        default: 0
    },

    isApproved: {
        type: Boolean,
        default: false,
        index: true
    },

    kycDocs: [kycSchema]

}, {
    timestamps: true
});


vendorSchema.index({ "address.location": "2dsphere" });

vendorSchema.index({ isApproved: 1, foodType: 1 });
vendorSchema.index({ avgRating: -1 });
vendorSchema.index({ "address.city": 1, isApproved: 1 });

module.exports = mongoose.model("Vendor", vendorSchema);
