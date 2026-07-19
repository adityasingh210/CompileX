const express = require('express');
const router = express.Router();
const { handleJudge0Callback } = require('../controllers/callbackController');

router.all('/judge0/:submissionId/:testcaseId', (req, res, next) => {
    next();
}, handleJudge0Callback);

module.exports = router;