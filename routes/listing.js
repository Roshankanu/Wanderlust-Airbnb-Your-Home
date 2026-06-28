const express = require("express");
const router=express.Router();
const asyncWrap=require("../utils/asyncWrap.js");
const {isloggedin,isOwner,validationSchema}=require("../middleware.js");
const listingController=require("../controllers/listing.js");
const multer  = require('multer');

const {storage}=require("../cloudinary.js");
const upload = multer({storage});


router.route("/")
//index route or main route
// COMMENTED OUT: Old single-line route definitions - using router.route() instead
// router.get("/",asyncWrap(listingController.index));
.get(asyncWrap(listingController.index))

// to save
// COMMENTED OUT: Old single-line route definition
// router.post("/",validationSchema, asyncWrap(listingController.save));
.post(upload.single('listing[image]'),validationSchema, asyncWrap(listingController.save));


//to create new route
router.get("/new",isloggedin,listingController.new);



router.route("/:id")
//to show specific list
// COMMENTED OUT: Old single-line route definitions - using router.route() instead
// router.get("/:id",validationSchema,asyncWrap(listingController.show));
.get(validationSchema,asyncWrap(listingController.show))

//to update the edited list
// COMMENTED OUT: Old single-line route definition
// router.put("/:id",isOwner,validationSchema,asyncWrap(listingController.update));
.put(isOwner,upload.single('listing[image]'),validationSchema,asyncWrap(listingController.update))

// COMMENTED OUT: Old single-line route definition
// router.delete("/:id",isloggedin,isOwner,listingController.delete);
.delete(isloggedin,isOwner,listingController.delete);

//to edit the list

router.get("/:id/edit",isloggedin,isOwner,validationSchema,asyncWrap(listingController.edit));

//to search listings
router.get("/search/destination",asyncWrap(listingController.search));

//to filter listings by category
router.get("/filter/category",asyncWrap(listingController.filter));


module.exports=router;