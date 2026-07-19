const redisClient = require("../config/redis");
const User =  require("../models/user")
const {registerSchema,loginSchema} = require('../utils/uservalidator');
const bcrypt = require("bcrypt");
const jwt = require('jsonwebtoken');
const Submission = require("../models/submission")
const crypto = require("crypto");



const register = async (req,res)=>{
    
    try{
      const result = registerSchema.safeParse(req.body);
      if(!result.success)
            throw new Error(result.error.issues[0].message);

      const {firstName,lastName,emailId, password,age} = result.data;

     const hashedPassword = await bcrypt.hash(password,10);

     const user = await User.create({firstName,lastName,emailId,password: hashedPassword,age,role: "user",provider: "local"});

     const accessToken =  jwt.sign({_id:user._id , emailId:user.emailId, role:user.role},process.env.JWT_KEY,{expiresIn: 60*60});
     const refreshToken = jwt.sign({_id: user._id},process.env.REFRESH_SECRET,{expiresIn: "1d"});
     const hash = crypto.createHash("sha256").update(refreshToken).digest("hex");
     await redisClient.set(`refresh:${hash}`,user._id,{EX: 60 * 60 * 24});
     res.cookie("token",accessToken,{
            maxAge:60*60*1000,
            httpOnly:true,
            secure: true,
            sameSite: "none"
        });
       res.cookie("refreshToken", refreshToken, {
             maxAge: 24 * 60 * 60 * 1000,
             httpOnly: true,
            secure: true,
             sameSite: "none"
         });
        
    res.status(201).json({
            message:"User Registered Successfully",
            user:{
                firstName:user.firstName,
                lastName:user.lastName,
                emailId:user.emailId,
                role:user.role,
                _id:user._id
            }
        });

    }
    catch(err){
        res.status(400).send("Error: "+err);
    }
}


const login = async (req,res)=>{

    try{
           
        const result = loginSchema.safeParse(req.body);

        if(!result.success)
            throw new Error(result.error.issues[0].message);

        const { emailId, password } = result.data;
        const user = await User.findOne({emailId}).select("+password");
        if(!user)
           throw new Error("Invalid Credentials");

        const match = await bcrypt.compare(password,user.password);
        if(!match)
            throw new Error("Invalid Credentials");

        const accessToken =  jwt.sign({_id:user._id , emailId:user.emailId, role:user.role},process.env.JWT_KEY,{expiresIn: 60*60});
        const refreshToken = jwt.sign({_id: user._id},process.env.REFRESH_SECRET,{expiresIn: "1d"});
        const refreshHash = crypto.createHash("sha256").update(refreshToken).digest("hex");
        await redisClient.set(`refresh:${refreshHash}`,user._id.toString(),{EX: 60 * 60 * 24});
        res.cookie("token",accessToken,{
            maxAge:60*60*1000,
            httpOnly:true,
            secure: true,
            sameSite: "none"
        });
        res.cookie("refreshToken", refreshToken, {
             maxAge: 24 * 60 * 60 * 1000,
             httpOnly: true,
            secure: true,
           sameSite: "none"
         });
      
        res.status(200).json({
            message:"Logged In Successfully",
            user:{
                firstName:user.firstName,
                lastName:user.lastName,
                emailId:user.emailId,
                role:user.role,
                _id:user._id,
                avatar:user.avatar
            }
        });

    }
    catch(err){
        console.error(err);
        res.status(401).send("Error: "+err);
    }
}

const logout = async(req,res)=>{

    try{
        const {accessToken,refreshToken} = req.cookies;
        if (!refreshToken)   //access token verified during authentication
            throw new Error(" Refresh Token Missing");
        const refreshHash = crypto.createHash("sha256").update(refreshToken).digest("hex");
        await redisClient.del(`refresh:${refreshHash}`);
       await redisClient.set(`token:${accessToken}`,"Blocked",{EXAT: req.tokenPayload.exp}); // req.payload from authentication middleware 
       res.clearCookie("accessToken");
       res.clearCookie("refreshToken");
       return res.status(200).send("Logged Out Succesfully");
    }
    catch(err){
       res.status(401).send("Error: "+err.message);
    }
}


const adminRegister = async(req,res)=>{

    try{

        const result = registerSchema.safeParse(req.body);

        if(!result.success)
            throw new Error(result.error.issues[0].message);

        const {
            firstName,
            lastName,
            emailId,
            password,
            age
        } = result.data;

        const hashedPassword = await bcrypt.hash(password,10);

        const user = await User.create({
            firstName,
            lastName,
            emailId,
            password: hashedPassword,
            age,
            role:"admin"
        });

        res.status(201).json({
            message:"Admin Registered Successfully",
            user:{
                firstName:user.firstName,
                lastName:user.lastName,
                emailId:user.emailId,
                age:user.age,
                role:user.role
            }
        });

    }
    catch(err){
        res.status(400).send("Error: " + err.message);
    }
}

const deleteProfile = async(req,res)=>{
  
    try{
       const userId = req.user._id;
      
    // userSchema delete
    const deletedUser = await User.findByIdAndDelete(userId);
    if(!deletedUser)
         throw new Error("User Not Found");
    // Submission se bhi delete karo...
    
    // await Submission.deleteMany({userId});
    
    res.status(200).send("Deleted Successfully");

    }
    catch(err){
      
        res.status(500).send("Internal Server Error");
    }
}

const deleteProfileByAdmin = async(req,res)=>{
    try{

        const deletedUser = await User.findByIdAndDelete(req.params.id);

        if(!deletedUser){
            return res.status(404).json({
                message:"User not found"
            });
        }

        res.status(200).json({
            message:"User deleted successfully"
        });

    }
    catch(err){

        res.status(500).json({
            message:"Error deleting user",
            error: err.message
        });

    }
}

const getSingleUser= async(req,res)=>{

        try{
            const { id } = req.params;
                 
            if(!id){
                      return res.status(400).json({
                      message:"User id is required"
            });
            }
          if(!mongoose.Types.ObjectId.isValid(id)){ //no db hit, just checks if id is a valid db id or not
             return res.status(400).json({
                  message:"Invalid user id"
            });
           }

            const user = await User.findById(req.params.id)
            .select("firstName lastName emailId age role createdAt");

            if(!user){
                return res.status(404).json({
                    message:"User not found"
                });
            }

            res.status(200).json({
                message:"User fetched successfully",
                user
            });

        }
        catch(err){

            res.status(500).json({
                message:"Error fetching user",
                error: err.message
            });

        }

    }

const getAllUser=async(req,res)=>{

        try{

            const users = await User.find({})
            .select("_id firstName lastName emailId age role createdAt");

            res.status(200).json({
                message:"Users fetched successfully",
                users
            });

        }
        catch(err){

            res.status(500).json({
                message:"Error fetching users",
                error: err.message
            });

        }

    }

const searchUser = async (req, res) => {
  try {
    const search = req.query.search || "";

    const users = await User.find({
      $or: [
        { firstName: { $regex: search, $options: "i" } },
        { lastName: { $regex: search, $options: "i" } },
        { emailId: { $regex: search, $options: "i" } },
        {
          $expr: {
            $regexMatch: {
              input: { $concat: ["$firstName", " ", "$lastName"] },
              regex: search,
              options: "i"
            }
          }
        }
      ]
    }).select("_id firstName lastName emailId age role createdAt");

    res.status(200).json({
      message: "Users fetched successfully",
      users
    });
  } catch (err) {
    res.status(500).json({
      message: "Error searching users",
      error: err.message
    });
  }
};


const refreshAccessToken = async (req, res) => {

    try {

        const { refreshToken } = req.cookies;
        if (!refreshToken) {
            throw new Error("Please Login Again");
        }
        const payload = jwt.verify(refreshToken,process.env.REFRESH_SECRET);
        const refreshHash = crypto.createHash("sha256").update(refreshToken).digest("hex");
        const exists = await redisClient.exists(`refresh:${refreshHash}`);
        console.log(exists);
        if(!exists){
            throw new Error("Invalid Token");
        }
        const user = await User.findById(payload._id);

        if (!user) {
            throw new Error("Please Login Again");
        }
       const accessToken =  jwt.sign({_id:user._id , emailId:user.emailId, role:user.role},process.env.JWT_KEY,{expiresIn: 60*60});
        res.cookie("token", accessToken, {
            httpOnly: true,
             secure: true,
          sameSite: "none",
            maxAge: 60 * 60 * 1000
        });
        return res.status(200).json({
            message: "Access Token Refreshed"
        });

    } catch (err) {

        return res.status(401).json({
            message: "Please Login Again"
        });

    }

};

const googleLogin = async (req, res) => {

    const user = req.user;

      const accessToken =  jwt.sign({_id:user._id , emailId:user.emailId, role:user.role},process.env.JWT_KEY,{expiresIn: 60*60});
        const refreshToken = jwt.sign({_id: user._id},process.env.REFRESH_SECRET,{expiresIn: "1d"});
        const refreshHash = crypto.createHash("sha256").update(refreshToken).digest("hex");
        await redisClient.set(`refresh:${refreshHash}`,user._id.toString(),{EX: 60 * 60 * 24});
        res.cookie("token",accessToken,{
            maxAge:60*60*1000,
            httpOnly:true,
            secure: true,
            sameSite: "none"
        });
        res.cookie("refreshToken", refreshToken, {
             maxAge: 24 * 60 * 60 * 1000,
             httpOnly: true,
            secure: true,
           sameSite: "none"
         });
      
    res.redirect(`${process.env.CLIENT_URL}/`); // details will be fetch by checkauth 
}

module.exports = {register, login,logout,adminRegister,deleteProfile,deleteProfileByAdmin,getSingleUser,getAllUser,searchUser,refreshAccessToken,googleLogin};