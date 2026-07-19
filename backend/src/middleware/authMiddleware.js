const jwt = require("jsonwebtoken");
const User = require("../models/user");
const redisClient = require("../config/redis")

const authMiddleware = async (req, res, next) => {
  try {
    const { token } = req.cookies;
    if (!token) {
      return res.status(401).json({
        code: "ACCESS_TOKEN_MISSING",
        message: "Access token is missing",
      });
    }
    const isBlocked = await redisClient.exists(`token:${token}`);
    if (isBlocked) {
      return res.status(401).json({
        code: "TOKEN_BLACKLISTED",
        message: "Access token is blacklisted",
      });
    }
    const payload = jwt.verify(token, process.env.JWT_KEY);
    const user = await User.findById(payload._id);

    if (!user) {
      return res.status(401).json({
        code: "USER_NOT_FOUND",
        message: "User not found",
      });
    }

    req.user = user;
    req.tokenPayload = payload;

    next();
  } catch (err) {

    if (err.name === "TokenExpiredError") {
      return res.status(401).json({
        code: "TOKEN_EXPIRED",
        message: "Access token expired",
      });
    }
    if (err.name === "JsonWebTokenError") {
      return res.status(401).json({
        code: "INVALID_TOKEN",
        message: "Invalid access token",
      });
    }

    return res.status(500).json({
      message: "Internal Server Error",
    });
  }
};


module.exports = authMiddleware;
