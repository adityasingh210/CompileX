const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const User = require("../models/user");

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: `${process.env.BACKEND_CALLBACK_URL}/user/auth/google/callback`,
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        let user = await User.findOne({
          emailId: profile.emails[0].value,
        });
         console.log("idhar nahi error passport.js mei");
        if (!user) {
          user = await User.create({
            firstName: profile.displayName,
            lastName: profile.name.familyName,
            emailId: profile.emails[0].value,
            avatar: profile.photos[0].value,
            provider: "google"
          });
        }

        return done(null, user);
      } catch (err) {
        return done(err, null);
      }
    }
  )
);

module.exports = passport;