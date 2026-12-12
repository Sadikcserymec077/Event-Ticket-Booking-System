import { PrismaClient } from '@prisma/client';
import { resolveDatabaseUrl } from './env';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

/**
 * Resolve the target PostgreSQL datasource URL at module initialization:
 * - In `test` mode (`NODE_ENV === "test"`), route all queries to `TEST_DATABASE_URL`
 *   so integration tests run against an isolated real PostgreSQL database and never
 *   mutate or wipe local development data.
 * - In all other environments, connect to `DATABASE_URL`.
 */
const databaseUrl = resolveDatabaseUrl();

/**
 * Shared PrismaClient singleton to avoid exhausting PostgreSQL connection pools
 * across hot-reloads in development or repeated test module imports.
 */
export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient(
    databaseUrl
      ? {
          datasources: {
            db: { url: databaseUrl },
          },
        }
      : undefined
  );

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
