import { Router } from 'express';
import {
  createUser,
  updateUser,
  getUserById,
  searchUsers,
} from '../controllers/exampleController.js';

const router = Router();

// POST /api/example/users - Create user with Zod validation
router.post('/users', createUser);

// PUT /api/example/users/:id - Update user with Zod validation
router.put('/users/:id', updateUser);

// GET /api/example/users/:id - Get user by ID with Zod validation
router.get('/users/:id', getUserById);

// GET /api/example/users - Search users with complex Zod validation
router.get('/users', searchUsers);

export default router;
