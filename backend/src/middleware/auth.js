// backend/src/middleware/auth.js
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { ErrorResponse } = require('../utils/errorResponse');
const logger = require('../utils/logger');

// Protect routes - verify JWT
exports.protect = async (req, res, next) => {
  try {
    let token;

    // Check for token in headers
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies?.token) {
      token = req.cookies.token;
    }

    if (!token) {
      return next(new ErrorResponse('Not authorized to access this route', 401));
    }

    try {
      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Get user from token
      const user = await User.findById(decoded.id).select('-password -twoFactorSecret -verificationToken -passwordResetToken');

      if (!user) {
        return next(new ErrorResponse('User not found', 401));
      }

      if (!user.isActive) {
        return next(new ErrorResponse('Account deactivated', 401));
      }

      // Add user to request
      req.user = user;
      next();
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return next(new ErrorResponse('Token expired', 401));
      }
      if (err.name === 'JsonWebTokenError') {
        return next(new ErrorResponse('Invalid token', 401));
      }
      throw err;
    }
  } catch (error) {
    logger.error('Auth middleware error:', error);
    next(new ErrorResponse('Authentication error', 500));
  }
};

// Authorize by roles
exports.authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ErrorResponse('Not authorized', 401));
    }

    if (!roles.includes(req.user.role)) {
      return next(new ErrorResponse(`Role ${req.user.role} not authorized to access this route`, 403));
    }

    next();
  };
};

// Optional authentication (doesn't require token)
exports.optionalAuth = async (req, res, next) => {
  try {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id).select('-password');
        req.user = user;
      } catch (err) {
        // Token invalid, but that's ok for optional auth
      }
    }

    next();
  } catch (error) {
    next(error);
  }
};

// Check if user is owner of resource
exports.isOwner = (model) => async (req, res, next) => {
  try {
    const resource = await model.findById(req.params.id);
    
    if (!resource) {
      return next(new ErrorResponse('Resource not found', 404));
    }

    // Check ownership based on model type
    let isOwner = false;

    if (model.modelName === 'User') {
      isOwner = resource._id.toString() === req.user._id.toString();
    } else if (model.modelName === 'Student') {
      isOwner = resource.parentId?.toString() === req.user._id.toString();
    } else if (model.modelName === 'Bus') {
      isOwner = resource.driverId?.toString() === req.user._id.toString();
    }

    // Admin can access any resource
    if (req.user.role === 'admin') {
      isOwner = true;
    }

    if (!isOwner) {
      return next(new ErrorResponse('Not authorized to access this resource', 403));
    }

    next();
  } catch (error) {
    next(error);
  }
};