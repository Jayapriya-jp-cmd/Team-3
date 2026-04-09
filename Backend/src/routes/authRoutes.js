/**
 * Authentication Routes
 */

import express from 'express';
import { register, login, getCurrentUser, getAllUsersList } from '../controllers/authController.js';
import { validateLoginRequest, validateRegisterRequest } from '../middlewares/validationMiddleware.js';
import { authMiddleware, adminMiddleware } from '../middlewares/authMiddleware.js';

const router = express.Router();

/**
 * POST /auth/register
 * Register new user
 */
router.post('/register', validateRegisterRequest, register);

/**
 * POST /auth/login
 * Login user
 */
router.post('/login', validateLoginRequest, login);

/**
 * GET /auth/me
 * Get current user profile (requires authentication)
 */
router.get('/me', authMiddleware, getCurrentUser);

/**
 * GET /auth/users
 * Get all users (admin only)
 */
router.get('/users', authMiddleware, adminMiddleware, getAllUsersList);

export default router;
