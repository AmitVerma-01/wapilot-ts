import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import apiRoutes from './routes/index.js';
import userRoutes from './routes/userRoutes.js';
import exampleRoutes from './routes/exampleRoutes.js';
import { errorHandler } from './middleware/errorHandler.js';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet()); // Security headers
app.use(cors()); // Enable CORS
app.use(morgan('combined')); // Logging
app.use(express.json({ limit: '10mb' })); // Parse JSON bodies
app.use(express.urlencoded({ extended: true })); // Parse URL-encoded bodies

// API routes
app.use('/api', apiRoutes);
app.use('/api/users', userRoutes);
app.use('/api/example', exampleRoutes);

// Root endpoint
app.get('/', (_req, res) => {
  res.json({
    message: 'Express TypeScript Backend API',
    version: '1.0.0',
    endpoints: {
      health: '/api/health',
      hello: '/api/hello',
      testError: '/api/test-error',
      demoResponses: '/api/demo-responses',
      users: '/api/users',
      exampleWithValidation: '/api/example/users',
    },
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Route not found',
    path: req.originalUrl,
  });
});

// Error handler
app.use(errorHandler);

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/api/health`);
  console.log(`👋 Hello endpoint: http://localhost:${PORT}/api/hello`);
  console.log(`👥 Users API: http://localhost:${PORT}/api/users`);
  console.log(`🧪 Test error: http://localhost:${PORT}/api/test-error`);
});

export default app;
