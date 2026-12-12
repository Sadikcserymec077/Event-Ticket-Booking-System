import type { Role, User } from '@prisma/client';
import { prisma } from '../config/prisma';

export interface CreateUserData {
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
}

/**
 * Data access layer for `User` persistence backed by PostgreSQL via Prisma.
 */
export const userRepository = {
  /** Looks up a user by exact normalized email address. */
  async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { email },
    });
  },

  /** Looks up a user by UUID primary key. */
  async findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { id },
    });
  },

  /** Inserts a new user record into PostgreSQL. */
  async createUser(data: CreateUserData): Promise<User> {
    return prisma.user.create({
      data,
    });
  },
};
