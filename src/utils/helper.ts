import { ZodError } from 'zod';
import {
  PrismaClientKnownRequestError,
  PrismaClientUnknownRequestError,
  PrismaClientRustPanicError,
  PrismaClientInitializationError,
  PrismaClientValidationError,
} from '@prisma/client/runtime/library';

export interface PrismaErrorResponse {
  statusCode: number;
  message: string;
  details?: any[];
}

/**
 * Format Zod validation errors into a readable format
 */
export const formatError = (error: ZodError) => {
  return error.issues.map((err: any) => ({
    field: err.path.join('.'),
    message: err.message,
    code: err.code,
    received: err.received || undefined,
    expected: err.expected || undefined,
  }));
};

/**
 * Enhanced Prisma error handler with detailed error information
 */
export const handlePrismaError = (error: unknown): PrismaErrorResponse => {
  // Handle Prisma Client Known Request Errors
  if (error instanceof PrismaClientKnownRequestError) {
    const { code, message, meta } = error;

    switch (code) {
      case 'P2000':
        return {
          statusCode: 400,
          message: 'Input value is too long for the field',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2001':
        return {
          statusCode: 404,
          message: 'Record not found',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2002': {
        const target = meta?.target as string[] | undefined;
        const field = target ? target.join(', ') : 'field';
        return {
          statusCode: 409,
          message: `Duplicate value for ${field}. This ${field} already exists.`,
          details: [{ code, field, meta, originalMessage: message }],
        };
      }

      case 'P2003':
        return {
          statusCode: 400,
          message: 'Foreign key constraint violation',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2004':
        return {
          statusCode: 400,
          message: 'Database constraint violation',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2005':
        return {
          statusCode: 400,
          message: 'Invalid value for field type',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2006':
        return {
          statusCode: 400,
          message: 'Invalid value provided for field',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2007':
        return {
          statusCode: 400,
          message: 'Data validation error',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2008':
        return {
          statusCode: 400,
          message: 'Failed to parse query',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2009':
        return {
          statusCode: 400,
          message: 'Failed to validate query',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2010':
        return {
          statusCode: 500,
          message: 'Raw query execution failed',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2011':
        return {
          statusCode: 400,
          message: 'Null constraint violation',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2012':
        return {
          statusCode: 400,
          message: 'Missing required value',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2013':
        return {
          statusCode: 400,
          message: 'Missing required argument for field',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2014':
        return {
          statusCode: 400,
          message: 'Required relation violation',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2015':
        return {
          statusCode: 404,
          message: 'Related record not found',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2016':
        return {
          statusCode: 400,
          message: 'Query interpretation error',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2017':
        return {
          statusCode: 400,
          message: 'Records are not connected',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2018':
        return {
          statusCode: 400,
          message: 'Required connected records not found',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2019':
        return {
          statusCode: 400,
          message: 'Input error',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2020':
        return {
          statusCode: 400,
          message: 'Value out of range for field type',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2021':
        return {
          statusCode: 500,
          message: 'Table does not exist in database',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2022':
        return {
          statusCode: 500,
          message: 'Column does not exist in database',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2025':
        return {
          statusCode: 404,
          message: 'Record to delete does not exist',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2026':
        return {
          statusCode: 500,
          message: 'Database server error',
          details: [{ code, meta, originalMessage: message }],
        };

      case 'P2027':
        return {
          statusCode: 500,
          message: 'Multiple database errors occurred',
          details: [{ code, meta, originalMessage: message }],
        };

      default:
        return {
          statusCode: 400,
          message: 'Database operation failed',
          details: [{ code, meta, originalMessage: message }],
        };
    }
  }

  // Handle Prisma Client Validation Errors
  if (error instanceof PrismaClientValidationError) {
    return {
      statusCode: 400,
      message: 'Invalid data provided to database',
      details: [{ type: 'PrismaClientValidationError', originalMessage: error.message }],
    };
  }

  // Handle Prisma Client Initialization Errors
  if (error instanceof PrismaClientInitializationError) {
    return {
      statusCode: 500,
      message: 'Database connection failed',
      details: [{ type: 'PrismaClientInitializationError', originalMessage: error.message }],
    };
  }

  // Handle Prisma Client Rust Panic Errors
  if (error instanceof PrismaClientRustPanicError) {
    return {
      statusCode: 500,
      message: 'Database engine encountered an error',
      details: [{ type: 'PrismaClientRustPanicError', originalMessage: error.message }],
    };
  }

  // Handle Prisma Client Unknown Request Errors
  if (error instanceof PrismaClientUnknownRequestError) {
    return {
      statusCode: 500,
      message: 'Unknown database error occurred',
      details: [{ type: 'PrismaClientUnknownRequestError', originalMessage: error.message }],
    };
  }

  // Default error handling
  return {
    statusCode: 500,
    message: 'An unexpected database error occurred',
    details: [{ type: 'Unknown', originalMessage: String(error) }],
  };
};
