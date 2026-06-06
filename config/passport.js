const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const GitHubStrategy = require('passport-github2').Strategy;
const JwtStrategy = require('passport-jwt').Strategy;
const ExtractJwt = require('passport-jwt').ExtractJwt;
const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcryptjs');
const User = require('../models/User');

// ─── JWT from cookie extractor ─────────────────────────────────────────────
const cookieExtractor = (req) => {
  let token = null;
  if (req && req.cookies) {
    token = req.cookies['jwt_token'];
  }
  return token;
};

module.exports = (passport) => {
  // ─── Local Strategy ─────────────────────────────────────────────────────
  passport.use(
    new LocalStrategy({ usernameField: 'email' }, async (email, password, done) => {
      try {
        const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
        if (!user) return done(null, false, { message: 'No account with that email address.' });
        if (!user.passwordHash) return done(null, false, { message: 'Please use OAuth to login.' });
        const isMatch = await bcrypt.compare(password, user.passwordHash);
        if (!isMatch) return done(null, false, { message: 'Incorrect password.' });
        return done(null, user);
      } catch (err) {
        return done(err);
      }
    })
  );

  // ─── JWT Strategy ────────────────────────────────────────────────────────
  passport.use(
    new JwtStrategy(
      {
        jwtFromRequest: ExtractJwt.fromExtractors([
          cookieExtractor,
          ExtractJwt.fromAuthHeaderAsBearerToken(),
        ]),
        secretOrKey: process.env.JWT_SECRET,
      },
      async (jwtPayload, done) => {
        try {
          const user = await User.findById(jwtPayload.id);
          if (!user) return done(null, false);
          return done(null, user);
        } catch (err) {
          return done(err, false);
        }
      }
    )
  );

  // ─── Google Strategy ─────────────────────────────────────────────────────
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_ID !== 'your_google_client_id') {
    passport.use(
      new GoogleStrategy(
        {
          clientID: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          callbackURL: process.env.GOOGLE_CALLBACK_URL,
        },
        async (accessToken, refreshToken, profile, done) => {
          try {
            let user = await User.findOne({ oauthId: profile.id, oauthProvider: 'google' });
            if (!user) {
              user = await User.findOne({ email: profile.emails[0].value });
              if (user) {
                user.oauthProvider = 'google';
                user.oauthId = profile.id;
                await user.save();
              } else {
                user = await User.create({
                  name: profile.displayName,
                  email: profile.emails[0].value,
                  oauthProvider: 'google',
                  oauthId: profile.id,
                  avatar: profile.photos[0]?.value,
                  role: 'user',
                });
              }
            }
            return done(null, user);
          } catch (err) {
            return done(err, false);
          }
        }
      )
    );
  }

  // ─── GitHub Strategy ─────────────────────────────────────────────────────
  if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_ID !== 'your_github_client_id') {
    passport.use(
      new GitHubStrategy(
        {
          clientID: process.env.GITHUB_CLIENT_ID,
          clientSecret: process.env.GITHUB_CLIENT_SECRET,
          callbackURL: process.env.GITHUB_CALLBACK_URL,
          scope: ['user:email'],
        },
        async (accessToken, refreshToken, profile, done) => {
          try {
            let user = await User.findOne({ oauthId: profile.id, oauthProvider: 'github' });
            if (!user) {
              const email =
                profile.emails && profile.emails[0] ? profile.emails[0].value : `${profile.username}@github.local`;
              user = await User.findOne({ email });
              if (user) {
                user.oauthProvider = 'github';
                user.oauthId = profile.id;
                await user.save();
              } else {
                user = await User.create({
                  name: profile.displayName || profile.username,
                  email,
                  oauthProvider: 'github',
                  oauthId: String(profile.id),
                  avatar: profile.photos[0]?.value,
                  role: 'user',
                });
              }
            }
            return done(null, user);
          } catch (err) {
            return done(err, false);
          }
        }
      )
    );
  }

  // ─── Serialize / Deserialize ─────────────────────────────────────────────
  passport.serializeUser((user, done) => done(null, user.id));
  passport.deserializeUser(async (id, done) => {
    try {
      const user = await User.findById(id);
      done(null, user);
    } catch (err) {
      done(err, null);
    }
  });
};
