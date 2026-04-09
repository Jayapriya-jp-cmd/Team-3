/**
 * Authentication Service
 * Handles user authentication, JWT, and password hashing
 */

import bcryptjs from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../config/database.js';
import { validateEmail, validatePassword } from '../utils/validators.js';
import { generateUserId, formatDate } from '../utils/helpers.js';
import logger from '../config/logger.js';

const JWT_SECRET = process.env.JWT_SECRET || 'Cappriciosec@2026';
const JWT_EXPIRE = process.env.JWT_EXPIRE || '7d';

/**
 * Hash password using bcryptjs
 * @param {string} password - Plain text password
 * @returns {Promise<string>} - Hashed password
 */
export async function hashPassword(password) {
  try {
    const salt = await bcryptjs.genSalt(10);
    return await bcryptjs.hash(password, salt);
  } catch (error) {
    logger.error('Password hashing error:', error.message);
    throw error;
  }
}

/**
 * Compare password with hash
 * @param {string} password - Plain text password
 * @param {string} hash - Hashed password
 * @returns {Promise<boolean>} - True if match
 */
export async function comparePassword(password, hash) {
  try {
    return await bcryptjs.compare(password, hash);
  } catch (error) {
    logger.error('Password comparison error:', error.message);
    return false;
  }
}

/**
 * Sign JWT token
 * @param {Object} payload - JWT payload
 * @returns {string} - JWT token
 */
export function signToken(payload) {
  try {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRE });
  } catch (error) {
    logger.error('JWT signing error:', error.message);
    throw error;
  }
}

/**
 * Verify JWT token
 * @param {string} token - JWT token
 * @returns {Object|null} - Decoded token or null
 */
export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    logger.error('JWT verification error:', error.message);
    return null;
  }
}

/**
 * Register new user
 * @param {string} email - User email
 * @param {string} password - User password
 * @returns {Promise<Object>} - User object
 */
export async function registerUser(email, password) {
  try {
    // Validate email
    if (!validateEmail(email)) {
      throw new Error('Invalid email format');
    }

    // Validate password
    const passwordValidation = validatePassword(password);
    if (!passwordValidation.isValid) {
      throw new Error(passwordValidation.message);
    }

    // Check if user exists
    const existingUser = db.data.users.find((u) => u.email === email);
    if (existingUser) {
      throw new Error('User already exists');
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Create user
    const newUser = {
      id: generateUserId(),
      email,
      password: hashedPassword,
      createdAt: formatDate(),
      role: 'user'
    };

    db.data.users.push(newUser);
    await db.write();

    logger.info(`User registered: ${email}`);

    // Return user without password
    const { password: _, ...userWithoutPassword } = newUser;
    return userWithoutPassword;
  } catch (error) {
    logger.error('User registration error:', error.message);
    throw error;
  }
}

/**
 * Login user
 * @param {string} email - User email
 * @param {string} password - User password
 * @returns {Promise<Object>} - User and token
 */
export async function loginUser(email, password) {
  try {
    const user = db.data.users.find((u) => u.email === email);

    if (!user) {
      throw new Error('Invalid credentials');
    }

    const isPasswordValid = await comparePassword(password, user.password);
    if (!isPasswordValid) {
      throw new Error('Invalid credentials');
    }

    // Create JWT token
    const token = signToken({
      id: user.id,
      email: user.email,
      role: user.role
    });

    logger.info(`User logged in: ${email}`);

    const { password: _, ...userWithoutPassword } = user;
    return {
      user: userWithoutPassword,
      token
    };
  } catch (error) {
    logger.error('User login error:', error.message);
    throw error;
  }
}

/**
 * Get user by ID
 * @param {string} userId - User ID
 * @returns {Object|null} - User object
 */
export function getUserById(userId) {
  const user = db.data.users.find((u) => u.id === userId);
  if (user) {
    const { password: _, ...userWithoutPassword } = user;
    return userWithoutPassword;
  }
  return null;
}

/**
 * Get all users (admin only)
 * @returns {Array} - Array of users without passwords
 */
export function getAllUsers() {
  return db.data.users.map((user) => {
    const { password: _, ...userWithoutPassword } = user;
    return userWithoutPassword;
  });
}

export default {
  hashPassword,
  comparePassword,
  signToken,
  verifyToken,
  registerUser,
  loginUser,
  getUserById,
  getAllUsers
};
