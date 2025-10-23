import { Request, Response } from 'express';
import { sendSuccess, sendError, sendNotFound, sendValidationError } from '../utils/response.js';
import asyncHandler from '../utils/asyncHandler.js';
// import { PrismaClient } from '@prisma/client';
// import { z } from 'zod';

// Uncomment when you have Prisma set up
// const prisma = new PrismaClient();

// Example validation schema
// const createUserSchema = z.object({
//   name: z.string().min(1, 'Name is required'),
//   email: z.string().email('Invalid email format'),
//   age: z.number().min(0, 'Age must be positive').optional(),
// });

// Example: Get all users
export const getUsers = asyncHandler(async (_req: Request, res: Response) => {
  try {
    // Example with Prisma (uncomment when Prisma is set up)
    // const users = await prisma.user.findMany({
    //   select: {
    //     id: true,
    //     name: true,
    //     email: true,
    //     createdAt: true,
    //   },
    // });

    // Mock data for demonstration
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

    return sendSuccess(res, users, 'Users retrieved successfully');
  } catch (error) {
    console.error('Error fetching users:', error);
    return sendError(res, 'Failed to fetch users', 'An error occurred while retrieving users');
  }
});

// Example: Get user by ID
export const getUserById = asyncHandler(async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!id) {
      return sendValidationError(res, 'User ID is required');
    }

    const userId = parseInt(id);

    if (isNaN(userId)) {
      return sendValidationError(res, 'Invalid user ID format');
    }

    // Example with Prisma (uncomment when Prisma is set up)
    // const user = await prisma.user.findUnique({
    //   where: { id: userId },
    //   select: {
    //     id: true,
    //     name: true,
    //     email: true,
    //     createdAt: true,
    //     updatedAt: true,
    //   },
    // });

    // Mock data for demonstration
    const user =
      userId === 1
        ? {
            id: 1,
            name: 'John Doe',
            email: 'john@example.com',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }
        : null;

    if (!user) {
      return sendNotFound(res, 'User');
    }

    return sendSuccess(res, user, 'User retrieved successfully');
  } catch (error) {
    console.error('Error fetching user:', error);
    return sendError(res, 'Failed to fetch user', 'An error occurred while retrieving the user');
  }
});

// Example: Create user
export const createUser = asyncHandler(async (req: Request, res: Response) => {
  try {
    // Example validation with Zod (uncomment when needed)
    // const validationResult = createUserSchema.safeParse(req.body);
    // if (!validationResult.success) {
    //   const errors = validationResult.error.errors.map(err => err.message);
    //   return sendValidationError(res, errors);
    // }

    const { name, email, age } = req.body;

    // Basic validation
    if (!name || !email) {
      return sendValidationError(res, 'Name and email are required');
    }

    // Example with Prisma (uncomment when Prisma is set up)
    // const user = await prisma.user.create({
    //   data: {
    //     name: validationResult.data.name,
    //     email: validationResult.data.email,
    //     age: validationResult.data.age,
    //   },
    // });

    // Mock data for demonstration
    const user = {
      id: Math.floor(Math.random() * 1000),
      name,
      email,
      age: age || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    return sendSuccess(res, user, 'User created successfully', 201);
  } catch (error) {
    console.error('Error creating user:', error);
    return sendError(res, 'Failed to create user', 'An error occurred while creating the user');
  }
});

// Example: Update user
export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!id) {
      return sendValidationError(res, 'User ID is required');
    }

    const userId = parseInt(id);

    if (isNaN(userId)) {
      return sendValidationError(res, 'Invalid user ID format');
    }

    const { name, email, age } = req.body;

    // Example with Prisma (uncomment when Prisma is set up)
    // const user = await prisma.user.update({
    //   where: { id: userId },
    //   data: {
    //     ...(name && { name }),
    //     ...(email && { email }),
    //     ...(age !== undefined && { age }),
    //   },
    // });

    // Mock data for demonstration
    if (userId !== 1) {
      return sendNotFound(res, 'User');
    }

    const user = {
      id: userId,
      name: name || 'John Doe',
      email: email || 'john@example.com',
      age: age !== undefined ? age : null,
      createdAt: new Date(Date.now() - 86400000).toISOString(), // Yesterday
      updatedAt: new Date().toISOString(),
    };

    return sendSuccess(res, user, 'User updated successfully');
  } catch (error) {
    console.error('Error updating user:', error);
    return sendError(res, 'Failed to update user', 'An error occurred while updating the user');
  }
});

// Example: Delete user
export const deleteUser = asyncHandler(async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!id) {
      return sendValidationError(res, 'User ID is required');
    }

    const userId = parseInt(id);

    if (isNaN(userId)) {
      return sendValidationError(res, 'Invalid user ID format');
    }

    // Example with Prisma (uncomment when Prisma is set up)
    // await prisma.user.delete({
    //   where: { id: userId },
    // });

    // Mock validation for demonstration
    if (userId !== 1) {
      return sendNotFound(res, 'User');
    }

    return sendSuccess(res, null, 'User deleted successfully');
  } catch (error) {
    console.error('Error deleting user:', error);
    return sendError(res, 'Failed to delete user', 'An error occurred while deleting the user');
  }
});
