// Export all utilities from a single file for easier imports
export { default as asyncHandler } from './asyncHandler.js';
export {
  sendResponse,
  sendSuccess,
  sendError,
  sendValidationError,
  sendNotFound,
  sendUnauthorized,
  sendForbidden,
  sendCreated,
  sendNoContent,
  type ApiResponseStructure,
} from './ApiResponse.js';
export { formatError, handlePrismaError, type PrismaErrorResponse } from './helper.js';

// Legacy exports for backward compatibility
export {
  sendSuccess as sendSuccessLegacy,
  sendError as sendErrorLegacy,
  sendValidationError as sendValidationErrorLegacy,
  sendNotFound as sendNotFoundLegacy,
  sendUnauthorized as sendUnauthorizedLegacy,
  sendForbidden as sendForbiddenLegacy,
} from './response.js';
export {
  handlePrismaError as handlePrismaErrorLegacy,
  type PrismaErrorInfo,
} from './prismaErrorHandler.js';
