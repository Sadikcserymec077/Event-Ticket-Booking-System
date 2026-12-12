import type { Role } from '@prisma/client';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { AppError } from '../utils/AppError';

/**
 * Role-based access control (RBAC) middleware factory.
 * Enforces that `authenticate` has populated `req.user` and that the caller's
 * role is included in `allowedRoles`, forwarding HTTP 403 otherwise.
 */
export function authorize(...allowedRoles: Role[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(
        new AppError('Authentication required', 401, {
          code: 'UNAUTHORIZED',
        })
      );
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(
        new AppError('Forbidden: insufficient permissions', 403, {
          code: 'FORBIDDEN',
        })
      );
      return;
    }

    next();
  };
}
