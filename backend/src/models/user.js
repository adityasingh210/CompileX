const mongoose = require('mongoose');
const {Schema} = mongoose;

const userSchema = new Schema({
    firstName:{
        type: String,
        required: true,
        minLength:3,
        maxLength:20
    },
    lastName:{
        type:String,
        minLength:3,
        maxLength:20,
    },
    emailId:{
        type:String,
        required:true,
        unique:true,
        trim: true,
        lowercase:true,
        immutable: true,
    },
     avatar:{
        type:String,
        default:""
    },
    age:{
        type:Number,
        min:6,
        max:80,
    },
    role:{
        type:String,
        enum:['user','admin'],
        default: 'user'
    },
    problemSolved:{
        type:[{
            type:Schema.Types.ObjectId,
            ref:'problem',
        }],
    },
    provider: {
    type: String,
    enum: ["local", "google"],   // this is use to identify who is the details provider (google or local) can be use for different signup like github etc
    default: "local"
    },
    password:{
        type:String,
          required: function () {
        return this.provider === "local";
    },
        select:false   // ye defaut mei db query mei nahi aaega , explicitly command dalni hogi to prevent info during mutation like req.user=user(document)
    }
},{
    timestamps:true
});

userSchema.post('findOneAndDelete', async function (userInfo) {
    if (userInfo) {
      await mongoose.model('submission').deleteMany({ userId: userInfo._id });
    }
});


const User = mongoose.model("user",userSchema);

module.exports = User;
