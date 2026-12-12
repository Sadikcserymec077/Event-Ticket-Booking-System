import type { NextFunction, Request, Response } from 'express';
import type { AuthenticatedUser } from '../types/express';
import { AppError } from '../utils/AppError';
import { verifyAuthToken } from '../utils/jwt';

/**
 * Express authentication middleware requiring a valid `Authorization: Bearer <token>`
 * header. Populates `req.user` with verified JWT identity claims or forwards a 401
 * AppError to the centralized error handler.
 */
export function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(
      new AppError('Authentication required', 401, {
        code: 'UNAUTHORIZED',
      })
    );
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();

  if (!token) {
    next(
      new AppError('Authentication required', 401, {
        code: 'UNAUTHORIZED',
      })
    );
    return;
  }

  try {
    const payload = verifyAuthToken(token);
    const authenticatedUser: AuthenticatedUser = {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
    };
    req.user = authenticatedUser;
    next();
  } catch (error) {
    next(error);
  }
}
