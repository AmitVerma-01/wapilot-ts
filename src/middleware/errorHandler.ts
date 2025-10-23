import { Request, Response, NextFunction } from 'express';
import { ErrorResponse } from '../types/index.js';
import { handlePrismaError } from '../utils/prismaErrorHandler.js';
import {
  PrismaClientKnownRequestError,
  PrismaClientValidationError,
  PrismaClientInitializationError,
  PrismaClientRustPanicError,
  PrismaClientUnknownRequestError,
} from '@prisma/client/runtime/library';

export const errorHandler = (
  err: Error,
  req: Request,
  res: Response<ErrorResponse>,
  _next: NextFunction
) => {
  console.error('Error:', err);

  const isDevelopment = process.env.NODE_ENV === 'development';

  // Handle Prisma errors
  if (
    err instanceof PrismaClientKnownRequestError ||
    err instanceof PrismaClientValidationError ||
    err instanceof PrismaClientInitializationError ||
    err instanceof PrismaClientRustPanicError ||
    err instanceof PrismaClientUnknownRequestError
  ) {
    const prismaError = handlePrismaError(err);
    return res.status(prismaError.statusCode).json({
      error: prismaError.error,
      message: prismaError.message,
      path: req.originalUrl,
    });
  }

  // Handle validation errors (like Zod)
  if (err.name === 'ZodError') {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'Invalid input data',
      path: req.originalUrl,
    });
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid token',
      path: req.originalUrl,
    });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Token expired',
      path: req.originalUrl,
    });
  }

  // Default error handling
  return res.status(500).json({
    error: 'Internal Server Error',
    message: isDevelopment ? err.message : 'Something went wrong',
    path: req.originalUrl,
  });
};
