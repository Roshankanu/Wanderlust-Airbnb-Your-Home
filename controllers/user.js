const User = require("../models/user.js");
const Listing = require("../models/listing.js");
const crypto = require("crypto");
const otpGenerator = require("../utils/otpGenerator.js");
const {
    sendOtpToEmail,
    sendPasswordResetEmail,
} = require("../services/emailServices.js");
const { signupSchema } = require("../schema.js");

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes

//-------------------------------------------------------
// STEP 1 - show signup page (step shown depends on session progress)
//-------------------------------------------------------
module.exports.getSignup = (req, res) => {
    // Figure out which step the user should land on if they reload the page.
    const pending = req.session.pendingSignup;
    let step = 1;
    if (pending && pending.otpVerified) {
        step = 3;
    } else if (pending) {
        step = 2;
    }
    res.render("../views/Users/signup.ejs", {
        step,
        email: pending ? pending.email : "",
    });
};

//-------------------------------------------------------
// STEP 1 - receive username/name/age/gender/email, send OTP
//-------------------------------------------------------
module.exports.postSignup = async (req, res) => {
    try {
        const { error, value } = signupSchema.validate(req.body, { stripUnknown: true });
        if (error) {
            req.flash("error", error.details[0].message);
            return res.redirect("/signup");
        }

        const { username, firstName, lastName, age, gender, email } = value;

        // Make sure username / email are not already registered to a verified account.
        const existingUser = await User.findOne({
            $or: [{ username }, { email }],
        });
        if (existingUser) {
            req.flash(
                "error",
                existingUser.username === username
                    ? `Sorry, "${username}" is already taken. Please choose another username.`
                    : "That email is already registered. Try logging in instead."
            );
            return res.redirect("/signup");
        }

        const otp = otpGenerator();

        // Stash the not-yet-created account in the session until OTP + password are done.
        req.session.pendingSignup = {
            username,
            firstName,
            lastName,
            age,
            gender,
            email,
            otp,
            otpExpiry: Date.now() + OTP_TTL_MS,
            otpVerified: false,
        };

        await sendOtpToEmail(email, otp);

        req.flash("success", `We've sent a 6-digit code to ${email}. Check your inbox!`);
        res.render("../views/Users/signup.ejs", { step: 2, email });
    } catch (e) {
        req.flash("error", e.message);
        res.redirect("/signup");
    }
};

//-------------------------------------------------------
// STEP 2 - verify the OTP entered by the user
//-------------------------------------------------------
module.exports.verifySignupOtp = async (req, res) => {
    try {
        const pending = req.session.pendingSignup;
        if (!pending) {
            req.flash("error", "Your signup session expired. Please start again.");
            return res.redirect("/signup");
        }

        const { otp } = req.body;
        if (!otp) {
            req.flash("error", "Please enter the 6-digit code sent to your email.");
            return res.render("../views/Users/signup.ejs", { step: 2, email: pending.email });
        }

        if (Date.now() > pending.otpExpiry) {
            req.flash("error", "That code has expired. Tap \"Resend OTP\" to get a new one.");
            return res.render("../views/Users/signup.ejs", { step: 2, email: pending.email });
        }

        if (String(otp).trim() !== String(pending.otp)) {
            req.flash("error", "That code doesn't match. Please double-check and try again.");
            return res.render("../views/Users/signup.ejs", { step: 2, email: pending.email });
        }

        pending.otpVerified = true;
        req.session.pendingSignup = pending;

        req.flash("success", "Gmail verified! Now set a password to finish creating your account.");
        res.render("../views/Users/signup.ejs", { step: 3, email: pending.email });
    } catch (e) {
        req.flash("error", e.message);
        res.redirect("/signup");
    }
};

//-------------------------------------------------------
// Resend OTP (used by the "Resend OTP" link on step 2)
//-------------------------------------------------------
module.exports.resendSignupOtp = async (req, res) => {
    try {
        const pending = req.session.pendingSignup;
        if (!pending) {
            req.flash("error", "Your signup session expired. Please start again.");
            return res.redirect("/signup");
        }

        const otp = otpGenerator();
        pending.otp = otp;
        pending.otpExpiry = Date.now() + OTP_TTL_MS;
        req.session.pendingSignup = pending;

        await sendOtpToEmail(pending.email, otp);

        req.flash("success", `A fresh code is on its way to ${pending.email}.`);
        res.render("../views/Users/signup.ejs", { step: 2, email: pending.email });
    } catch (e) {
        req.flash("error", e.message);
        res.redirect("/signup");
    }
};

//-------------------------------------------------------
// STEP 3 - set password, actually create the user, log them in
//-------------------------------------------------------
module.exports.completeSignup = async (req, res) => {
    try {
        const pending = req.session.pendingSignup;
        if (!pending || !pending.otpVerified) {
            req.flash("error", "Please verify your email before setting a password.");
            return res.redirect("/signup");
        }

        const { password, confirmPassword } = req.body;
        if (!password || password.length < 8) {
            req.flash("error", "Your password needs to be at least 8 characters long.");
            return res.render("../views/Users/signup.ejs", { step: 3, email: pending.email });
        }
        if (password !== confirmPassword) {
            req.flash("error", "Those passwords don't match. Please try again.");
            return res.render("../views/Users/signup.ejs", { step: 3, email: pending.email });
        }

        const newUser = new User({
            username: pending.username,
            firstName: pending.firstName,
            lastName: pending.lastName,
            age: pending.age,
            gender: pending.gender,
            email: pending.email,
            isVerified: true,
        });

        const registeredUser = await User.register(newUser, password);

        // Done with the temporary signup data.
        delete req.session.pendingSignup;

        req.logIn(registeredUser, (err) => {
            if (err) {
                req.flash("error", "Your account was created, but we couldn't log you in automatically. Please log in.");
                return res.redirect("/login");
            }
            req.flash("success", `Welcome to Wanderlust, ${registeredUser.firstName}! Your account is ready.`);
            res.redirect("/listings");
        });
    } catch (e) {
        if (e.name === "UserExistsError" || /already exists/i.test(e.message)) {
            req.flash("error", "That username is already taken. Please go back and choose another.");
        } else {
            req.flash("error", "Something went wrong while creating your account. Please try again.");
        }
        res.redirect("/signup");
    }
};

//-------------------------------------------------------
// LOGIN (email or username + password)
//-------------------------------------------------------
module.exports.getLogin = (req, res) => {
    res.render("../views/Users/login.ejs");
};

module.exports.postLogin = async (req, res) => {
    const firstName = req.user && req.user.firstName;
    req.flash("success", firstName ? `Welcome back, ${firstName}!` : "Welcome back!");
    let redirectUrl = res.locals.redirectUrl || "/listings";
    res.redirect(redirectUrl);
};

//-------------------------------------------------------
// FORGOT PASSWORD + RESET PASSWORD
//-------------------------------------------------------
module.exports.getForgotPassword = (req, res) => {
    res.render("../views/Users/forgot-password.ejs");
};

module.exports.postForgotPassword = async (req, res) => {
    const email = (req.body.email || "").trim().toLowerCase();

    if (!email) {
        req.flash("error", "Please enter your registered email address.");
        return res.redirect("/forgot-password");
    }

    const user = await User.findOne({ email });

    // Keep response generic so attackers cannot enumerate registered emails.
    if (user) {
        const rawToken = crypto.randomBytes(32).toString("hex");
        const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

        user.resetPasswordTokenHash = tokenHash;
        user.resetPasswordExpires = new Date(Date.now() + RESET_TOKEN_TTL_MS);
        await user.save({ validateBeforeSave: false });

        const resetLink = `${req.protocol}://${req.get("host")}/reset-password/${rawToken}`;
        // Send in background so users don't wait on slow SMTP round-trips.
        sendPasswordResetEmail(user.email, user.firstName || user.username, resetLink).catch((err) => {
            console.error("Password reset email failed:", err.message);
        });
    }

    req.flash(
        "success",
        "If an account exists for that email, a reset link has been sent. Please check your inbox."
    );
    res.redirect("/login");
};

module.exports.getResetPasswordForm = async (req, res) => {
    const tokenHash = crypto.createHash("sha256").update(req.params.token).digest("hex");

    const user = await User.findOne({
        resetPasswordTokenHash: tokenHash,
        resetPasswordExpires: { $gt: new Date() },
    });

    if (!user) {
        req.flash("error", "This reset link is invalid or has expired. Please request a new one.");
        return res.redirect("/forgot-password");
    }

    res.render("../views/Users/reset-password.ejs", { token: req.params.token });
};

module.exports.postResetPassword = async (req, res) => {
    const { password, confirmPassword } = req.body;

    if (!password || password.length < 8) {
        req.flash("error", "Your new password must be at least 8 characters long.");
        return res.redirect(`/reset-password/${req.params.token}`);
    }

    if (password !== confirmPassword) {
        req.flash("error", "Passwords do not match. Please try again.");
        return res.redirect(`/reset-password/${req.params.token}`);
    }

    const tokenHash = crypto.createHash("sha256").update(req.params.token).digest("hex");
    const user = await User.findOne({
        resetPasswordTokenHash: tokenHash,
        resetPasswordExpires: { $gt: new Date() },
    });

    if (!user) {
        req.flash("error", "This reset link is invalid or has expired. Please request a new one.");
        return res.redirect("/forgot-password");
    }

    await user.setPassword(password);

    user.resetPasswordTokenHash = undefined;
    user.resetPasswordExpires = undefined;
    await user.save({ validateBeforeSave: false });

    req.flash("success", "Your password has been reset successfully. Please log in.");
    res.redirect("/login");
};

module.exports.logOut = (req, res, next) => {
    req.logOut((err) => {
        if (err) {
            return next(err);
        }
        req.flash("success", "You've been logged out. See you next time!");
        res.redirect("/listings");
    });
};

//-------------------------------------------------------
// PROFILE - show the logged-in user's account info
//-------------------------------------------------------
module.exports.getProfile = async (req, res) => {
    const listingCount = await Listing.countDocuments({ owner: req.user._id });
    res.render("../views/Users/profile.ejs", {
        user: req.user,
        listingCount,
    });
};
