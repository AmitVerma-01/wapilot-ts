import { Router } from 'express';
import { AuthController } from '../controllers/AuthController.js';
import asyncHandler from '../utils/asyncHandler.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();
const authController = new AuthController();

// Login routes
router.get(
  '/login',
  asyncHandler(async (req, res) => {
    await authController.showLoginForm(req, res);
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    await authController.login(req, res);
  })
);

// Two-factor authentication routes
router.get(
  '/tfa',
  asyncHandler(async (req, res) => {
    await authController.showTfaForm(req, res);
  })
);

router.post(
  '/tfa',
  asyncHandler(async (req, res) => {
    await authController.tfaVerify(req, res);
  })
);

router.post(
  '/tfa/resend',
  asyncHandler(async (req, res) => {
    await authController.tfaResend(req, res);
  })
);

// Registration routes
router.get(
  '/register',
  asyncHandler(async (req, res) => {
    await authController.showRegistrationForm(req, res);
  })
);

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    await authController.handleRegistration(req, res);
  })
);

// Email verification routes
router.post(
  '/verify-email',
  asyncHandler(async (req, res) => {
    await authController.verifyEmail(req, res);
  })
);

router.post(
  '/verify-email/resend',
  asyncHandler(async (req, res) => {
    await authController.resendVerificationCode(req, res);
  })
);

// Logout route (requires authentication)
router.post(
  '/logout',
  requireAuth,
  asyncHandler(async (req, res) => {
    await authController.logout(req, res);
  })
);

export default router;
