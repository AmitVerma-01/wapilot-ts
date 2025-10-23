import { Response } from 'express';
import { ApiResponse } from '../types/index.js';

/**
 * Send success response
 */
export const sendSuccess = <T>(
  res: Response,
  data: T,
  message = 'Success',
  statusCode = 200
): Response => {
  const response: ApiResponse<T> = {
    success: true,
    data,
    message,
  };
  return res.status(statusCode).json(response);
};

/**
 * Send error response
 */
export const sendError = (
  res: Response,
  error: string,
  message?: string,
  statusCode = 500
): Response => {
  const response: ApiResponse = {
    success: false,
    error,
    message,
  };
  return res.status(statusCode).json(response);
};

/**
 * Send validation error response
 */
export const sendValidationError = (
  res: Response,
  errors: string[] | string,
  message = 'Validation failed'
): Response => {
  const response: ApiResponse = {
    success: false,
    error: 'Validation Error',
    message,
    data: Array.isArray(errors) ? errors : [errors],
  };
  return res.status(400).json(response);
};

/**
 * Send not found response
 */
export const sendNotFound = (res: Response, resource = 'Resource', message?: string): Response => {
  const response: ApiResponse = {
    success: false,
    error: 'Not Found',
    message: message || `${resource} not found`,
  };
  return res.status(404).json(response);
};

/**
 * Send unauthorized response
 */
export const sendUnauthorized = (res: Response, message = 'Unauthorized access'): Response => {
  const response: ApiResponse = {
    success: false,
    error: 'Unauthorized',
    message,
  };
  return res.status(401).json(response);
};

/**
 * Send forbidden response
 */
export const sendForbidden = (res: Response, message = 'Access forbidden'): Response => {
  const response: ApiResponse = {
    success: false,
    error: 'Forbidden',
    message,
  };
  return res.status(403).json(response);
};
