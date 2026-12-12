import type { Event } from '@prisma/client';
import { prisma } from '../config/prisma';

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

  /** Updates an existing event record by UUID. */
  async updateEvent(id: string, data: UpdateEventData): Promise<Event> {
    return prisma.event.update({
      where: { id },
      data,
    });
  },

  /** Deletes an existing event record by UUID. */
  async deleteEvent(id: string): Promise<Event> {
    return prisma.event.delete({
      where: { id },
    });
  },
};
