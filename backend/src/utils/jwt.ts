import type { Role } from '@prisma/client';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from './AppError';

export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
}

function getJwtSecret(): string {
  if (!env.jwtSecret) {
    throw new AppError('JWT secret is not configured', 500, {
      code: 'JWT_CONFIG_ERROR',
      isOperational: false,
    });
  }
  return env.jwtSecret;
}

/**
 * Signs a short-lived authentication token carrying minimal identity claims
 * (`sub`, `email`, `role`) without sensitive user fields.
 */
export function signAuthToken(payload: JwtPayload): string {
  const options: SignOptions = {
    expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'],
  };

  return jwt.sign(payload, getJwtSecret(), options);
}

/**
 * Verifies a Bearer JWT and validates its required claim structure, throwing
 * an operational 401 AppError for invalid, tampered, or expired tokens.
 */
export function verifyAuthToken(token: string): JwtPayload {
  try {
    const decoded = jwt.verify(token, getJwtSecret());

    if (
      typeof decoded !== 'object' ||
      decoded === null ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.email !== 'string' ||
      (decoded.role !== 'USER' && decoded.role !== 'ADMIN')
    ) {
      throw new AppError('Invalid or expired authentication token', 401, {
        code: 'UNAUTHORIZED',
      });
    }

    return {
      sub: decoded.sub,
      email: decoded.email,
      role: decoded.role,
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError('Invalid or expired authentication token', 401, {
      code: 'UNAUTHORIZED',
    });
  }
}
