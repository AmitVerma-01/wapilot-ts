/* eslint-disable @typescript-eslint/no-explicit-any */
import { Response } from 'express';

export interface ApiResponseStructure<T = any> {
  success: boolean;
  statusCode: number;
  message: string;
  data?: T;
  errors?: any[];
  timestamp: string;
  path?: string;
}

/**
 * Standardized API response function
 * @param res - Express Response object
 * @param statusCode - HTTP status code
 * @param data - Response data (optional)
 * @param message - Response message
 * @param errors - Error details (optional)
 * @param path - Request path (optional)
 */
export const sendResponse = <T = any>(
  res: Response,
  statusCode: number,
  data: T | null = null,
  message: string,
  errors?: any[],
  path?: string
): Response => {
  const response: ApiResponseStructure<T> = {
    success: statusCode < 400,
    statusCode,
    message,
    timestamp: new Date().toISOString(),
  };

  if (data !== null) {
    response.data = data;
  }

  if (errors && errors.length > 0) {
    response.errors = errors;
  }

  if (path) {
    response.path = path;
  }

  return res.status(statusCode).json(response);
};

/**
 * Send success response
 */
export const sendSuccess = <T>(
  res: Response,
  data: T,
  message = 'Success',
  statusCode = 200
): Response => {
  return sendResponse(res, statusCode, data, message);
};

/**
 * Send error response
 */
export const sendError = (
  res: Response,
  message: string,
  statusCode = 500,
  errors?: any[]
): Response => {
  return sendResponse(res, statusCode, null, message, errors);
};

/**
 * Send validation error response
 */
export const sendValidationError = (
  res: Response,
  errors: any[],
  message = 'Validation failed'
): Response => {
  return sendResponse(res, 422, null, message, errors);
};

/**
 * Send not found response
 */
export const sendNotFound = (res: Response, message = 'Resource not found'): Response => {
  return sendResponse(res, 404, null, message);
};

/**
 * Send unauthorized response
 */
export const sendUnauthorized = (res: Response, message = 'Unauthorized access'): Response => {
  return sendResponse(res, 401, null, message);
};

/**
 * Send forbidden response
 */
export const sendForbidden = (res: Response, message = 'Access forbidden'): Response => {
  return sendResponse(res, 403, null, message);
};

/**
 * Send created response
 */
export const sendCreated = <T>(
  res: Response,
  data: T,
  message = 'Resource created successfully'
): Response => {
  return sendResponse(res, 201, data, message);
};

/**
 * Send no content response
 */
export const sendNoContent = (res: Response): Response => {
  return res.status(204).send();
};

class ApiResponse {
  statusCode: number;
  data: any;
  message: string;
  success: boolean;
  errors: any[];

  constructor(
    statusCode: number,
    data: any = null,
    message: string = 'Success',
    errors: any[] = []
  ) {
    this.statusCode = statusCode;
    this.data = data;
    this.message = message;
    this.success = statusCode < 400;
    this.errors = errors;
  }
}

export const sendApiResponse = (
  res: any,
  status: number,
  data: any = null,
  message: string = '',
  errors: any[] = []
) => {
  return res.status(status).json(new ApiResponse(status, data, message, errors));
};
export { ApiResponse };
