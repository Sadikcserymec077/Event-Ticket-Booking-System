import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError';

/**
 * Centralized Express error-handling middleware.
 * Maps known operational errors and Zod validation failures to structured JSON
 * responses while concealing unexpected internal details in production.
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      status: 'error',
      message: err.message,
      ...(err.code ? { code: err.code } : {}),
      ...(err.details !== undefined ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      status: 'error',
      message: 'Validation failed',
      code: 'VALIDATION_ERROR',
      details: err.flatten(),
    });
    return;
  }

  const isProduction = process.env.NODE_ENV === 'production';
  const message =
    !isProduction && err instanceof Error
      ? err.message
      : 'Internal server error';

  if (process.env.NODE_ENV !== 'test') {
    console.error('Unhandled error:', err);
  }

  res.status(500).json({
    status: 'error',
    message,
    code: 'INTERNAL_SERVER_ERROR',
  });
}
