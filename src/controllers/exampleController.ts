import { Request, Response } from 'express';
import { z } from 'zod';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../utils/ApiResponse.js';

// Validation schemas
const createUserSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name must be less than 100 characters'),
  email: z
    .string()
    .email('Invalid email format')
    .max(255, 'Email must be less than 255 characters'),
  age: z
    .number()
    .int('Age must be an integer')
    .min(0, 'Age must be positive')
    .max(150, 'Age must be realistic')
    .optional(),
  role: z.enum(['user', 'admin', 'moderator']).default('user'),
});

const updateUserSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(100, 'Name must be less than 100 characters')
    .optional(),
  email: z
    .string()
    .email('Invalid email format')
    .max(255, 'Email must be less than 255 characters')
    .optional(),
  age: z
    .number()
    .int('Age must be an integer')
    .min(0, 'Age must be positive')
    .max(150, 'Age must be realistic')
    .optional(),
  role: z.enum(['user', 'admin', 'moderator']).optional(),
});

const getUserByIdSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid number'),
});

// Controllers with automatic Zod validation
export const createUser = asyncHandler(async (req: Request, res: Response) => {
  // Zod validation will be automatically handled by asyncHandler
  const validatedData = createUserSchema.parse(req.body);

  // Simulate database operation
  const user = {
    id: Math.floor(Math.random() * 1000),
    ...validatedData,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  // Example with Prisma (uncomment when Prisma is set up)
  // const user = await prisma.user.create({
  //   data: validatedData,
  // });

  return sendCreated(res, user, 'User created successfully');
});

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  // Validate params
  const { id } = getUserByIdSchema.parse(req.params);
  const userId = parseInt(id);

  // Validate body
  const validatedData = updateUserSchema.parse(req.body);

  // Simulate database operation
  const user = {
    id: userId,
    name: validatedData.name || 'John Doe',
    email: validatedData.email || 'john@example.com',
    age: validatedData.age || 25,
    role: validatedData.role || 'user',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    updatedAt: new Date().toISOString(),
  };

  // Example with Prisma (uncomment when Prisma is set up)
  // const user = await prisma.user.update({
  //   where: { id: userId },
  //   data: validatedData,
  // });

  return sendSuccess(res, user, 'User updated successfully');
});

export const getUserById = asyncHandler(async (req: Request, res: Response) => {
  // Validate params
  const { id } = getUserByIdSchema.parse(req.params);
  const userId = parseInt(id);

  // Simulate database operation
  const user = {
    id: userId,
    name: 'John Doe',
    email: 'john@example.com',
    age: 25,
    role: 'user',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    updatedAt: new Date().toISOString(),
  };

  // Example with Prisma (uncomment when Prisma is set up)
  // const user = await prisma.user.findUnique({
  //   where: { id: userId },
  // });
  //
  // if (!user) {
  //   return sendNotFound(res, 'User not found');
  // }

  return sendSuccess(res, user, 'User retrieved successfully');
});

// Example with complex validation
const searchUsersSchema = z.object({
  query: z.string().min(1, 'Search query is required').optional(),
  page: z
    .string()
    .optional()
    .transform(val => parseInt(val || '1'))
    .refine(val => val > 0, 'Page must be greater than 0'),
  limit: z
    .string()
    .optional()
    .transform(val => parseInt(val || '10'))
    .refine(val => val > 0 && val <= 100, 'Limit must be between 1 and 100'),
  sortBy: z.enum(['name', 'email', 'createdAt', 'updatedAt']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

export const searchUsers = asyncHandler(async (req: Request, res: Response) => {
  const validated = searchUsersSchema.parse(req.query);
  const { query, page = 1, limit = 10, sortBy = 'createdAt', sortOrder = 'desc' } = validated;

  // Simulate database operation
  const users = [
    {
      id: 1,
      name: 'John Doe',
      email: 'john@example.com',
      createdAt: new Date().toISOString(),
    },
    {
      id: 2,
      name: 'Jane Smith',
      email: 'jane@example.com',
      createdAt: new Date().toISOString(),
    },
  ];

  const result = {
    users,
    pagination: {
      page,
      limit,
      total: users.length,
      totalPages: Math.ceil(users.length / limit),
    },
    filters: {
      query,
      sortBy,
      sortOrder,
    },
  };

  return sendSuccess(res, result, 'Users retrieved successfully');
});
