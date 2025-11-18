import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import session from 'express-session';
import apiRoutes from './routes/index.js';
import userRoutes from './routes/userRoutes.js';
import exampleRoutes from './routes/exampleRoutes.js';
import authRoutes from './routes/authRoutes.js';
import { errorHandler } from './middleware/errorHandler.js';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet()); // Security headers
app.use(
  cors({
    origin: (_origin, callback) => {
      // Allow all origins in development
      callback(null, true);
    },
    credentials: true, // Allow cookies
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['set-cookie'],
  }) // Enable CORS
);
app.use(morgan('combined')); // Logging
app.use(express.json({ limit: '10mb' })); // Parse JSON bodies
app.use(express.urlencoded({ extended: true })); // Parse URL-encoded bodies

// Session middleware - MUST be before routes
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'your-secret-key-change-in-production',
    resave: false, // Don't save session if unmodified
    saveUninitialized: true, // Create session for all requests (needed for debugging)
    cookie: {
      secure: false, // Set to true in production with HTTPS
      httpOnly: false, // Set to false for debugging (can see cookie in browser)
      sameSite: 'lax', // Lax for same-site requests
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
    },
    name: 'connect.sid', // Use default session cookie name for compatibility
  })
);

// Debug middleware to log session info
app.use((req, _res, next) => {
  console.log('📋 Session Debug:', {
    sessionID: req.sessionID,
    hasSession: !!req.session,
    sessionData: req.session,
    cookies: req.headers.cookie,
  });
  next();
});

// Serve test UI
app.use('/test-ui', express.static('test-ui'));

// API routes
app.use('/api', apiRoutes);
app.use('/api/users', userRoutes);
app.use('/api/example', exampleRoutes);
app.use('/api/auth', authRoutes);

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
