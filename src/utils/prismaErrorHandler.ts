import {
  PrismaClientKnownRequestError,
  PrismaClientValidationError,
  PrismaClientInitializationError,
  PrismaClientRustPanicError,
  PrismaClientUnknownRequestError,
} from '@prisma/client/runtime/library';

export interface PrismaErrorInfo {
  statusCode: number;
  message: string;
  error: string;
}

/**
 * Handle Prisma errors and return appropriate HTTP status codes and messages
 */
export const handlePrismaError = (error: unknown): PrismaErrorInfo => {
  // Handle Prisma Client Known Request Errors
  if (error instanceof PrismaClientKnownRequestError) {
    switch (error.code) {
      case 'P2000':
        return {
          statusCode: 400,
          error: 'Bad Request',
          message: 'The provided value is too long for the field',
        };
      case 'P2001':
        return {
          statusCode: 404,
          error: 'Not Found',
          message: 'Record not found',
        };
      case 'P2002':
        return {
          statusCode: 409,
          error: 'Conflict',
          message: `Unique constraint violation: ${error.meta?.target || 'field'}`,
        };
      case 'P2003':
        return {
          statusCode: 400,
          error: 'Bad Request',
          message: 'Foreign key constraint violation',
        };
      case 'P2004':
        return {
          statusCode: 400,
          error: 'Bad Request',
          message: 'Constraint violation',
        };
      case 'P2005':
        return {
          statusCode: 400,
          error: 'Bad Request',
          message: 'Invalid value for field',
        };
      case 'P2006':
        return {
          statusCode: 400,
          error: 'Bad Request',
          message: 'Invalid value provided',
        };
      case 'P2007':
        return {
          statusCode: 400,
          error: 'Bad Request',
          message: 'Data validation error',
        };
      case 'P2008':
        return {
          statusCode: 400,
          error: 'Bad Request',
          message: 'Failed to parse query',
        };
      case 'P2009':
        return {
          statusCode: 400,
          error: 'Bad Request',
          message: 'Failed to validate query',
        };
      case 'P2010':
        return {
          statusCode: 500,
          error: 'Internal Server Error',
          message: 'Raw query failed',
        };
      case 'P2011':
        return {
          statusCode: 400,
          error: 'Bad Request',
          message: 'Null constraint violation',
        };
      case 'P2012':
        return {
          statusCode: 400,
          error: 'Bad Request',
          message: 'Missing required value',
        };
      case 'P2013':
        return {
          statusCode: 400,
          error: 'Bad Request',
          message: 'Missing required argument',
        };
      case 'P2014':
        return {
          statusCode: 400,
          error: 'Bad Request',
          message: 'Relation violation',
        };
      case 'P2015':
        return {
          statusCode: 404,
          error: 'Not Found',
          message: 'Related record not found',
        };
      case 'P2016':
        return {
          statusCode: 400,
          error: 'Bad Request',
          message: 'Query interpretation error',
        };
      case 'P2017':
        return {
          statusCode: 400,
          error: 'Bad Request',
          message: 'Records not connected',
        };
      case 'P2018':
        return {
          statusCode: 400,
          error: 'Bad Request',
          message: 'Required connected records not found',
        };
      case 'P2019':
        return {
          statusCode: 400,
          error: 'Bad Request',
          message: 'Input error',
        };
      case 'P2020':
        return {
          statusCode: 400,
          error: 'Bad Request',
          message: 'Value out of range',
        };
      case 'P2021':
        return {
          statusCode: 404,
          error: 'Not Found',
          message: 'Table does not exist',
        };
      case 'P2022':
        return {
          statusCode: 404,
          error: 'Not Found',
          message: 'Column does not exist',
        };
      case 'P2025':
        return {
          statusCode: 404,
          error: 'Not Found',
          message: 'Record to delete does not exist',
        };
      default:
        return {
          statusCode: 400,
          error: 'Bad Request',
          message: error.message || 'Database operation failed',
        };
    }
  }

  // Handle Prisma Client Validation Errors
  if (error instanceof PrismaClientValidationError) {
    return {
      statusCode: 400,
      error: 'Validation Error',
      message: 'Invalid data provided',
    };
  }

  // Handle Prisma Client Initialization Errors
  if (error instanceof PrismaClientInitializationError) {
    return {
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'Database connection failed',
    };
  }

  // Handle Prisma Client Rust Panic Errors
  if (error instanceof PrismaClientRustPanicError) {
    return {
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'Database engine error',
    };
  }

  // Handle Prisma Client Unknown Request Errors
  if (error instanceof PrismaClientUnknownRequestError) {
    return {
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'Unknown database error',
    };
  }

  // Default error handling
  return {
    statusCode: 500,
    error: 'Internal Server Error',
    message: 'An unexpected error occurred',
  };
};
