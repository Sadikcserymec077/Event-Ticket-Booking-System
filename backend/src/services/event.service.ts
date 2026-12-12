import { Prisma, type Event } from '@prisma/client';
import {
  eventRepository,
  type UpdateEventData,
} from '../repositories/event.repository';
import { AppError } from '../utils/AppError';
import { decimalToNumber } from '../utils/money';
import { assertValidUuid } from '../utils/uuid';
import type {
  AddSeatsInput,
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput,
} from '../validators/event.validator';

export interface EventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
}

export interface EventResponse extends EventSummary {
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * Projects a Prisma `Event` to its core summary fields and converts
 * PostgreSQL `Decimal(10, 2)` `ticketPrice` to a JavaScript `number`.
 */
export function toEventSummary(event: Event): EventSummary {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    dateTime: event.dateTime.toISOString(),
    ticketPrice: decimalToNumber(event.ticketPrice),
  };
}

/**
 * Maps a Prisma `Event` entity to the full API event DTO.
 */
export function toEventResponse(event: Event): EventResponse {
  return {
    ...toEventSummary(event),
    seatsAvailable: event.seatsAvailable,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
  };
}

function normalizeEventCode(eventCode: string): string {
  return eventCode.trim().toUpperCase();
}

/**
 * Business logic for Admin Event CRUD, enforcing unique normalized `eventCode`
 * invariants and clean error mapping.
 */
export const eventService = {
  /**
   * Returns all upcoming events ordered chronologically (`dateTime` ascending)
   * with `Decimal` prices serialized as JavaScript numbers.
   */
  async listUpcomingEvents(): Promise<EventResponse[]> {
    const events = await eventRepository.findUpcomingEvents(new Date());
    return events.map(toEventResponse);
  },

  /**
   * Searches events matching optional multi-filter criteria and maps all
   * results through `toEventResponse`.
   */
  async searchEvents(filters: SearchEventsQuery): Promise<EventResponse[]> {
    const events = await eventRepository.searchEvents(filters);
    return events.map(toEventResponse);
  },

  /**
   * Creates a new event after verifying `eventCode` uniqueness across
   * normalized case/whitespace variants.
   */
  async createEvent(input: CreateEventInput): Promise<EventResponse> {
    const normalizedCode = normalizeEventCode(input.eventCode);
    const existing = await eventRepository.findByEventCode(normalizedCode);

    if (existing) {
      throw new AppError(
        `Event with code "${normalizedCode}" already exists`,
        409,
        { code: 'EVENT_CODE_EXISTS' }
      );
    }

    try {
      const created = await eventRepository.createEvent({
        ...input,
        eventCode: normalizedCode,
      });
      return toEventResponse(created);
    } catch (error) {
      // Catch concurrent duplicate inserts hitting the database unique index.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new AppError(
          `Event with code "${normalizedCode}" already exists`,
          409,
          { code: 'EVENT_CODE_EXISTS' }
        );
      }
      throw error;
    }
  },

  /**
   * Updates an event by UUID. Allows retaining the event's own `eventCode`
   * while rejecting collisions against any other event's `eventCode`.
   */
  async updateEvent(
    id: string,
    input: UpdateEventInput
  ): Promise<EventResponse> {
    assertValidUuid(id, 'event');

    const existingEvent = await eventRepository.findById(id);
    if (!existingEvent) {
      throw new AppError('Event not found', 404, {
        code: 'EVENT_NOT_FOUND',
      });
    }

    const updateData: UpdateEventData = { ...input };

    if (input.eventCode !== undefined) {
      const normalizedCode = normalizeEventCode(input.eventCode);
      const codeOwner = await eventRepository.findByEventCode(normalizedCode);

      if (codeOwner && codeOwner.id !== id) {
        throw new AppError(
          `Event with code "${normalizedCode}" already exists`,
          409,
          { code: 'EVENT_CODE_EXISTS' }
        );
      }

      updateData.eventCode = normalizedCode;
    }

    try {
      const updated = await eventRepository.updateEvent(id, updateData);
      return toEventResponse(updated);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new AppError('Event code already exists', 409, {
          code: 'EVENT_CODE_EXISTS',
        });
      }
      throw error;
    }
  },

  /**
   * Atomically adds seats to an existing event by UUID, returning HTTP 404 if
   * the event does not exist.
   */
  async addSeats(id: string, input: AddSeatsInput): Promise<EventResponse> {
    assertValidUuid(id, 'event');

    const existingEvent = await eventRepository.findById(id);
    if (!existingEvent) {
      throw new AppError('Event not found', 404, {
        code: 'EVENT_NOT_FOUND',
      });
    }

    try {
      const updated = await eventRepository.addSeats(id, input.seats);
      return toEventResponse(updated);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new AppError('Event not found', 404, {
          code: 'EVENT_NOT_FOUND',
        });
      }
      throw error;
    }
  },

  /**
   * Deletes an existing event by UUID, returning HTTP 404 if absent or HTTP 409
   * if historical booking records reference it.
   */
  async deleteEvent(id: string): Promise<{ message: string }> {
    assertValidUuid(id, 'event');

    const existingEvent = await eventRepository.findById(id);
    if (!existingEvent) {
      throw new AppError('Event not found', 404, {
        code: 'EVENT_NOT_FOUND',
      });
    }

    try {
      await eventRepository.deleteEvent(id);
      return { message: 'Event deleted successfully' };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new AppError(
          'Cannot delete event with existing bookings',
          409,
          { code: 'EVENT_HAS_BOOKINGS' }
        );
      }
      throw error;
    }
  },
};
