import { Prisma, type Role, type User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { userRepository } from '../repositories/user.repository';
import { AppError } from '../utils/AppError';
import { signAuthToken } from '../utils/jwt';
import type { LoginInput, RegisterInput } from '../validators/auth.validator';

const BCRYPT_SALT_ROUNDS = 10;
const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface AuthResponse {
  token: string;
  user: PublicUser;
}

/**
 * Projects a database User record to a safe public DTO, guaranteeing
 * `passwordHash` and internal timestamps are never serialized to clients.
 */
function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function buildAuthResponse(user: User): AuthResponse {
  const token = signAuthToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });

  return {
    token,
    user: toPublicUser(user),
  };
}

/**
 * Business logic for user registration, credential verification, and profile lookup.
 */
export const authService = {
  /**
   * Registers a standard `USER` account with a bcrypt-hashed password and
   * normalized lowercase email, rejecting duplicates with HTTP 409.
   */
  async register(input: RegisterInput): Promise<AuthResponse> {
    // Re-normalize defensively in case the service is invoked outside HTTP validators.
    const email = normalizeEmail(input.email);
    const existingUser = await userRepository.findByEmail(email);

    if (existingUser) {
      throw new AppError('Email is already registered', 409, {
        code: 'EMAIL_ALREADY_EXISTS',
      });
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);

    try {
      // Hardcode role to USER so self-registration can never escalate privileges.
      const user = await userRepository.createUser({
        name: input.name.trim(),
        email,
        passwordHash,
        role: 'USER',
      });

      return buildAuthResponse(user);
    } catch (error) {
      // Handle race conditions where two concurrent registrations pass findByEmail.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new AppError('Email is already registered', 409, {
          code: 'EMAIL_ALREADY_EXISTS',
        });
      }
      throw error;
    }
  },

  /**
   * Verifies credentials against stored bcrypt hashes using a generic 401
   * failure message so attackers cannot enumerate registered emails.
   */
  async login(input: LoginInput): Promise<AuthResponse> {
    const email = normalizeEmail(input.email);
    const user = await userRepository.findByEmail(email);

    if (!user) {
      throw new AppError(INVALID_CREDENTIALS_MESSAGE, 401, {
        code: 'INVALID_CREDENTIALS',
      });
    }

    const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);

    if (!isPasswordValid) {
      throw new AppError(INVALID_CREDENTIALS_MESSAGE, 401, {
        code: 'INVALID_CREDENTIALS',
      });
    }

    return buildAuthResponse(user);
  },

  /**
   * Fetches the authenticated user's current profile, returning HTTP 401 if the
   * account no longer exists.
   */
  async getCurrentUser(userId: string): Promise<PublicUser> {
    const user = await userRepository.findById(userId);

    if (!user) {
      throw new AppError('Authentication required', 401, {
        code: 'UNAUTHORIZED',
      });
    }

    return toPublicUser(user);
  },
};
