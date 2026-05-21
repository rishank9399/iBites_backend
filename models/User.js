const mongoose = require("mongoose");

const addressSchema = new mongoose.Schema({
    label: {
        type: String,
        enum: ["home", "work", "other"],
        default: "home"
    },
    street: {
        type: String,
        required: true,
        trim: true
    },
    city: {
        type: String,
        required: true,
        trim: true,
        index: true
    },
    pincode: {
        type: String,
        required: true,
        match: [/^[0-9]{6}$/, "Invalid pincode"]
    },
    landmark: {
        type: String,
        trim: true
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
    },
    isDefault: {
        type: Boolean,
        default: false
    }
}, { _id: true });

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        minlength: 2
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
        index: true,
        match: [/^\S+@\S+\.\S+$/, "Invalid email"]
    },
    password: {
        type: String,
        required: true,
        minlength: 6,
        select: false
    },
    refreshToken: {
        type: String,
        default: null,
        select: false
    },
    phone: {
        type: String,
        unique: true,
        sparse: true,
        match: [/^[0-9]{10}$/, "Invalid phone number"]
    },
    role: {
        type: String,
        enum: ["customer", "vendor", "admin"],
        default: "customer",
        index: true
    },
    avatar: {
        type: String,
        default: null
    },
    addresses: [addressSchema],
    verificationStatus: {
        type: String,
        enum: ["verified", "in_process", "not_verified"],
        default: "not_verified",
        index: true
    },
    isBlocked: {
        type: Boolean,
        default: false,
        index: true
    },
    otpHash: {
        type: String,
        default: null,
        select: false
    },
    otpExpiresAt: {
        type: Date,
        default: null,
        select: false
    }
}, {
    timestamps: true
});


userSchema.index({ "addresses.location": "2dsphere" });

userSchema.index({ role: 1, verificationStatus: 1 });

module.exports = mongoose.model("User", userSchema);
