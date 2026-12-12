import crypto from 'node:crypto';
import type { Event } from '@prisma/client';
import { prisma } from '../../src/config/prisma';

const FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;

export interface TestEventOverrides {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  dateTime?: Date;
  ticketPrice?: number;
  seatsAvailable?: number;
}

/**
 * Inserts an event directly into the test PostgreSQL database with sensible
 * future defaults so booking and event tests stay concise.
 */
export async function createTestEvent(
  overrides: TestEventOverrides = {}
): Promise<Event> {
  const suffix = crypto.randomUUID().slice(0, 8).toUpperCase();

  return prisma.event.create({
    data: {
      eventCode: overrides.eventCode ?? `EVT-${suffix}`,
      name: overrides.name ?? `Test Event ${suffix}`,
      venue: overrides.venue ?? 'Grand Hall',
      category: overrides.category ?? 'Concert',
      dateTime: overrides.dateTime ?? new Date(Date.now() + FIVE_DAYS_MS),
      ticketPrice: overrides.ticketPrice ?? 50,
      seatsAvailable: overrides.seatsAvailable ?? 100,
    },
  });
}
