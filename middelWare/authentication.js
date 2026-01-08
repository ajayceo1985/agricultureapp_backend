const jwt = require("jsonwebtoken");
const db = require("../models");
const helper = require("../helper/helper");
const Sequelize = require("sequelize");
module.exports = {
  authenticateToken: async function (req, res, next) {
  try {
    const authHeader = req.headers["authorization"];
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return helper.failure(res, "Unauthorized");
    }
    const token = authHeader.split(" ")[1];

    const decodedToken = jwt.verify(token, process.env.SECRET_KEY);
// console.log(decodedToken,">>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>");

    const isValidUser = await db.users.findOne({
      where: {
        id: decodedToken.id,
        // status: "1",
      },
      raw: true,
    });
// console.log(isValidUser,">>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>");

    if (isValidUser.status === "0") {
      return helper.sessionexpire(res, "Your account is inactive. Please contact the Admin.");
    }
   
    // if (isValidUser.login_time !== decodedToken.login_time) {
    //   return helper.sessionexpire(res, "Session is expired.");
    // };

    req.user = isValidUser;

    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return helper.token_expaire(res, "Unauthorized: User not found or session expired");
    }
    console.log(error);
    return helper.token_expaire(res, "Unauthorized: User not found or session expired");
  }
},


  forgotPasswordVerify: async (req, res, next) => {
    try {
      const { token } = req.query;
      if (!token) {
        return helper.failure("Invalid token");
      }
      const user = await db.users.findOne({
        where: {
          resetToken: token,
          resetTokenExpires: { [Sequelize.Op.gt]: new Date() },
        },
        raw: true,
      });

      if (!user) {
        return res.render("sessionExpire", "Session expire", token);
      }

      req.user = user;
      next();
    } catch (error) {
      console.error("Forgot password token verification error:", error);
      return helper.error(error);
    }
  },
};
