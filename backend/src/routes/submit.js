const express = require('express');
const submitRouter = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const {submitCode,runCode} = require("../controllers/userSubmission");
const rateLimiter = require('../middleware/rateLimiter');

const runCodeLimiter = rateLimiter({
  keyPrefix: 'rate_limit:run',
  windowSize: 60,      // 1 minute
  limit: 8
});

const submitCodeLimiter = rateLimiter({
  keyPrefix: 'rate_limit:submit',
  windowSize: 5 * 60,  // 5 minutes
  limit: 5
});

submitRouter.post("/submit/:id",authMiddleware,submitCodeLimiter,submitCode);
submitRouter.post("/run/:id",authMiddleware,runCodeLimiter,runCode);

module.exports = submitRouter;
