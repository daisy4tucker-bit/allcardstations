import { Router } from 'express';
import * as authController from '../controllers/authController.js';
import { authenticateUser } from '../middleware/authMiddleware.js';
import { validateRegistration, validateLogin } from '../middleware/validationMiddleware.js';
import { createRateLimiter } from '../middleware/rateLimit.js';

const router = Router();

const authRateLimit = createRateLimiter({
  keyPrefix: 'auth',
  windowMs: 15 * 60 * 1000,
  maxRequests: 30,
  message: 'Too many authentication attempts. Please wait a few minutes and try again.',
});

// POST /api/auth/register
router.post('/register', authRateLimit, validateRegistration, authController.register);

// POST /api/auth/login
router.post('/login', authRateLimit, validateLogin, authController.login);

// POST /api/auth/logout
router.post('/logout', authController.logout);

// GET /api/auth/me
router.get('/me', authenticateUser, authController.getMe);

export default router;
