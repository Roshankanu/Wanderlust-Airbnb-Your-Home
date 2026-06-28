const Joi = require("joi");
//for serer validation
module.exports.listingSchema = Joi.object({
  listing: Joi.object({
    title: Joi.string().required(),
    description: Joi.string().required(),
    price: Joi.number().required().min(0),
    location: Joi.string().required(),
    country: Joi.string().required(),
    category: Joi.string()
      .required()
      .valid(
        "Trending",
        "Religious",
        "Rooms",
        "Iconic Cities",
        "Mountain",
        "Castles",
        "Swimming",
        "farm",
        "Camping",
        "Arctic",
        "Dome",
        "Boat",
      ),
    // Form posts listing[image][url], so image must be an object
    image: Joi.object({
      url: Joi.string().uri().allow("", null),
    }).optional(),
  }).required(),
});

module.exports.reviewSchema = Joi.object({
  review: Joi.object({
    rating: Joi.number().required().min(1).max(5),
    comment: Joi.string().required(),
  }).required(),
});

//for signup step-1 validation (username, name, age, gender, email)
module.exports.signupSchema = Joi.object({
  username: Joi.string()
    .trim()
    .min(3)
    .max(30)
    .pattern(/^[a-zA-Z0-9](?:[a-zA-Z0-9._@-]*[a-zA-Z0-9])?$/)
    .required()
    .messages({
      "string.pattern.base":
        "Username can contain letters, numbers, and . _ - @ (must start and end with a letter or number).",
    }),
  firstName: Joi.string().trim().min(1).max(50).required(),
  lastName: Joi.string().trim().min(1).max(50).required(),
  age: Joi.number().integer().min(1).max(120).required(),
  gender: Joi.string().valid("Male", "Female", "Other").required(),
  email: Joi.string().trim().email().required(),
});
