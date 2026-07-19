const express = require('express');
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require('../middleware/authorizeRoles');
const videoRouter =  express.Router();
const {generateUploadSignature,saveVideoMetadata,deleteVideo} = require("../controllers/videoSection")

videoRouter.get("/create/:problemId",authMiddleware,authorizeRoles("admin"),generateUploadSignature);
videoRouter.post("/save",authMiddleware,authorizeRoles("admin"),saveVideoMetadata);
videoRouter.delete("/delete/:problemId",authMiddleware,authorizeRoles("admin"),deleteVideo);


module.exports = videoRouter;