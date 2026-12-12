import type { Event, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { SearchEventsQuery } from '../validators/event.validator';

export interface CreateEventData {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
}

export type UpdateEventData = Partial<CreateEventData>;

/**
 * Builds a Prisma `EventWhereInput` filter from validated search query
 * parameters, supporting case-insensitive text matching and inclusive bounds.
 */
export function buildEventSearchWhere(
  filters: SearchEventsQuery
): Prisma.EventWhereInput {
  const where: Prisma.EventWhereInput = {};

  if (filters.name !== undefined) {
    where.name = { contains: filters.name, mode: 'insensitive' };
  }

  if (filters.venue !== undefined) {
    where.venue = { contains: filters.venue, mode: 'insensitive' };
  }

  if (filters.category !== undefined) {
    where.category = { equals: filters.category, mode: 'insensitive' };
  }

  if (filters.startDate !== undefined || filters.endDate !== undefined) {
    where.dateTime = {
      ...(filters.startDate !== undefined ? { gte: filters.startDate } : {}),
      ...(filters.endDate !== undefined ? { lte: filters.endDate } : {}),
    };
  }

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    where.ticketPrice = {
      ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}),
      ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {}),
    };
  }

  return where;
}

/**
 * Data access layer for `Event` persistence backed by PostgreSQL via Prisma.
 */
export const eventRepository = {
  /** Inserts a new event record into PostgreSQL. */
  async createEvent(data: CreateEventData): Promise<Event> {
    return prisma.event.create({
      data,
    });
  },

  /** Looks up an event by UUID primary key. */
  async findById(id: string): Promise<Event | null> {
    return prisma.event.findUnique({
      where: { id },
    });
  },

  /**
   * Finds an event by `eventCode` using case-insensitive matching so case
   * variants collide even for rows seeded outside the HTTP normalization layer.
   */
  async findByEventCode(eventCode: string): Promise<Event | null> {
    return prisma.event.findFirst({
      where: {
        eventCode: {
          equals: eventCode.trim(),
          mode: 'insensitive',
        },
      },
    });
  },

  /**
   * Lists all upcoming events (`dateTime > now`) ordered chronologically
   * ascending so the soonest events appear first.
   */
  async findUpcomingEvents(now: Date): Promise<Event[]> {
    return prisma.event.findMany({
      where: {
        dateTime: { gt: now },
      },
      orderBy: {
        dateTime: 'asc',
      },
    });
  },

  /**
   * Executes a multi-filter search across event attributes ordered chronologically.
   */
  async searchEvents(filters: SearchEventsQuery): Promise<Event[]> {
    return prisma.event.findMany({
      where: buildEventSearchWhere(filters),
      orderBy: {
        dateTime: 'asc',
      },
    });
  },

  /** Updates an existing event record by UUID. */
  async updateEvent(id: string, data: UpdateEventData): Promise<Event> {
    return prisma.event.update({
      where: { id },
      data,
    });
  },

  /**
   * Atomically increments `seatsAvailable` by `seats` in PostgreSQL so
   * concurrent bookings and admin restocks never lose seat updates.
   */
  async addSeats(id: string, seats: number): Promise<Event> {
    return prisma.event.update({
      where: { id },
      data: {
        seatsAvailable: { increment: seats },
      },
    });
  },

  /** Deletes an existing event record by UUID. */
  async deleteEvent(id: string): Promise<Event> {
    return prisma.event.delete({
      where: { id },
    });
  },
};
