const mongoose = require("mongoose");
const Schema = mongoose.Schema;
const passportLocalMongoose = require("passport-local-mongoose").default;

const userSchema = new Schema(
  {
    firstName: {
      type: String,
      required: true,
      trim: true,
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
    },
    age: {
      type: Number,
      required: true,
      min: 1,
      max: 120,
    },
    gender: {
      type: String,
      required: true,
      enum: ["Male", "Female", "Other"],
    },
    email: {
      type: String,
      lowercase: true,
      unique: true,
      required: true,
      validate: {
        validator: function (value) {
          return /^[\w.-]+@[\w-]+(\.[\w-]+)+$/.test(value);
        },
        message: "Invalid email address format",
      },
    },
    emailOtp: {
      type: String,
    },
    emailOtpExpiry: {
      type: Date,
    },
    resetPasswordTokenHash: {
      type: String,
    },
    resetPasswordExpires: {
      type: Date,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true },
);
// Allows login with either "username" or "email" in the same input field
userSchema.plugin(passportLocalMongoose, {
  usernameQueryFields: ["email"],
  iterations: 12000,
});

userSchema.index({ resetPasswordTokenHash: 1, resetPasswordExpires: 1 });

module.exports = mongoose.model("User", userSchema);
