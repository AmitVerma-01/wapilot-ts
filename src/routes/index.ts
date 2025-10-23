import { Router } from 'express';
import { ApiResponse } from '../types/index.js';

const router = Router();

// Health check endpoint
router.get('/health', (_req, res) => {
  const response: ApiResponse = {
    success: true,
    data: {
      status: 'OK',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    },
  };
  res.json(response);
});

// Hello endpoint
router.get('/hello', (_req, res) => {
  const response: ApiResponse = {
    success: true,
    data: {
      message: 'Hello from Express TypeScript backend!',
      timestamp: new Date().toISOString(),
    },
  };
  res.json(response);
});

export default router;
