import { prisma } from '../config/prisma';
import { AppError } from '../utils/AppError';

export interface HealthStatus {
  status: 'ok';
  database: 'connected';
}

/**
 * Verifies live PostgreSQL connectivity by executing a lightweight `SELECT 1`
 * probe rather than relying on process uptime alone. Throws a 503 AppError if
 * the database cannot be reached so load balancers and tests detect outages.
 */
export async function checkHealth(): Promise<HealthStatus> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return {
      status: 'ok',
      database: 'connected',
    };
  } catch (error) {
    throw new AppError('Database connection failed', 503, {
      code: 'DATABASE_UNAVAILABLE',
      details: error instanceof Error ? error.message : undefined,
    });
  }
}
