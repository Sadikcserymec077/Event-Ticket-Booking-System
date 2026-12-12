import type { NextFunction, Request, Response } from 'express';
import { checkHealth } from '../services/health.service';

/**
 * Handles `GET /api/health` requests by delegating the PostgreSQL connectivity
 * probe to the health service and forwarding failures to `errorHandler`.
 */
export async function getHealth(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const health = await checkHealth();
    res.status(200).json(health);
  } catch (error) {
    next(error);
  }
}
