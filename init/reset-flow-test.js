const mongoose = require("mongoose");
const crypto = require("crypto");
require("dotenv").config();

const User = require("../models/user.js");

function authenticateWithPassword(usernameOrEmail, password) {
  return new Promise((resolve, reject) => {
    User.authenticate()(usernameOrEmail, password, (err, user) => {
      if (err) return reject(err);
      resolve(Boolean(user));
    });
  });
}

(async () => {
  const dbUrl = process.env.ATLASDB_URL;
  if (!dbUrl) {
    throw new Error("ATLASDB_URL is missing in environment");
  }

  await mongoose.connect(dbUrl);

  const unique = Date.now();
  const username = `reset_test_${unique}`;
  const email = `reset_test_${unique}@example.com`;
  const oldPassword = "OldPass123!";
  const newPassword = "NewPass123!";

  let testUser;

  try {
    testUser = await User.register(
      new User({
        username,
        firstName: "Reset",
        lastName: "Tester",
        age: 25,
        gender: "Other",
        email,
        isVerified: true,
      }),
      oldPassword,
    );

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

    testUser.resetPasswordTokenHash = tokenHash;
    testUser.resetPasswordExpires = new Date(Date.now() + 10 * 60 * 1000);
    await testUser.save({ validateBeforeSave: false });

    const response = await fetch(`http://127.0.0.1:8080/reset-password/${rawToken}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        password: newPassword,
        confirmPassword: newPassword,
      }).toString(),
      redirect: "manual",
    });

    const updatedUser = await User.findById(testUser._id);
    const canLoginWithNewPassword = await authenticateWithPassword(username, newPassword);
    const tokenCleared = !updatedUser.resetPasswordTokenHash && !updatedUser.resetPasswordExpires;

    console.log("HTTP_STATUS", response.status);
    console.log("PASSWORD_UPDATED", canLoginWithNewPassword ? "YES" : "NO");
    console.log("TOKEN_CLEARED", tokenCleared ? "YES" : "NO");

    if (response.status !== 302 || !canLoginWithNewPassword || !tokenCleared) {
      process.exitCode = 1;
    }
  } finally {
    if (testUser?._id) {
      await User.findByIdAndDelete(testUser._id);
    }
    await mongoose.disconnect();
  }
})().catch((err) => {
  console.error("TEST_FAILED", err);
  process.exit(1);
});
