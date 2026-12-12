import dotenv from 'dotenv';

dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 4000),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL ?? '',
  testDatabaseUrl: process.env.TEST_DATABASE_URL ?? '',
  jwtSecret: process.env.JWT_SECRET ?? '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '1d',
} as const;

/**
 * Selects the PostgreSQL connection string for the active runtime environment.
 * Integration tests must always target TEST_DATABASE_URL to avoid mutating dev data.
 */
export function resolveDatabaseUrl(): string {
  if (env.nodeEnv === 'test') {
    return env.testDatabaseUrl || env.databaseUrl;
  }
  return env.databaseUrl;
}
