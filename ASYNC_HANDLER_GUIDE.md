# Async Handler and Response Utilities Guide

This guide shows how to use the async handler and response utilities in your Express TypeScript backend.

## Overview

The project includes several utilities to handle async operations and standardize API responses:

- **asyncHandler**: Wraps async controller functions to catch errors automatically
- **Response utilities**: Standardized response functions for success, error, validation, etc.
- **Prisma error handler**: Automatically handles Prisma-specific errors

## Usage Examples

### Basic Controller with Async Handler

```typescript
import { asyncHandler, sendSuccess, sendError } from '../utils/index.js';

export const getUsers = asyncHandler(async (req, res) => {
  try {
    const users = await prisma.user.findMany();
    return sendSuccess(res, users, 'Users retrieved successfully');
  } catch (error) {
    return sendError(res, 'Failed to fetch users');
  }
});
```

### With Prisma (Automatic Error Handling)

```typescript
export const createUser = asyncHandler(async (req, res) => {
  const { name, email } = req.body;

  // Prisma errors are automatically caught and handled by the error middleware
  const user = await prisma.user.create({
    data: { name, email },
  });

  return sendSuccess(res, user, 'User created successfully', 201);
});
```

### Validation with Zod

```typescript
import { z } from 'zod';
import { sendValidationError } from '../utils/index.js';

const createUserSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email format'),
});

export const createUser = asyncHandler(async (req, res) => {
  const validation = createUserSchema.safeParse(req.body);

  if (!validation.success) {
    const errors = validation.error.errors.map(err => err.message);
    return sendValidationError(res, errors);
  }

  const user = await prisma.user.create({
    data: validation.data,
  });

  return sendSuccess(res, user, 'User created successfully', 201);
});
```

## Response Utilities

### Success Response

```typescript
sendSuccess(res, data, message?, statusCode?)
// Returns: { success: true, data, message }
```

### Error Response

```typescript
sendError(res, error, message?, statusCode?)
// Returns: { success: false, error, message }
```

### Validation Error

```typescript
sendValidationError(res, errors, message?)
// Returns: { success: false, error: 'Validation Error', message, data: errors }
```

### Not Found

```typescript
sendNotFound(res, resource?, message?)
// Returns: { success: false, error: 'Not Found', message }
```

## Prisma Error Handling

The error handler middleware automatically catches and handles Prisma errors:

- **P2002**: Unique constraint violation → 409 Conflict
- **P2001**: Record not found → 404 Not Found
- **P2025**: Record to delete does not exist → 404 Not Found
- And many more...

## Setting up Prisma

1. Initialize Prisma:

```bash
bunx prisma init
```

2. Define your schema in `prisma/schema.prisma`:

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id        Int      @id @default(autoincrement())
  name      String
  email     String   @unique
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

3. Generate the client:

```bash
bunx prisma generate
```

4. Run migrations:

```bash
bunx prisma migrate dev
```

5. Uncomment the Prisma code in the controllers and start using it!

## Benefits

- **Automatic error handling**: No need to wrap every async function in try-catch
- **Consistent responses**: All API responses follow the same structure
- **Prisma integration**: Automatic handling of database errors with appropriate HTTP status codes
- **Type safety**: Full TypeScript support with proper typing
- **Clean code**: Controllers focus on business logic, not error handling boilerplate
