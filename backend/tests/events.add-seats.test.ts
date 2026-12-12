import crypto from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app';
import { prisma } from '../src/config/prisma';
import { createTestUser } from './helpers/auth';
import { disconnectDatabase, resetDatabase } from './helpers/db';
import { createTestEvent } from './helpers/event';

describe('Admin Add Seats API (POST /api/events/:id/add-seats)', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('rejects unauthenticated requests with 401', async () => {
    const event = await createTestEvent({ seatsAvailable: 20 });

    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .send({ seats: 10 });

    expect(response.status).toBe(401);
  });

  it('rejects authenticated regular USER with 403 and leaves seatsAvailable unchanged', async () => {
    const { token } = await createTestUser({ role: 'USER' });
    const event = await createTestEvent({ seatsAvailable: 20 });

    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 10 });

    expect(response.status).toBe(403);

    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored?.seatsAvailable).toBe(20);
  });

  it('allows ADMIN to add seats to an existing event, returns 200, and persists in PostgreSQL', async () => {
    const { token } = await createTestUser({ role: 'ADMIN' });
    const event = await createTestEvent({
      ticketPrice: 49.5,
      seatsAvailable: 30,
    });

    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 50 });

    expect(response.status).toBe(200);
    expect(response.body.event).toEqual(
      expect.objectContaining({
        id: event.id,
        seatsAvailable: 80,
        ticketPrice: 49.5,
      })
    );
    expect(typeof response.body.event.ticketPrice).toBe('number');

    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored?.seatsAvailable).toBe(80);
  });

  it('allows ADMIN to restock a sold-out event (0 -> 25 seats)', async () => {
    const { token } = await createTestUser({ role: 'ADMIN' });
    const soldOutEvent = await createTestEvent({ seatsAvailable: 0 });

    const response = await request(app)
      .post(`/api/events/${soldOutEvent.id}/add-seats`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 25 });

    expect(response.status).toBe(200);
    expect(response.body.event.seatsAvailable).toBe(25);

    const stored = await prisma.event.findUnique({
      where: { id: soldOutEvent.id },
    });
    expect(stored?.seatsAvailable).toBe(25);
  });

  it('rejects invalid seat values (0, negative, decimal, string, missing) with 400 and leaves seats unchanged', async () => {
    const { token } = await createTestUser({ role: 'ADMIN' });
    const event = await createTestEvent({ seatsAvailable: 40 });

    const invalidPayloads: Array<Record<string, unknown>> = [
      { seats: 0 },
      { seats: -10 },
      { seats: 12.5 },
      { seats: '50' },
      {},
    ];

    for (const payload of invalidPayloads) {
      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${token}`)
        .send(payload);

      expect(response.status).toBe(400);
    }

    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored?.seatsAvailable).toBe(40);
  });

  it('returns 404 when adding seats to a non-existent event UUID', async () => {
    const { token } = await createTestUser({ role: 'ADMIN' });
    const missingId = crypto.randomUUID();

    const response = await request(app)
      .post(`/api/events/${missingId}/add-seats`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 10 });

    expect(response.status).toBe(404);
    expect(typeof response.body.message).toBe('string');
  });
});
