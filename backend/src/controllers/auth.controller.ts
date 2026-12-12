import type { Request, Response } from 'express';
import { authService } from '../services/auth.service';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import type { LoginInput, RegisterInput } from '../validators/auth.validator';

/**
 * HTTP controllers for authentication endpoints. Input validation and async
 * error forwarding are handled by `validateBody` and `asyncHandler`.
 */
export const authController = {
  register: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const result = await authService.register(req.body as RegisterInput);
    res.status(201).json(result);
  }),

  login: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const result = await authService.login(req.body as LoginInput);
    res.status(200).json(result);
  }),

  me: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new AppError('Authentication required', 401, {
        code: 'UNAUTHORIZED',
      });
    }

    const user = await authService.getCurrentUser(req.user.id);
    res.status(200).json({ user });
  }),
};
