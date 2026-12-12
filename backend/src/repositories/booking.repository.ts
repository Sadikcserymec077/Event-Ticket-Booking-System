import type { Booking, Event, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/AppError';
import { calculateBookingTotal } from '../utils/money';

export interface CreateBookingParams {
  userId: string;
  eventId: string;
  tickets: number;
  now: Date;
}

/**
 * Validates that the target event exists, has not already started/passed,
 * and currently advertises enough available seats for the requested count.
 */
function assertEventBookable(
  event: Event | null,
  tickets: number,
  now: Date
): asserts event is Event {
  if (!event) {
    throw new AppError('Event not found', 404, {
      code: 'EVENT_NOT_FOUND',
    });
  }

  if (event.dateTime <= now) {
    throw new AppError('Cannot book tickets for a past event', 400, {
      code: 'PAST_EVENT',
    });
  }

  if (event.seatsAvailable < tickets) {
    throw new AppError('Not enough seats available for this event', 409, {
      code: 'INSUFFICIENT_SEATS',
    });
  }
}

/**
 * Performs an atomic conditional seat decrement inside an active transaction.
 * Under PostgreSQL READ COMMITTED, concurrent transactions block on the row
 * lock and re-evaluate `seatsAvailable >= tickets` after the first writer
 * commits, so a losing concurrent request sees `count === 0` and rolls back.
 */
async function reserveEventSeatsOrThrow(
  tx: Prisma.TransactionClient,
  eventId: string,
  tickets: number,
  now: Date
): Promise<void> {
  const seatUpdate = await tx.event.updateMany({
    where: {
      id: eventId,
      seatsAvailable: { gte: tickets },
      dateTime: { gt: now },
    },
    data: {
      seatsAvailable: { decrement: tickets },
    },
  });

  if (seatUpdate.count === 0) {
    throw new AppError('Not enough seats available for this event', 409, {
      code: 'INSUFFICIENT_SEATS',
    });
  }
}

/**
 * Data access layer for `Booking` persistence using PostgreSQL transactions.
 */
export const bookingRepository = {
  /**
   * Atomically reserves `tickets` seats for `eventId` and inserts a confirmed
   * booking with an immutable `totalPrice` snapshot at booking time.
   */
  async createBookingTransactional({
    userId,
    eventId,
    tickets,
    now,
  }: CreateBookingParams): Promise<Booking> {
    return prisma.$transaction(async (tx) => {
      const event = await tx.event.findUnique({
        where: { id: eventId },
      });

      assertEventBookable(event, tickets, now);
      await reserveEventSeatsOrThrow(tx, eventId, tickets, now);

      // Snapshot totalPrice at booking time so future admin price edits
      // never alter historical booking amounts.
      const totalPrice = calculateBookingTotal(event.ticketPrice, tickets);

      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPrice,
          status: 'CONFIRMED',
        },
      });
    });
  },
};
