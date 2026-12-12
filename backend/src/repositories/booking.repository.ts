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

export type BookingWithEvent = Booking & { event: Event };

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
 * Validates strict owner-only cancellation rules before attempting the atomic
 * status transition: missing -> 404, non-owner (even ADMIN) -> 403, already
 * cancelled -> 409, and started/past event -> 400.
 */
function assertBookingCancellable(
  booking: BookingWithEvent | null,
  userId: string,
  now: Date
): asserts booking is BookingWithEvent {
  if (!booking) {
    throw new AppError('Booking not found', 404, {
      code: 'BOOKING_NOT_FOUND',
    });
  }

  // Strict owner-only rule: even ADMIN users cannot cancel another user's booking.
  if (booking.userId !== userId) {
    throw new AppError('Only the user who made this booking can cancel it', 403, {
      code: 'FORBIDDEN',
    });
  }

  if (booking.status === 'CANCELLED') {
    throw new AppError('Booking is already cancelled', 409, {
      code: 'BOOKING_ALREADY_CANCELLED',
    });
  }

  if (booking.event.dateTime <= now) {
    throw new AppError(
      'Cannot cancel a booking after the event has started',
      400,
      { code: 'EVENT_ALREADY_STARTED' }
    );
  }
}

/**
 * Data access layer for `Booking` persistence using PostgreSQL transactions.
 */
export const bookingRepository = {
  /**
   * Lists all bookings belonging to `userId` with nested event details,
   * ordered newest-first (`bookedAt` descending).
   */
  async findByUserId(userId: string): Promise<BookingWithEvent[]> {
    return prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });
  },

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

  /**
   * Atomically transitions a `CONFIRMED` booking to `CANCELLED` and restores
   * `booking.tickets` seats to the parent event inside a single transaction.
   *
   * Uses a conditional `updateMany` (`status === "CONFIRMED"`) so concurrent
   * double-cancel requests cannot refund seats more than once.
   */
  async cancelBookingAtomically(
    bookingId: string,
    userId: string,
    now: Date
  ): Promise<BookingWithEvent> {
    return prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true },
      });

      assertBookingCancellable(booking, userId, now);

      // Conditional flip ensures only one concurrent request transitions CONFIRMED -> CANCELLED.
      const flipResult = await tx.booking.updateMany({
        where: {
          id: bookingId,
          userId,
          status: 'CONFIRMED',
        },
        data: {
          status: 'CANCELLED',
          cancelledAt: now,
        },
      });

      if (flipResult.count === 0) {
        throw new AppError('Booking is already cancelled', 409, {
          code: 'BOOKING_ALREADY_CANCELLED',
        });
      }

      await tx.event.update({
        where: { id: booking.eventId },
        data: {
          seatsAvailable: { increment: booking.tickets },
        },
      });

      return tx.booking.findUniqueOrThrow({
        where: { id: bookingId },
        include: { event: true },
      });
    });
  },
};
