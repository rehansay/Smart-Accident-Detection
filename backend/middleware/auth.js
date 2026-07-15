const passport = require('passport');

/**
 * Protect route — requires valid JWT Bearer token
 */
const protect = (req, res, next) => {
  passport.authenticate('jwt', { session: false }, (err, user) => {
    if (err) return next(err);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Unauthorized — invalid or expired token' });
    }
    req.user = user;
    next();
  })(req, res, next);
};

/**
 * Restrict to admin role
 */
const adminOnly = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Forbidden — admin access required' });
  }
  next();
};

module.exports = { protect, adminOnly };
