const jwt = require('jsonwebtoken');
require('dotenv').config();

// Doesn't block the request if there's no token - just attaches user if valid token exists
module.exports = (req, res, next) => {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    req.user = null;
    return next();
  }
  try {
    req.user = jwt.verify(auth.split(' ')[1], process.env.JWT_SECRET);
  } catch {
    req.user = null;
  }
  next();
};
