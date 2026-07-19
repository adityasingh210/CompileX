const express = require('express');
const passport = require("passport");

const authRouter =  express.Router();
const {register, login,logout, adminRegister,deleteProfile,deleteProfileByAdmin,getSingleUser,getAllUser,searchUser,refreshAccessToken,googleLogin} = require('../controllers/userAuthent')
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require('../middleware/authorizeRoles');

// Register
authRouter.post('/register', register);
authRouter.post('/login', login);
authRouter.get('/auth/google', passport.authenticate("google", {scope: ["profile", "email"],}));
authRouter.get('/auth/google/callback',  passport.authenticate("google", {session: false,failureRedirect: `${process.env.CLIENT_URL}/login`,}),googleLogin);
authRouter.post('/refresh', refreshAccessToken);
authRouter.post('/logout', authMiddleware, logout);
authRouter.post('/admin/register',authMiddleware,authorizeRoles("admin"),adminRegister);
authRouter.delete('/deleteProfile',authMiddleware,deleteProfile);
authRouter.delete('/admin/user/:id',authMiddleware,authorizeRoles("admin"),deleteProfileByAdmin);
authRouter.get('/admin/users',authMiddleware,authorizeRoles("admin"),getAllUser);
authRouter.get('/admin/user/search',authMiddleware,authorizeRoles("admin"),searchUser);
authRouter.get('/admin/user/:id',authMiddleware,authorizeRoles("admin"),getSingleUser);
authRouter.get('/check',authMiddleware,(req,res)=>{

    const reply = {
        firstName: req.user.firstName,
        emailId: req.user.emailId,
        _id:req.user._id,
        role:req.user.role,
        lastName:req.user.lastName,
        avatar:req.user.avatar,
    }

    res.status(200).json({
        user:reply,
        message:"Valid User"
    });
})
// authRouter.get('/getProfile',getProfile);


module.exports = authRouter;

// login
// logout
// GetProfile

