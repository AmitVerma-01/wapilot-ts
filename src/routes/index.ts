import { Router } from 'express';

import { sendSuccess, sendError } from '../utils/response.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = Router();

// Health check endpoint
router.get(
  '/health',
  asyncHandler(async (_req, res) => {
    const healthData = {
      status: 'OK',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      version: process.version,
    };

    return sendSuccess(res, healthData, 'Health check successful');
  })
);

// Hello endpoint
router.get(
  '/hello',
  asyncHandler(async (_req, res) => {
    const helloData = {
      message: 'Hello from Express TypeScript backend!',
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
    };

    return sendSuccess(res, helloData, 'Hello endpoint accessed successfully');
  })
);

// Example async endpoint that might throw an error
router.get(
  '/test-error',
  asyncHandler(async (_req, res) => {
    // Simulate an async operation that might fail
    const shouldFail = Math.random() > 0.5;

    if (shouldFail) {
      throw new Error('This is a test error to demonstrate error handling');
    }

    return sendSuccess(res, { success: true }, 'Test completed successfully');
  })
);

// Example endpoint demonstrating response utilities
router.get(
  '/demo-responses',
  asyncHandler(async (req, res) => {
    const { type } = req.query;

    switch (type) {
      case 'error':
        return sendError(res, 'Demo Error', 'This is a demo error response', 400);
      case 'not-found':
        return sendError(res, 'Not Found', 'Demo resource not found', 404);
      case 'success':
      default:
        return sendSuccess(
          res,
          { demo: true, type: type || 'success' },
          'Demo response generated successfully'
        );
    }
  })
);

export default router;
