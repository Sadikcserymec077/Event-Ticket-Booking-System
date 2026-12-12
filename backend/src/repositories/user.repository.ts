import type { Role, User } from '@prisma/client';
import { prisma } from '../config/prisma';

export interface CreateUserData {
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
}

/**
 * Data access layer for `User` records backed by PostgreSQL via Prisma.
 */
export const userRepository = {
  async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { email },
    });
  },

  async findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { id },
    });
  },

  async createUser(data: CreateUserData): Promise<User> {
    return prisma.user.create({
      data,
    });
  },
};
