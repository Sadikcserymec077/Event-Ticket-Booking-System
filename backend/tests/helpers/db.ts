import { prisma } from '../../src/config/prisma';

/**
 * Deletes all test rows in safe foreign-key order (`booking` -> `event` -> `user`)
 * so integration tests start from a clean PostgreSQL state without hitting
 * `Booking -> Event` restrict constraints.
 */
export async function resetDatabase(): Promise<void> {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('resetDatabase() may only run when NODE_ENV === "test"');
  }

  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}

/**
 * Closes the shared PrismaClient connection pool after a test suite completes.
 */
export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
}
