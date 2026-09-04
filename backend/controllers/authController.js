import User from '../models/User.js';
import jwt from 'jsonwebtoken';

// Helper: Generate Access Token (Short-lived)
const generateAccessToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_ACCESS_SECRET, {
    expiresIn: process.env.JWT_ACCESS_EXPIRE || '15m',
  });
};

// Helper: Generate Refresh Token (Long-lived)
const generateRefreshToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRE || '7d',
  });
};

// Helper: Send tokens and user details in standard format
const sendTokenResponse = (user, statusCode, res) => {
  const accessToken = generateAccessToken(user._id);
  const refreshToken = generateRefreshToken(user._id);

  // Set refresh token in HttpOnly Cookie for security (prevents XSS retrieval)
  const cookieOptions = {
    httpOnly: true,
    expires: new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000 // Matches JWT_REFRESH_EXPIRE (7 days)
    ),
    secure: process.env.NODE_ENV === 'production', // Set to true in prod (HTTPS)
    sameSite: 'lax', // Mitigates CSRF while supporting local cross-port operations
  };

  res
    .status(statusCode)
    .cookie('refreshToken', refreshToken, cookieOptions)
    .json({
      success: true,
      accessToken,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        reputation: user.reputation,
      },
    });
};

// @desc    Register User
// @route   POST /api/auth/register
// @access  Public
export const registerUser = async (req, res, next) => {
  try {
    const { username, email, password, role } = req.body;

    // 1. Basic validation
    if (!username || !email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Please provide all required fields: username, email, password',
      });
    }

    // 2. Check if user already exists
    const userExists = await User.findOne({ $or: [{ email }, { username }] });
    if (userExists) {
      return res.status(400).json({
        success: false,
        error: 'A user with that email or username already exists',
      });
    }

    // 3. Create user (password will be hashed in the Mongoose pre-save hook)
    const user = await User.create({
      username,
      email,
      password,
      role, // Default role logic is handled in the Schema (freelancer)
    });

    // 4. Send back token response
    sendTokenResponse(user, 201, res);
  } catch (error) {
    next(error);
  }
};

// @desc    Login User
// @route   POST /api/auth/login
// @access  Public
export const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // 1. Basic validation
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Please provide both email and password',
      });
    }

    // 2. Find user & explicitly select password field (which is excluded by default)
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Invalid credentials',
      });
    }

    // 3. Check if password matches
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        error: 'Invalid credentials',
      });
    }

    // 4. Send back token response
    sendTokenResponse(user, 200, res);
  } catch (error) {
    next(error);
  }
};

// @desc    Refresh Access Token
// @route   POST /api/auth/refresh
// @access  Public (Relies on HttpOnly refresh token cookie)
export const refreshToken = async (req, res, next) => {
  try {
    const token = req.cookies.refreshToken;

    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Not authorized. Refresh token is missing.',
      });
    }

    // Verify token using refresh secret
    const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);

    // Find the user associated with decoded token id
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Not authorized. The user session is no longer active.',
      });
    }

    // Generate new access token
    const accessToken = generateAccessToken(user._id);

    res.status(200).json({
      success: true,
      accessToken,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        reputation: user.reputation,
      },
    });
  } catch (error) {
    console.error('Refresh Token Error:', error.message);
    return res.status(401).json({
      success: false,
      error: 'Not authorized. Refresh token has expired or is invalid.',
    });
  }
};

// @desc    Logout User / Clear Cookie
// @route   POST /api/auth/logout
// @access  Public
export const logoutUser = async (req, res, next) => {
  try {
    const cookieOptions = {
      httpOnly: true,
      expires: new Date(0), // Set expiry in the past to prompt immediate deletion
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
    };

    res
      .status(200)
      .cookie('refreshToken', '', cookieOptions)
      .json({
        success: true,
        message: 'Logged out successfully.',
      });
  } catch (error) {
    next(error);
  }
};


// @desc    Get Current Logged In User Profile
// @route   GET /api/auth/me
// @access  Private (Requires protect middleware)
export const getMe = async (req, res, next) => {
  try {
    // req.user has already been set by the 'protect' middleware
    res.status(200).json({
      success: true,
      data: req.user,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get All Registered Users
// @route   GET /api/auth/users
// @access  Private
export const getUsers = async (req, res, next) => {
  try {
    const users = await User.find({}).select('username email role reputation');
    res.status(200).json({
      success: true,
      data: users,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update User Role (Developer/Grading switch utility)
// @route   PUT /api/auth/role
// @access  Private
export const updateRole = async (req, res, next) => {
  try {
    // Restrict to development mode only
    if (process.env.NODE_ENV !== 'development') {
      return res.status(403).json({
        success: false,
        error: 'Role switching is disabled in production environments.',
      });
    }

    // Only allow Admin users to switch roles in development
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        error: 'Only administrators are authorized to switch roles.',
      });
    }

    const { role } = req.body;
    if (!['client', 'freelancer', 'juror', 'admin'].includes(role)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid role selection',
      });
    }

    req.user.role = role;
    await req.user.save();
    
    sendTokenResponse(req.user, 200, res);
  } catch (error) {
    next(error);
  }
};


