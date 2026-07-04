const express = require("express");
const router=express.Router();
const asyncWrap=require("../utils/asyncWrap.js");
const passport=require("passport");
const {saveredirectUrl,isloggedin}=require("../middleware.js");
const userController=require("../controllers/user.js");

//for signUp - 3 step process
// step 1: username/name/age/gender/email -> sends OTP
router.route("/signup")
.get(userController.getSignup)
.post(asyncWrap(userController.postSignup));

// step 2: verify OTP sent to Gmail
router.post("/signup/verify-otp", asyncWrap(userController.verifySignupOtp));
router.post("/signup/resend-otp", asyncWrap(userController.resendSignupOtp));

// step 3: set password and finish registration
router.post("/signup/complete", asyncWrap(userController.completeSignup));

//for login
router.route("/login")
.get(userController.getLogin)
.post(saveredirectUrl,passport.authenticate('local', { failureRedirect: '/login', failureFlash:true}),userController.postLogin);

router.route("/forgot-password")
.get(userController.getForgotPassword)
.post(asyncWrap(userController.postForgotPassword));

router.route("/reset-password/:token")
.get(asyncWrap(userController.getResetPasswordForm))
.post(asyncWrap(userController.postResetPassword));

router.get("/logout",userController.logOut);

//for viewing the logged-in user's profile
router.get("/profile", isloggedin, asyncWrap(userController.getProfile));

module.exports=router;
