import crypto from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app';
import { prisma } from '../src/config/prisma';
import { createTestUser } from './helpers/auth';
import { disconnectDatabase, resetDatabase } from './helpers/db';
import { createTestEvent } from './helpers/event';

describe('Ticket Booking API (POST /api/events/:id/book)', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('rejects unauthenticated requests with 401', async () => {
    const event = await createTestEvent();

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .send({ tickets: 2 });

    expect(response.status).toBe(401);
  });

  it('books tickets for an authenticated user, returns 201 with booking snapshot, and deducts seats', async () => {
    const { user, token } = await createTestUser({ role: 'USER' });
    const event = await createTestEvent({
      ticketPrice: 45.5,
      seatsAvailable: 10,
    });

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 2 });

    expect(response.status).toBe(201);
    expect(response.body.booking).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        userId: user.id,
        eventId: event.id,
        tickets: 2,
        totalPrice: 91,
        bookedAt: expect.any(String),
        status: 'CONFIRMED',
      })
    );
    expect(typeof response.body.booking.totalPrice).toBe('number');

    const updatedEvent = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(updatedEvent?.seatsAvailable).toBe(8);
  });

  it('allows booking the exact remaining seatsAvailable, leaving 0 seats', async () => {
    const { token } = await createTestUser({ role: 'USER' });
    const event = await createTestEvent({
      ticketPrice: 30,
      seatsAvailable: 4,
    });

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 4 });

    expect(response.status).toBe(201);
    expect(response.body.booking.tickets).toBe(4);
    expect(response.body.booking.totalPrice).toBe(120);

    const updatedEvent = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(updatedEvent?.seatsAvailable).toBe(0);
  });

  it('rejects invalid ticket counts (0, negative, decimal, string, missing) with 400 and leaves seats unchanged', async () => {
    const { token } = await createTestUser({ role: 'USER' });
    const event = await createTestEvent({ seatsAvailable: 20 });

    const invalidPayloads: Array<Record<string, unknown>> = [
      { tickets: 0 },
      { tickets: -2 },
      { tickets: 1.5 },
      { tickets: '2' },
      {},
    ];

    for (const payload of invalidPayloads) {
      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${token}`)
        .send(payload);

      expect(response.status).toBe(400);
    }

    const storedEvent = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(storedEvent?.seatsAvailable).toBe(20);
  });

  it('rejects over-capacity bookings (including sold-out events) with 409 and leaves seats unchanged', async () => {
    const { token } = await createTestUser({ role: 'USER' });
    const limitedEvent = await createTestEvent({ seatsAvailable: 3 });

    const overCapacityResponse = await request(app)
      .post(`/api/events/${limitedEvent.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 5 });

    expect(overCapacityResponse.status).toBe(409);
    expect(typeof overCapacityResponse.body.message).toBe('string');
    expect(overCapacityResponse.body.message.length).toBeGreaterThan(0);

    const limitedStored = await prisma.event.findUnique({
      where: { id: limitedEvent.id },
    });
    expect(limitedStored?.seatsAvailable).toBe(3);

    const soldOutEvent = await createTestEvent({ seatsAvailable: 0 });
    const soldOutResponse = await request(app)
      .post(`/api/events/${soldOutEvent.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 1 });

    expect(soldOutResponse.status).toBe(409);
    expect(typeof soldOutResponse.body.message).toBe('string');

    const soldOutStored = await prisma.event.findUnique({
      where: { id: soldOutEvent.id },
    });
    expect(soldOutStored?.seatsAvailable).toBe(0);
  });

  it('rejects booking tickets for a past event with 400 and leaves seats unchanged', async () => {
    const { token } = await createTestUser({ role: 'USER' });
    const pastEvent = await createTestEvent({
      dateTime: new Date(Date.now() - 24 * 60 * 60 * 1000),
      seatsAvailable: 15,
    });

    const response = await request(app)
      .post(`/api/events/${pastEvent.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 2 });

    expect(response.status).toBe(400);
    expect(typeof response.body.message).toBe('string');
    expect(response.body.message.length).toBeGreaterThan(0);

    const storedEvent = await prisma.event.findUnique({
      where: { id: pastEvent.id },
    });
    expect(storedEvent?.seatsAvailable).toBe(15);
  });

  it('returns 404 when booking a non-existent event UUID', async () => {
    const { token } = await createTestUser({ role: 'USER' });
    const missingId = crypto.randomUUID();

    const response = await request(app)
      .post(`/api/events/${missingId}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 1 });

    expect(response.status).toBe(404);
    expect(typeof response.body.message).toBe('string');
  });

  it('stores an immutable totalPrice snapshot unaffected by later admin price updates', async () => {
    const { token: userToken } = await createTestUser({ role: 'USER' });
    const { token: adminToken } = await createTestUser({ role: 'ADMIN' });
    const event = await createTestEvent({
      ticketPrice: 40,
      seatsAvailable: 10,
    });

    const bookingResponse = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    expect(bookingResponse.status).toBe(201);
    expect(bookingResponse.body.booking.totalPrice).toBe(120);

    const updatePriceResponse = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketPrice: 95 });

    expect(updatePriceResponse.status).toBe(200);
    expect(updatePriceResponse.body.event.ticketPrice).toBe(95);

    const storedBooking = await prisma.booking.findUnique({
      where: { id: bookingResponse.body.booking.id },
    });
    expect(storedBooking).not.toBeNull();
    expect(Number(storedBooking!.totalPrice)).toBe(120);
  });

  it('prevents overbooking under concurrent booking requests for limited seats', async () => {
    const { token: user1Token } = await createTestUser({ role: 'USER' });
    const { token: user2Token } = await createTestUser({ role: 'USER' });
    const event = await createTestEvent({
      ticketPrice: 50,
      seatsAvailable: 4,
    });

    const [res1, res2] = await Promise.all([
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 3 }),
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user2Token}`)
        .send({ tickets: 3 }),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const storedEvent = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(storedEvent?.seatsAvailable).toBe(1);

    const bookings = await prisma.booking.findMany({
      where: { eventId: event.id },
    });
    expect(bookings).toHaveLength(1);
    expect(bookings[0].tickets).toBe(3);
  });
});
