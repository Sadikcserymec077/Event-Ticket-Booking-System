import crypto from 'node:crypto';
import type { Role, User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { prisma } from '../../src/config/prisma';
import { signAuthToken } from '../../src/utils/jwt';

export interface TestUserOverrides {
  name?: string;
  email?: string;
  password?: string;
  role?: Role;
}

export interface TestUserResult {
  user: User;
  token: string;
}

/**
 * Inserts a user directly into the test PostgreSQL database with a bcrypt-hashed
 * password and returns both the persisted record and a valid Bearer JWT.
 */
export async function createTestUser(
  overrides: TestUserOverrides = {}
): Promise<TestUserResult> {
  const role: Role = overrides.role ?? 'USER';
  const email = (
    overrides.email ?? `${role.toLowerCase()}-${crypto.randomUUID()}@test.com`
  )
    .trim()
    .toLowerCase();
  const name = overrides.name ?? `Test ${role}`;
  const password = overrides.password ?? 'Password123!';
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role,
    },
  });

  const token = signAuthToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });

  return { user, token };
}
