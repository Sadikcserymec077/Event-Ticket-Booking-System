import crypto from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app';
import { prisma } from '../src/config/prisma';
import { createTestUser } from './helpers/auth';
import { disconnectDatabase, resetDatabase } from './helpers/db';
import { createTestEvent } from './helpers/event';

describe('Booking Management API (/api/bookings)', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  describe('GET /api/bookings/me', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const response = await request(app).get('/api/bookings/me');
      expect(response.status).toBe(401);
    });

    it('returns only the logged-in user bookings with nested event details and numeric prices', async () => {
      const { user: alice, token: aliceToken } = await createTestUser({
        role: 'USER',
        email: 'alice@test.com',
      });
      const { user: bob } = await createTestUser({
        role: 'USER',
        email: 'bob@test.com',
      });

      const event = await createTestEvent({
        eventCode: 'EVT-BOOK-1',
        name: 'Jazz Night',
        venue: 'Blue Note',
        category: 'Concert',
        ticketPrice: 42.5,
        seatsAvailable: 50,
      });

      const aliceBooking = await prisma.booking.create({
        data: {
          userId: alice.id,
          eventId: event.id,
          tickets: 2,
          totalPrice: 85,
          status: 'CONFIRMED',
        },
      });

      await prisma.booking.create({
        data: {
          userId: bob.id,
          eventId: event.id,
          tickets: 3,
          totalPrice: 127.5,
          status: 'CONFIRMED',
        },
      });

      const response = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(response.status).toBe(200);
      expect(response.body.bookings).toHaveLength(1);

      const item = response.body.bookings[0];
      expect(item).toEqual({
        id: aliceBooking.id,
        userId: alice.id,
        eventId: event.id,
        tickets: 2,
        totalPrice: 85,
        status: 'CONFIRMED',
        bookedAt: expect.any(String),
        cancelledAt: null,
        event: {
          id: event.id,
          eventCode: 'EVT-BOOK-1',
          name: 'Jazz Night',
          venue: 'Blue Note',
          category: 'Concert',
          dateTime: event.dateTime.toISOString(),
          ticketPrice: 42.5,
        },
      });
      expect(typeof item.totalPrice).toBe('number');
      expect(typeof item.event.ticketPrice).toBe('number');
    });

    it('orders bookings by bookedAt descending (newest first)', async () => {
      const { user, token } = await createTestUser({ role: 'USER' });
      const event = await createTestEvent({ ticketPrice: 25, seatsAvailable: 50 });

      const now = Date.now();
      const older = await prisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          tickets: 1,
          totalPrice: 25,
          status: 'CONFIRMED',
          bookedAt: new Date(now - 60 * 60 * 1000),
        },
      });

      const newest = await prisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          tickets: 2,
          totalPrice: 50,
          status: 'CONFIRMED',
          bookedAt: new Date(now),
        },
      });

      const middle = await prisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          tickets: 3,
          totalPrice: 75,
          status: 'CONFIRMED',
          bookedAt: new Date(now - 10 * 60 * 1000),
        },
      });

      const response = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.bookings.map((b: { id: string }) => b.id)).toEqual([
        newest.id,
        middle.id,
        older.id,
      ]);
    });

    it('returns 200 with an empty bookings array when the user has no bookings', async () => {
      const { token } = await createTestUser({ role: 'USER' });

      const response = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ bookings: [] });
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const { user } = await createTestUser({ role: 'USER' });
      const event = await createTestEvent({ seatsAvailable: 20 });
      const booking = await prisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          tickets: 2,
          totalPrice: 100,
          status: 'CONFIRMED',
        },
      });

      const response = await request(app).post(`/api/bookings/${booking.id}/cancel`);
      expect(response.status).toBe(401);
    });

    it('allows booking owner to cancel a CONFIRMED booking before event start and restores seats', async () => {
      const { user, token } = await createTestUser({ role: 'USER' });
      const event = await createTestEvent({ ticketPrice: 50, seatsAvailable: 17 });
      const booking = await prisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          tickets: 3,
          totalPrice: 150,
          status: 'CONFIRMED',
        },
      });

      const response = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.booking).toEqual(
        expect.objectContaining({
          id: booking.id,
          userId: user.id,
          eventId: event.id,
          tickets: 3,
          totalPrice: 150,
          status: 'CANCELLED',
          cancelledAt: expect.any(String),
        })
      );

      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent?.seatsAvailable).toBe(20);

      const updatedBooking = await prisma.booking.findUnique({
        where: { id: booking.id },
      });
      expect(updatedBooking?.status).toBe('CANCELLED');
      expect(updatedBooking?.cancelledAt).not.toBeNull();
    });

    it('rejects cancellation by a different regular USER with 403 and leaves booking and seats unchanged', async () => {
      const { user: owner } = await createTestUser({ role: 'USER' });
      const { token: otherToken } = await createTestUser({ role: 'USER' });
      const event = await createTestEvent({ seatsAvailable: 10 });
      const booking = await prisma.booking.create({
        data: {
          userId: owner.id,
          eventId: event.id,
          tickets: 2,
          totalPrice: 100,
          status: 'CONFIRMED',
        },
      });

      const response = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${otherToken}`);

      expect(response.status).toBe(403);

      const storedBooking = await prisma.booking.findUnique({
        where: { id: booking.id },
      });
      const storedEvent = await prisma.event.findUnique({
        where: { id: event.id },
      });
      expect(storedBooking?.status).toBe('CONFIRMED');
      expect(storedEvent?.seatsAvailable).toBe(10);
    });

    it('rejects cancellation by an ADMIN who does not own the booking with 403', async () => {
      const { user: owner } = await createTestUser({ role: 'USER' });
      const { token: adminToken } = await createTestUser({ role: 'ADMIN' });
      const event = await createTestEvent({ seatsAvailable: 10 });
      const booking = await prisma.booking.create({
        data: {
          userId: owner.id,
          eventId: event.id,
          tickets: 2,
          totalPrice: 100,
          status: 'CONFIRMED',
        },
      });

      const response = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(403);

      const storedBooking = await prisma.booking.findUnique({
        where: { id: booking.id },
      });
      expect(storedBooking?.status).toBe('CONFIRMED');
    });

    it('rejects cancellation after the event has started with 400 and leaves booking and seats unchanged', async () => {
      const { user, token } = await createTestUser({ role: 'USER' });
      const pastEvent = await createTestEvent({
        dateTime: new Date(Date.now() - 60 * 60 * 1000),
        seatsAvailable: 10,
      });
      const booking = await prisma.booking.create({
        data: {
          userId: user.id,
          eventId: pastEvent.id,
          tickets: 2,
          totalPrice: 100,
          status: 'CONFIRMED',
        },
      });

      const response = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(400);
      expect(typeof response.body.message).toBe('string');

      const storedBooking = await prisma.booking.findUnique({
        where: { id: booking.id },
      });
      const storedEvent = await prisma.event.findUnique({
        where: { id: pastEvent.id },
      });
      expect(storedBooking?.status).toBe('CONFIRMED');
      expect(storedEvent?.seatsAvailable).toBe(10);
    });

    it('rejects double cancellation of an already-cancelled booking with 409 without double-restoring seats', async () => {
      const { user, token } = await createTestUser({ role: 'USER' });
      const event = await createTestEvent({ seatsAvailable: 15 });
      const booking = await prisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          tickets: 4,
          totalPrice: 200,
          status: 'CANCELLED',
          cancelledAt: new Date(),
        },
      });

      const response = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(409);
      expect(typeof response.body.message).toBe('string');

      const storedEvent = await prisma.event.findUnique({
        where: { id: event.id },
      });
      expect(storedEvent?.seatsAvailable).toBe(15);
    });

    it('prevents double seat restoration under concurrent cancellation requests', async () => {
      const { user, token } = await createTestUser({ role: 'USER' });
      const event = await createTestEvent({ seatsAvailable: 10 });
      const booking = await prisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          tickets: 5,
          totalPrice: 250,
          status: 'CONFIRMED',
        },
      });

      const [res1, res2] = await Promise.all([
        request(app)
          .post(`/api/bookings/${booking.id}/cancel`)
          .set('Authorization', `Bearer ${token}`),
        request(app)
          .post(`/api/bookings/${booking.id}/cancel`)
          .set('Authorization', `Bearer ${token}`),
      ]);

      const statuses = [res1.status, res2.status].sort((a, b) => a - b);
      expect(statuses).toEqual([200, 409]);

      const storedEvent = await prisma.event.findUnique({
        where: { id: event.id },
      });
      expect(storedEvent?.seatsAvailable).toBe(15);
    });

    it('returns 404 when cancelling a non-existent booking UUID', async () => {
      const { token } = await createTestUser({ role: 'USER' });
      const missingId = crypto.randomUUID();

      const response = await request(app)
        .post(`/api/bookings/${missingId}/cancel`)
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(404);
      expect(typeof response.body.message).toBe('string');
    });
  });
});
