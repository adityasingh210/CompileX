const express = require('express');

const problemRouter =  express.Router();
const  authorizeRoles = require("../middleware/authorizeRoles");
const {createProblem,updateProblem,deleteProblem,getProblemById,getAllProblem,solvedAllProblembyUser,submittedProblem,createBoiler,getLeaderboard} = require("../controllers/userProblem");
const authMiddleware = require("../middleware/authMiddleware");


// Create
problemRouter.post("/create", authMiddleware, authorizeRoles("admin") ,createProblem);
problemRouter.post("/createBoiler", authMiddleware, authorizeRoles("admin") ,createBoiler);
problemRouter.put("/update/:id",  authMiddleware,authorizeRoles("admin"), updateProblem);
problemRouter.delete("/delete/:id",  authMiddleware,authorizeRoles("admin"), deleteProblem);


problemRouter.get("/problemById/:id",authMiddleware,getProblemById);
problemRouter.get("/leaderboard",authMiddleware, getLeaderboard);
problemRouter.get("/getAllProblem",authMiddleware, getAllProblem);
problemRouter.get("/problemSolvedByUser",authMiddleware, solvedAllProblembyUser);
problemRouter.get("/submittedProblem/:pid",authMiddleware,submittedProblem);


module.exports = problemRouter;

// fetch
// update
// delete 
