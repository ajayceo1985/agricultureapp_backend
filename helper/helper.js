const path = require("path");
const uuid = require("uuid").v4;
const fs = require("fs");
const crypto = require("crypto");
const nodemailer = require("nodemailer");
const admin = require("firebase-admin");
const serviceAccount = require("../public/lazy-garden-cec19-firebase-adminsdk-fbsvc-97c84913a8.json");
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});
const emailTamplate = require("./emailTemplate/forgetPassword");
module.exports = {
  image_base_64: async function (get_message, extension_data) {
    var image = get_message;
    var data = image.replace(/^data:image\/\w+;base64,/, "");
    var extension = extension_data;
    var filename = Math.floor(Date.now() / 1000) + "." + extension;
    var base64Str = data;
    upload_path = path.join(__dirname, "../public/uploads/" + filename);
    if (extension) {
      fs.writeFile(
        upload_path,
        base64Str,
        {
          encoding: "base64",
        },
        function (err) {
          if (err) {
            console.log(err);
          }
        }
      );
    }
    return filename;
  },
  success: function (res, message = "", body = {}) {
    return res.status(200).json({
      success: true,
      status: 200,
      message: message,
      body: body,
    });
  },
  failure: function (res, message = "", body = {}) {
    return res.status(400).json({
      success: false,
      status: 400,
      message: message,
      body: body,
    });
  },
  error: function (res, message = "", body = {}) {
    return res.status(500).json({
      success: false,
      status: 500,
      message: message,
      body: body,
    });
  },
   sessionexpire: function (res, message = "", body = {}) {
    return res.status(403).json({
      success: false,
      status: 403,
      message: message,
      body: body,
    });
  },

   token_expaire: function (res, message = "", body = {}) {
    return res.status(403).json({
      success: false,
      status: 403,
      message: message,
      body: body,
    });
  },

  
  fileUpload: async (file) => {
    if (!file) return null;
    const extension = path.extname(file.name);
    const filename = uuid() + extension;
    const filePath = path.join(process.cwd(), "public", "images", filename);
    try {
      await new Promise((resolve, reject) => {
        file.mv(filePath, (err) => {
          if (err) reject(err);
          else resolve();
        });
      });
      return filename;
    } catch (error) {
      console.error("Error moving file:", error);
      throw new Error("Error uploading file");
    }
  },
  fileUploadFunction: async (images) => {
    try {
      if (Array.isArray(images)) {
        const uploadedImages = [];
        for (let image of images) {
          let extension = path.extname(image.name);
          let fileName = uuid() + extension;
          image.mv(`${process.cwd()}/public/images/${fileName}`);
          uploadedImages.push(fileName);
        }

        return uploadedImages;
      } else {
        let extension = path.extname(images.name);
        let fileName = uuid() + extension;
        images.mv(`${process.cwd()}/public/images/${fileName}`);
        return fileName;
      }
    } catch (error) {
      console.log("image Upload Error-", error.message);
    }
  },
  checkValidation: async (v) => {
    try {
      const matched = await v.check();
      if (!matched) {
        const errorMessages = Object.values(v.errors).map(
          (error) => error.message
        );
        return errorMessages.length > 0
          ? errorMessages[0]
          : "Validation failed.";
      }
      return "";
    } catch (error) {
      console.error("Validation error:", error);
      return "An unexpected error occurred during validation.";
    }
  },
  checkAdminSession: async (req, res, next) => {
    if (
      req.originalUrl === "/admin/login" ||
      req.originalUrl === "/admin/loginpost"
    ) {
      return next();
    }
    if (!req.session.admin) {
      return res.redirect("/admin/login");
    }
    next();
  },
  asyncMiddleware: async function (req, res, next) {
    try {
      const SECRET_KEY = req.headers["secret_key"];
      const PUBLISH_KEY = req.headers["publish_key"];
      // console.log(SECRET_KEY, PUBLISH_KEY,"lllllllllllllllllllllll")
      if (
        process.env.SECRET_KEY === SECRET_KEY &&
        process.env.PUBLISH_KEY === PUBLISH_KEY
      ) {
        next();
      } else {
        return res.status(404).send({
          message: "key is not macth",
        });
      }
    } catch (error) {
      console.log(error);
    }
  },
  unixTimestamp: function () {
    var time = Date.now();
    var n = time / 1000;
    return (time = Math.floor(n));
  },
  nodeMailer: async (req, res) => {
    try {
      let transporter = nodemailer.createTransport({
        host: process.env.EMIAL_HOST,
        port: process.env.EMIAL_PORT,
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS,
        },
      });
      return transporter;
    } catch (error) {
      console.log("nodeMailer error", error);
      throw error;
    }
  },
  forgetPasswordLinkHTML: async (req, user, resetUrl, subject) => {
    try {
      let mailOptions = {
        from: process.env.MAIL_USERNAME,
        to: user.email,
        subject: subject,
        html: await emailTamplate.forgotPassword(resetUrl),
      };
      return mailOptions;
    } catch (error) {
      console.log("forgetPassword error", error);
      throw error;
    }
  },
   sendFirebasePush: async function (device_token, bodyData, type) {
    bodyData.priority = "high";
    bodyData.sound = "default";
    bodyData.title = bodyData.title || bodyData.message || "New Notification"; // Fallback title if none provided

    // Log the bodyData to check if the values are correct
    // console.log("Body Data: ", bodyData, "@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@");

    // Check if sender_id and receiver_id are present in bodyData
    if (
      bodyData.sender_id === undefined ||
      bodyData.receiver_id === undefined
    ) {
      console.error("sender_id or receiver_id is undefined");
      return; // Exit if critical data is missing
    }

    const message = {
      // token:"c0fIGWhpT6ayWJnH8u4hhj:APA91bFBDfZZTz29-g1plEPtrG1sLrK7PA2mMYUfNBTFuyKAKhet3nrfQraXawPuQ7ZnYEkmRmRiVNlv8dlehTvrPye4RZ31_kx-vz7IsCmz_smVfxQx5zw",
      token: device_token,
      notification: {
        title: String(bodyData.title),
        body: String(bodyData.message),
      },
      data: {
        message: String(bodyData.message),
        sender_id: String(bodyData.sender_id),
        receiver_id: String(bodyData.receiver_id),
        name: String(bodyData.name || ""),
        image: String(bodyData.image || ""),
        type: String(type || ""),
      },
    };

    try {
      console.log("Sending FCM message:", message);

      const response = await admin.messaging().send(message);
      console.log("Notification sent successfully. Response:", response);
    } catch (error) {
      console.error("Error sending notification:", error);
    }
  },
  

  randomStringGenerate: async (req, res) => {
    try {
      return crypto.randomBytes(32).toString("hex");
    } catch (error) {
      console.log("randomString generate error", error);
      throw error;
    }
  },
  
  getHost: async (req, res) => {
    const host =
      req.headers.host || `${req.hostname}:${req.connection.localPort}`;
    return host;
  },
};
