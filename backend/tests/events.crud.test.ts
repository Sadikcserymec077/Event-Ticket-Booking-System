import crypto from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app';
import { prisma } from '../src/config/prisma';
import { createTestUser } from './helpers/auth';
import { disconnectDatabase, resetDatabase } from './helpers/db';

const sampleEventPayload = {
  eventCode: 'EVT-001',
  name: 'TypeScript Summit 2026',
  venue: 'Grand Convention Center',
  category: 'Technology',
  dateTime: '2026-12-20T18:00:00.000Z',
  ticketPrice: 49.99,
  seatsAvailable: 120,
};

describe('Admin Event CRUD API (/api/events)', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  describe('POST /api/events', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const response = await request(app)
        .post('/api/events')
        .send(sampleEventPayload);

      expect(response.status).toBe(401);
    });

    it('rejects authenticated regular USER with 403', async () => {
      const { token } = await createTestUser({ role: 'USER' });

      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send(sampleEventPayload);

      expect(response.status).toBe(403);
    });

    it('allows ADMIN to create an event, returns 201 with numeric ticketPrice, and persists in PostgreSQL', async () => {
      const { token } = await createTestUser({ role: 'ADMIN' });

      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send(sampleEventPayload);

      expect(response.status).toBe(201);
      expect(response.body.event).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          eventCode: 'EVT-001',
          name: sampleEventPayload.name,
          venue: sampleEventPayload.venue,
          category: sampleEventPayload.category,
          dateTime: sampleEventPayload.dateTime,
          ticketPrice: 49.99,
          seatsAvailable: 120,
        })
      );
      expect(typeof response.body.event.ticketPrice).toBe('number');

      const stored = await prisma.event.findUnique({
        where: { id: response.body.event.id },
      });
      expect(stored).not.toBeNull();
      expect(stored!.eventCode).toBe('EVT-001');
      expect(Number(stored!.ticketPrice)).toBe(49.99);
      expect(stored!.seatsAvailable).toBe(120);
    });

    it('enforces unique eventCode including trimmed and case-normalized duplicates with 409', async () => {
      const { token } = await createTestUser({ role: 'ADMIN' });

      const firstResponse = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send(sampleEventPayload);
      expect(firstResponse.status).toBe(201);

      const duplicateResponse = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({
          ...sampleEventPayload,
          eventCode: '  evt-001  ',
          name: 'Another Event',
        });

      expect(duplicateResponse.status).toBe(409);
      expect(typeof duplicateResponse.body.message).toBe('string');
      expect(duplicateResponse.body.message.length).toBeGreaterThan(0);
    });

    it('rejects invalid event payloads with 400', async () => {
      const { token } = await createTestUser({ role: 'ADMIN' });

      const missingFields = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({ eventCode: 'EVT-002' });
      expect(missingFields.status).toBe(400);

      const invalidDate = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({ ...sampleEventPayload, eventCode: 'EVT-003', dateTime: 'not-a-date' });
      expect(invalidDate.status).toBe(400);

      const negativePrice = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({ ...sampleEventPayload, eventCode: 'EVT-004', ticketPrice: -10 });
      expect(negativePrice.status).toBe(400);

      const negativeSeats = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({ ...sampleEventPayload, eventCode: 'EVT-005', seatsAvailable: -5 });
      expect(negativeSeats.status).toBe(400);

      const fractionalSeats = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({ ...sampleEventPayload, eventCode: 'EVT-006', seatsAvailable: 10.5 });
      expect(fractionalSeats.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const event = await prisma.event.create({
        data: {
          ...sampleEventPayload,
          dateTime: new Date(sampleEventPayload.dateTime),
        },
      });

      const response = await request(app)
        .put(`/api/events/${event.id}`)
        .send({ name: 'Updated Name' });

      expect(response.status).toBe(401);
    });

    it('rejects authenticated regular USER with 403', async () => {
      const { token } = await createTestUser({ role: 'USER' });
      const event = await prisma.event.create({
        data: {
          ...sampleEventPayload,
          dateTime: new Date(sampleEventPayload.dateTime),
        },
      });

      const response = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Updated Name' });

      expect(response.status).toBe(403);
    });

    it('allows ADMIN to update event details and persists changes in PostgreSQL', async () => {
      const { token } = await createTestUser({ role: 'ADMIN' });
      const event = await prisma.event.create({
        data: {
          ...sampleEventPayload,
          dateTime: new Date(sampleEventPayload.dateTime),
        },
      });

      const updatePayload = {
        eventCode: 'EVT-101',
        name: 'TypeScript Summit Updated',
        venue: 'Main Arena',
        category: 'Conference',
        dateTime: '2026-12-25T19:30:00.000Z',
        ticketPrice: 75.5,
        seatsAvailable: 200,
      };

      const response = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send(updatePayload);

      expect(response.status).toBe(200);
      expect(response.body.event).toEqual(
        expect.objectContaining({
          id: event.id,
          ...updatePayload,
        })
      );
      expect(typeof response.body.event.ticketPrice).toBe('number');

      const stored = await prisma.event.findUnique({ where: { id: event.id } });
      expect(stored).not.toBeNull();
      expect(stored!.eventCode).toBe('EVT-101');
      expect(stored!.name).toBe('TypeScript Summit Updated');
      expect(Number(stored!.ticketPrice)).toBe(75.5);
      expect(stored!.seatsAvailable).toBe(200);
    });

    it('allows ADMIN to update an event while keeping its own existing eventCode', async () => {
      const { token } = await createTestUser({ role: 'ADMIN' });
      const event = await prisma.event.create({
        data: {
          ...sampleEventPayload,
          dateTime: new Date(sampleEventPayload.dateTime),
        },
      });

      const response = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          ...sampleEventPayload,
          eventCode: 'evt-001',
          name: 'Updated Same Code',
        });

      expect(response.status).toBe(200);
      expect(response.body.event.eventCode).toBe('EVT-001');
      expect(response.body.event.name).toBe('Updated Same Code');
    });

    it('rejects updating eventCode to match another existing event with 409', async () => {
      const { token } = await createTestUser({ role: 'ADMIN' });
      await prisma.event.create({
        data: {
          ...sampleEventPayload,
          eventCode: 'EVT-001',
          dateTime: new Date(sampleEventPayload.dateTime),
        },
      });
      const secondEvent = await prisma.event.create({
        data: {
          ...sampleEventPayload,
          eventCode: 'EVT-002',
          name: 'Second Event',
          dateTime: new Date(sampleEventPayload.dateTime),
        },
      });

      const response = await request(app)
        .put(`/api/events/${secondEvent.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ eventCode: '  evt-001  ' });

      expect(response.status).toBe(409);
      expect(typeof response.body.message).toBe('string');
      expect(response.body.message.length).toBeGreaterThan(0);
    });

    it('returns 404 when updating a non-existent event UUID', async () => {
      const { token } = await createTestUser({ role: 'ADMIN' });
      const missingId = crypto.randomUUID();

      const response = await request(app)
        .put(`/api/events/${missingId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Ghost Event' });

      expect(response.status).toBe(404);
      expect(typeof response.body.message).toBe('string');
    });

    it('returns 400 on invalid update data', async () => {
      const { token } = await createTestUser({ role: 'ADMIN' });
      const event = await prisma.event.create({
        data: {
          ...sampleEventPayload,
          dateTime: new Date(sampleEventPayload.dateTime),
        },
      });

      const negativePrice = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ ticketPrice: -25 });
      expect(negativePrice.status).toBe(400);

      const nonIntegerSeats = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ seatsAvailable: 12.5 });
      expect(nonIntegerSeats.status).toBe(400);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const event = await prisma.event.create({
        data: {
          ...sampleEventPayload,
          dateTime: new Date(sampleEventPayload.dateTime),
        },
      });

      const response = await request(app).delete(`/api/events/${event.id}`);
      expect(response.status).toBe(401);
    });

    it('rejects authenticated regular USER with 403', async () => {
      const { token } = await createTestUser({ role: 'USER' });
      const event = await prisma.event.create({
        data: {
          ...sampleEventPayload,
          dateTime: new Date(sampleEventPayload.dateTime),
        },
      });

      const response = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(403);
    });

    it('allows ADMIN to delete an existing event, returns 200 with message, and removes it from PostgreSQL', async () => {
      const { token } = await createTestUser({ role: 'ADMIN' });
      const event = await prisma.event.create({
        data: {
          ...sampleEventPayload,
          dateTime: new Date(sampleEventPayload.dateTime),
        },
      });

      const response = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(typeof response.body.message).toBe('string');
      expect(response.body.message.length).toBeGreaterThan(0);

      const stored = await prisma.event.findUnique({ where: { id: event.id } });
      expect(stored).toBeNull();
    });

    it('returns 404 when deleting a non-existent event UUID', async () => {
      const { token } = await createTestUser({ role: 'ADMIN' });
      const missingId = crypto.randomUUID();

      const response = await request(app)
        .delete(`/api/events/${missingId}`)
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(404);
      expect(typeof response.body.message).toBe('string');
    });
  });
});
