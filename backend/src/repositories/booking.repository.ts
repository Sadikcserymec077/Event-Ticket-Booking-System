import type { Booking } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/AppError';

export interface CreateBookingParams {
  userId: string;
  eventId: string;
  tickets: number;
  now: Date;
}

/**
 * Data access layer for `Booking` persistence using PostgreSQL transactions.
 */
export const bookingRepository = {
  /**
   * Atomically reserves `tickets` seats for `eventId` and inserts a confirmed
   * booking inside a single PostgreSQL transaction.
   *
   * Uses a conditional `updateMany` (`seatsAvailable >= tickets` and
   * `dateTime > now`) so concurrent requests under READ COMMITTED re-evaluate
   * the row lock after the first writer commits, preventing overbooking or
   * negative seat counts without serialization failures.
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
        throw new AppError(
          'Not enough seats available for this event',
          409,
          { code: 'INSUFFICIENT_SEATS' }
        );
      }

      // Atomic conditional decrement: if another transaction claimed the seats
      // between findUnique and this statement, count will be 0 and we abort.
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
        throw new AppError(
          'Not enough seats available for this event',
          409,
          { code: 'INSUFFICIENT_SEATS' }
        );
      }

      // Snapshot totalPrice from the event's ticketPrice at booking time so
      // future admin price edits never mutate historical booking totals.
      const totalPrice =
        Math.round(Number(event.ticketPrice) * tickets * 100) / 100;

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
