import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app';
import { prisma } from '../src/config/prisma';
import { createTestUser } from './helpers/auth';
import { disconnectDatabase, resetDatabase } from './helpers/db';

const DAY_MS = 24 * 60 * 60 * 1000;

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * DAY_MS);
}

interface SeedEventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable?: number;
}

async function seedEvent(input: SeedEventInput) {
  return prisma.event.create({
    data: {
      eventCode: input.eventCode,
      name: input.name,
      venue: input.venue,
      category: input.category,
      dateTime: input.dateTime,
      ticketPrice: input.ticketPrice,
      seatsAvailable: input.seatsAvailable ?? 100,
    },
  });
}

describe('Event Listing & Search API (/api/events)', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  describe('GET /api/events', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const response = await request(app).get('/api/events');
      expect(response.status).toBe(401);
    });

    it('allows both authenticated USER and ADMIN to fetch upcoming events', async () => {
      const { token: userToken } = await createTestUser({ role: 'USER' });
      const { token: adminToken } = await createTestUser({ role: 'ADMIN' });

      await seedEvent({
        eventCode: 'EVT-UP-1',
        name: 'Cloud Native Live',
        venue: 'Tech Hall',
        category: 'Conference',
        dateTime: daysFromNow(3),
        ticketPrice: 99.5,
      });

      const userResponse = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(userResponse.status).toBe(200);
      expect(Array.isArray(userResponse.body.events)).toBe(true);
      expect(userResponse.body.events).toHaveLength(1);
      expect(typeof userResponse.body.events[0].ticketPrice).toBe('number');
      expect(userResponse.body.events[0].ticketPrice).toBe(99.5);

      const adminResponse = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(adminResponse.status).toBe(200);
      expect(adminResponse.body.events).toHaveLength(1);
    });

    it('returns ONLY upcoming events (dateTime > now), excluding past events', async () => {
      const { token } = await createTestUser({ role: 'USER' });

      await seedEvent({
        eventCode: 'EVT-PAST',
        name: 'Past Concert',
        venue: 'Old Theater',
        category: 'Concert',
        dateTime: daysFromNow(-2),
        ticketPrice: 40,
      });

      await seedEvent({
        eventCode: 'EVT-FUTURE',
        name: 'Future Concert',
        venue: 'New Arena',
        category: 'Concert',
        dateTime: daysFromNow(4),
        ticketPrice: 60,
      });

      const response = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);
      expect(response.body.events[0].eventCode).toBe('EVT-FUTURE');
    });

    it('returns upcoming events ordered chronologically by dateTime ascending', async () => {
      const { token } = await createTestUser({ role: 'USER' });

      await seedEvent({
        eventCode: 'EVT-LATER',
        name: 'Later Event',
        venue: 'Hall C',
        category: 'Tech',
        dateTime: daysFromNow(10),
        ticketPrice: 50,
      });

      await seedEvent({
        eventCode: 'EVT-SOONEST',
        name: 'Soonest Event',
        venue: 'Hall A',
        category: 'Tech',
        dateTime: daysFromNow(1),
        ticketPrice: 30,
      });

      await seedEvent({
        eventCode: 'EVT-MIDDLE',
        name: 'Middle Event',
        venue: 'Hall B',
        category: 'Tech',
        dateTime: daysFromNow(5),
        ticketPrice: 40,
      });

      const response = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'EVT-SOONEST',
        'EVT-MIDDLE',
        'EVT-LATER',
      ]);
    });

    it('returns 200 with an empty events array when no upcoming events exist', async () => {
      const { token } = await createTestUser({ role: 'USER' });

      await seedEvent({
        eventCode: 'EVT-OLD',
        name: 'Finished Event',
        venue: 'Old Hall',
        category: 'Workshop',
        dateTime: daysFromNow(-5),
        ticketPrice: 20,
      });

      const response = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ events: [] });
    });
  });

  describe('GET /api/events/search', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const response = await request(app).get('/api/events/search?name=rock');
      expect(response.status).toBe(401);
    });

    it('allows authenticated USER and ADMIN to search events', async () => {
      const { token: userToken } = await createTestUser({ role: 'USER' });
      const { token: adminToken } = await createTestUser({ role: 'ADMIN' });

      await seedEvent({
        eventCode: 'EVT-SRCH-1',
        name: 'Indie Rock Night',
        venue: 'Metro Arena',
        category: 'Concert',
        dateTime: daysFromNow(3),
        ticketPrice: 45,
      });

      const userResponse = await request(app)
        .get('/api/events/search')
        .set('Authorization', `Bearer ${userToken}`);
      expect(userResponse.status).toBe(200);
      expect(userResponse.body.events).toHaveLength(1);

      const adminResponse = await request(app)
        .get('/api/events/search')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminResponse.status).toBe(200);
      expect(adminResponse.body.events).toHaveLength(1);
    });

    it('filters by name using partial case-insensitive matching', async () => {
      const { token } = await createTestUser({ role: 'USER' });

      await seedEvent({
        eventCode: 'EVT-ROCK',
        name: 'Summer Rock Festival',
        venue: 'Open Field',
        category: 'Concert',
        dateTime: daysFromNow(4),
        ticketPrice: 75,
      });
      await seedEvent({
        eventCode: 'EVT-JAZZ',
        name: 'Evening Jazz Quartet',
        venue: 'Blue Note Club',
        category: 'Concert',
        dateTime: daysFromNow(5),
        ticketPrice: 55,
      });

      const response = await request(app)
        .get('/api/events/search?name=rock')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);
      expect(response.body.events[0].eventCode).toBe('EVT-ROCK');
    });

    it('filters by venue using partial case-insensitive matching', async () => {
      const { token } = await createTestUser({ role: 'USER' });

      await seedEvent({
        eventCode: 'EVT-ARENA',
        name: 'Championship Finals',
        venue: 'Grand City Arena',
        category: 'Sports',
        dateTime: daysFromNow(6),
        ticketPrice: 120,
      });
      await seedEvent({
        eventCode: 'EVT-THEATER',
        name: 'Classical Gala',
        venue: 'Royal Opera House',
        category: 'Theater',
        dateTime: daysFromNow(7),
        ticketPrice: 110,
      });

      const response = await request(app)
        .get('/api/events/search?venue=arena')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);
      expect(response.body.events[0].eventCode).toBe('EVT-ARENA');
    });

    it('filters by category using case-insensitive matching', async () => {
      const { token } = await createTestUser({ role: 'USER' });

      await seedEvent({
        eventCode: 'EVT-CON-1',
        name: 'Acoustic Sessions',
        venue: 'Studio 5',
        category: 'Concert',
        dateTime: daysFromNow(2),
        ticketPrice: 35,
      });
      await seedEvent({
        eventCode: 'EVT-TECH-1',
        name: 'AI Builders Conf',
        venue: 'Convention Center',
        category: 'Technology',
        dateTime: daysFromNow(3),
        ticketPrice: 150,
      });

      const response = await request(app)
        .get('/api/events/search?category=concert')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);
      expect(response.body.events[0].eventCode).toBe('EVT-CON-1');
    });

    it('filters by inclusive startDate and endDate range', async () => {
      const { token } = await createTestUser({ role: 'USER' });

      const d1 = daysFromNow(2);
      const d2 = daysFromNow(5);
      const d3 = daysFromNow(8);
      const d4 = daysFromNow(12);

      await seedEvent({
        eventCode: 'EVT-D1',
        name: 'Day 2 Event',
        venue: 'Venue A',
        category: 'Tech',
        dateTime: d1,
        ticketPrice: 30,
      });
      await seedEvent({
        eventCode: 'EVT-D2',
        name: 'Day 5 Event',
        venue: 'Venue B',
        category: 'Tech',
        dateTime: d2,
        ticketPrice: 40,
      });
      await seedEvent({
        eventCode: 'EVT-D3',
        name: 'Day 8 Event',
        venue: 'Venue C',
        category: 'Tech',
        dateTime: d3,
        ticketPrice: 50,
      });
      await seedEvent({
        eventCode: 'EVT-D4',
        name: 'Day 12 Event',
        venue: 'Venue D',
        category: 'Tech',
        dateTime: d4,
        ticketPrice: 60,
      });

      const response = await request(app)
        .get('/api/events/search')
        .query({
          startDate: d2.toISOString(),
          endDate: d3.toISOString(),
        })
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'EVT-D2',
        'EVT-D3',
      ]);
    });

    it('filters by inclusive minPrice and maxPrice range', async () => {
      const { token } = await createTestUser({ role: 'USER' });

      await seedEvent({
        eventCode: 'EVT-P20',
        name: 'Budget Talk',
        venue: 'Room 1',
        category: 'Workshop',
        dateTime: daysFromNow(2),
        ticketPrice: 20,
      });
      await seedEvent({
        eventCode: 'EVT-P50',
        name: 'Standard Pass',
        venue: 'Room 2',
        category: 'Workshop',
        dateTime: daysFromNow(3),
        ticketPrice: 50,
      });
      await seedEvent({
        eventCode: 'EVT-P100',
        name: 'VIP Pass',
        venue: 'Room 3',
        category: 'Workshop',
        dateTime: daysFromNow(4),
        ticketPrice: 100,
      });
      await seedEvent({
        eventCode: 'EVT-P150',
        name: 'Executive Pass',
        venue: 'Room 4',
        category: 'Workshop',
        dateTime: daysFromNow(5),
        ticketPrice: 150,
      });

      const response = await request(app)
        .get('/api/events/search')
        .query({ minPrice: '50', maxPrice: '100' })
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'EVT-P50',
        'EVT-P100',
      ]);
    });

    it('supports combining category, venue, price range, and date range filters', async () => {
      const { token } = await createTestUser({ role: 'USER' });

      const targetDate = daysFromNow(6);

      await seedEvent({
        eventCode: 'EVT-MATCH',
        name: 'Arena Rock Show',
        venue: 'Metro Arena',
        category: 'Concert',
        dateTime: targetDate,
        ticketPrice: 80,
      });
      await seedEvent({
        eventCode: 'EVT-WRONG-CAT',
        name: 'Arena Finals',
        venue: 'Metro Arena',
        category: 'Sports',
        dateTime: targetDate,
        ticketPrice: 80,
      });
      await seedEvent({
        eventCode: 'EVT-TOO-PRICEY',
        name: 'Arena VIP Concert',
        venue: 'Metro Arena',
        category: 'Concert',
        dateTime: targetDate,
        ticketPrice: 250,
      });
      await seedEvent({
        eventCode: 'EVT-OUT-OF-DATE',
        name: 'Future Arena Concert',
        venue: 'Metro Arena',
        category: 'Concert',
        dateTime: daysFromNow(30),
        ticketPrice: 80,
      });

      const response = await request(app)
        .get('/api/events/search')
        .query({
          category: 'concert',
          venue: 'arena',
          minPrice: '50',
          maxPrice: '120',
          startDate: daysFromNow(4).toISOString(),
          endDate: daysFromNow(10).toISOString(),
        })
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);
      expect(response.body.events[0].eventCode).toBe('EVT-MATCH');
    });

    it('returns 200 with an empty events array when no events match search criteria', async () => {
      const { token } = await createTestUser({ role: 'USER' });

      await seedEvent({
        eventCode: 'EVT-ONLY',
        name: 'Tech Meetup',
        venue: 'Downtown Hub',
        category: 'Technology',
        dateTime: daysFromNow(3),
        ticketPrice: 25,
      });

      const response = await request(app)
        .get('/api/events/search?category=comedy')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ events: [] });
    });

    it('rejects invalid query parameters with 400 and a clear error message', async () => {
      const { token } = await createTestUser({ role: 'USER' });

      const nonNumericPrice = await request(app)
        .get('/api/events/search?minPrice=abc')
        .set('Authorization', `Bearer ${token}`);
      expect(nonNumericPrice.status).toBe(400);
      expect(typeof nonNumericPrice.body.message).toBe('string');

      const negativePrice = await request(app)
        .get('/api/events/search?maxPrice=-10')
        .set('Authorization', `Bearer ${token}`);
      expect(negativePrice.status).toBe(400);
      expect(typeof negativePrice.body.message).toBe('string');

      const invertedPriceRange = await request(app)
        .get('/api/events/search?minPrice=200&maxPrice=50')
        .set('Authorization', `Bearer ${token}`);
      expect(invertedPriceRange.status).toBe(400);
      expect(typeof invertedPriceRange.body.message).toBe('string');

      const invalidDate = await request(app)
        .get('/api/events/search?startDate=not-a-date')
        .set('Authorization', `Bearer ${token}`);
      expect(invalidDate.status).toBe(400);
      expect(typeof invalidDate.body.message).toBe('string');

      const invertedDateRange = await request(app)
        .get('/api/events/search')
        .query({
          startDate: daysFromNow(10).toISOString(),
          endDate: daysFromNow(2).toISOString(),
        })
        .set('Authorization', `Bearer ${token}`);
      expect(invertedDateRange.status).toBe(400);
      expect(typeof invertedDateRange.body.message).toBe('string');
    });
  });
});
