/**
 * Authentication Controller
 * Handles user authentication endpoints
 */

import { registerUser, loginUser, getAllUsers } from '../services/authService.js';
import { asyncHandler, sendError } from '../utils/errorHandler.js';
import logger from '../config/logger.js';

/**
 * POST /auth/register
 * Register new user
 */
export const register = asyncHandler(async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await registerUser(email, password);

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      user
    });

    logger.info(`User registration successful: ${email}`);
  } catch (error) {
    logger.error(`Registration error: ${error.message}`);
    sendError(res, 400, error.message);
  }
});

/**
 * POST /auth/login
 * Login user
 */
export const login = asyncHandler(async (req, res) => {
  try {
    const { email, password } = req.body;

    const result = await loginUser(email, password);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      user: result.user,
      token: result.token
    });

    logger.info(`User login successful: ${email}`);
  } catch (error) {
    logger.error(`Login error: ${error.message}`);
    sendError(res, 401, error.message);
  }
});

/**
 * GET /auth/me
 * Get current user profile
 */
export const getCurrentUser = asyncHandler(async (req, res) => {
  try {
    res.status(200).json({
      success: true,
      user: req.userInfo
    });
  } catch (error) {
    logger.error(`Get current user error: ${error.message}`);
    sendError(res, 500, 'Error fetching user profile');
  }
});

/**
 * GET /auth/users
 * Get all users (admin only)
 */
export const getAllUsersList = asyncHandler(async (req, res) => {
  try {
    const users = getAllUsers();

    res.status(200).json({
      success: true,
      count: users.length,
      users
    });
  } catch (error) {
    logger.error(`Get users error: ${error.message}`);
    sendError(res, 500, 'Error fetching users');
  }
});

export default {
  register,
  login,
  getCurrentUser,
  getAllUsersList
};
