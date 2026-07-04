const nodemailer = require("nodemailer");
const dotenv = require("dotenv");

dotenv.config();

// Create a transporter using SMTP
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

transporter.verify((err, success) => {
  if (err) {
    console.error("Gmail connection failed");
  } else {
    console.log("Otp send to gmail successfully");
  }
});

const sendOtpToEmail = async (email, otp) => {
  const html = `
    <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
      <h2 style="color: #075e54;">🔐 Wanderlust Verification</h2>
      
      <p>Hi there,</p>
      
      <p>Your one-time password (OTP) to verify your Wanderlust account is:</p>
      
      <h1 style="background: #e0f7fa; color: #000; padding: 10px 20px; display: inline-block; border-radius: 5px; letter-spacing: 2px;">
        ${otp}
      </h1>

      <p><strong>This OTP is valid for the next 5 minutes.</strong> Please do not share this code with anyone.</p>

      <p>If you didnt request this OTP, please ignore this email.</p>

      <p style="margin-top: 20px;">Thanks & Regards,<br/>Wanderlust Security Team</p>

      <hr style="margin: 30px 0;" />

      <small style="color: #777;">This is an automated message. Please do not reply.</small>
    </div>
  `;

  await transporter.sendMail({
    from: `Wanderlust Application < ${process.env.SMTP_USER}`,
    to: email,
    subject: `Wanderlust Verification Code`,
    html,
  });
};

const sendPasswordResetEmail = async (email, name, resetLink) => {
  const html = `
    <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
      <h2 style="color: #075e54;">Password Reset Request</h2>

      <p>Hi ${name || "there"},</p>

      <p>We received a request to reset your Wanderlust password.</p>

      <p>
        <a href="${resetLink}" style="display:inline-block;background:#fe424d;color:#fff;text-decoration:none;padding:10px 18px;border-radius:6px;font-weight:600;">
          Reset Your Password
        </a>
      </p>

      <p>This link is valid for 15 minutes and can be used once.</p>

      <p>If you did not request this, you can safely ignore this email.</p>

      <p style="margin-top: 20px;">Thanks & Regards,<br/>Wanderlust Security Team</p>

      <hr style="margin: 30px 0;" />

      <small style="color: #777;">This is an automated message. Please do not reply.</small>
    </div>
  `;

  await transporter.sendMail({
    from: `Wanderlust Application < ${process.env.SMTP_USER}`,
    to: email,
    subject: "Wanderlust Password Reset",
    html,
  });
};

module.exports = {
  sendOtpToEmail,
  sendPasswordResetEmail,
};