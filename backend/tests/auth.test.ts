import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app';
import { prisma } from '../src/config/prisma';
import { disconnectDatabase, resetDatabase } from './helpers/db';

describe('Authentication API (/api/auth)', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  describe('POST /api/auth/register', () => {
    it('registers a valid user, returns 201 with token and user, and never exposes passwordHash', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        password: 'Password123!',
      });

      expect(response.status).toBe(201);
      expect(typeof response.body.token).toBe('string');
      expect(response.body.token.length).toBeGreaterThan(0);
      expect(response.body.user).toEqual({
        id: expect.any(String),
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'USER',
      });
      expect(response.body.user).not.toHaveProperty('passwordHash');
    });

    it('persists the user in PostgreSQL with a bcrypt-hashed password', async () => {
      const plainPassword = 'SecurePassword123!';
      const response = await request(app).post('/api/auth/register').send({
        name: 'Bob Builder',
        email: 'bob@example.com',
        password: plainPassword,
      });

      expect(response.status).toBe(201);

      const storedUser = await prisma.user.findUnique({
        where: { email: 'bob@example.com' },
      });

      expect(storedUser).not.toBeNull();
      expect(storedUser!.passwordHash).not.toBe(plainPassword);
      expect(await bcrypt.compare(plainPassword, storedUser!.passwordHash)).toBe(true);
    });

    it('normalizes email to lowercase and trims whitespace before storing', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Charlie Brown',
        email: '  Charlie.Brown@Example.COM  ',
        password: 'Password123!',
      });

      expect(response.status).toBe(201);
      expect(response.body.user.email).toBe('charlie.brown@example.com');

      const storedUser = await prisma.user.findUnique({
        where: { email: 'charlie.brown@example.com' },
      });
      expect(storedUser).not.toBeNull();
      expect(storedUser!.email).toBe('charlie.brown@example.com');
    });

    it('rejects duplicate email registration including case-insensitive duplicates with 409', async () => {
      const firstResponse = await request(app).post('/api/auth/register').send({
        name: 'First User',
        email: 'user@test.com',
        password: 'Password123!',
      });
      expect(firstResponse.status).toBe(201);

      const duplicateResponse = await request(app).post('/api/auth/register').send({
        name: 'Second User',
        email: '  User@Test.com ',
        password: 'AnotherPassword123!',
      });

      expect(duplicateResponse.status).toBe(409);
      expect(typeof duplicateResponse.body.message).toBe('string');
      expect(duplicateResponse.body.message.length).toBeGreaterThan(0);
    });

    it('rejects invalid registration inputs with 400 and validation error details', async () => {
      const missingName = await request(app).post('/api/auth/register').send({
        name: '   ',
        email: 'valid@example.com',
        password: 'Password123!',
      });
      expect(missingName.status).toBe(400);
      expect(missingName.body.details).toBeDefined();

      const invalidEmail = await request(app).post('/api/auth/register').send({
        name: 'Valid Name',
        email: 'not-an-email',
        password: 'Password123!',
      });
      expect(invalidEmail.status).toBe(400);
      expect(invalidEmail.body.details).toBeDefined();

      const shortPassword = await request(app).post('/api/auth/register').send({
        name: 'Valid Name',
        email: 'valid2@example.com',
        password: '12345',
      });
      expect(shortPassword.status).toBe(400);
      expect(shortPassword.body.details).toBeDefined();
    });

    it('prevents privilege escalation when role ADMIN is supplied in registration body', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Sneaky User',
        email: 'sneaky@example.com',
        password: 'Password123!',
        role: 'ADMIN',
      });

      expect([201, 400]).toContain(response.status);

      const storedUser = await prisma.user.findUnique({
        where: { email: 'sneaky@example.com' },
      });

      if (response.status === 201) {
        expect(response.body.user.role).toBe('USER');
        expect(storedUser?.role).toBe('USER');
      } else {
        expect(storedUser).toBeNull();
      }
    });
  });

  describe('POST /api/auth/login', () => {
    const userPayload = {
      name: 'Dana Scully',
      email: 'dana@example.com',
      password: 'Password123!',
    };

    beforeEach(async () => {
      const passwordHash = await bcrypt.hash(userPayload.password, 10);
      await prisma.user.create({
        data: {
          name: userPayload.name,
          email: userPayload.email,
          passwordHash,
          role: 'USER',
        },
      });
    });

    it('logs in a registered user with case-insensitive email and returns 200 with token and user', async () => {
      const response = await request(app).post('/api/auth/login').send({
        email: '  DANA@Example.COM ',
        password: userPayload.password,
      });

      expect(response.status).toBe(200);
      expect(typeof response.body.token).toBe('string');
      expect(response.body.token.length).toBeGreaterThan(0);
      expect(response.body.user).toEqual({
        id: expect.any(String),
        name: userPayload.name,
        email: userPayload.email,
        role: 'USER',
      });
      expect(response.body.user).not.toHaveProperty('passwordHash');
    });

    it('rejects wrong password with 401 and a clear error message', async () => {
      const response = await request(app).post('/api/auth/login').send({
        email: userPayload.email,
        password: 'WrongPassword!',
      });

      expect(response.status).toBe(401);
      expect(typeof response.body.message).toBe('string');
      expect(response.body.message.length).toBeGreaterThan(0);
    });

    it('rejects unregistered email with 401 and a generic invalid-credentials message', async () => {
      const wrongPasswordResponse = await request(app).post('/api/auth/login').send({
        email: userPayload.email,
        password: 'WrongPassword!',
      });

      const unknownEmailResponse = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'Password123!',
      });

      expect(unknownEmailResponse.status).toBe(401);
      expect(typeof unknownEmailResponse.body.message).toBe('string');
      expect(unknownEmailResponse.body.message).toBe(wrongPasswordResponse.body.message);
    });

    it('rejects missing or malformed credentials with 400', async () => {
      const missingPassword = await request(app).post('/api/auth/login').send({
        email: userPayload.email,
      });
      expect(missingPassword.status).toBe(400);

      const invalidEmail = await request(app).post('/api/auth/login').send({
        email: 'invalid-email',
        password: 'Password123!',
      });
      expect(invalidEmail.status).toBe(400);
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns 200 with the authenticated user profile when given a valid Bearer token', async () => {
      const registerResponse = await request(app).post('/api/auth/register').send({
        name: 'Fox Mulder',
        email: 'fox@example.com',
        password: 'Password123!',
      });

      expect(registerResponse.status).toBe(201);
      const { token, user } = registerResponse.body;

      const meResponse = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);

      expect(meResponse.status).toBe(200);
      expect(meResponse.body.user).toEqual({
        id: user.id,
        name: 'Fox Mulder',
        email: 'fox@example.com',
        role: 'USER',
      });
      expect(meResponse.body.user).not.toHaveProperty('passwordHash');
    });

    it('rejects requests missing the Authorization header with 401', async () => {
      const response = await request(app).get('/api/auth/me');

      expect(response.status).toBe(401);
    });

    it('rejects invalid or tampered JWT tokens with 401', async () => {
      const malformedResponse = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer not.a.valid.jwt');
      expect(malformedResponse.status).toBe(401);

      const registerResponse = await request(app).post('/api/auth/register').send({
        name: 'Walter Skinner',
        email: 'skinner@example.com',
        password: 'Password123!',
      });

      // Even if registration isn't implemented yet, test tampered token path cleanly.
      const baseToken =
        typeof registerResponse.body?.token === 'string'
          ? registerResponse.body.token
          : 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.tamperedSignature';
      const tamperedToken = `${baseToken.slice(0, -4)}xxxx`;

      const tamperedResponse = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${tamperedToken}`);
      expect(tamperedResponse.status).toBe(401);
    });
  });
});
