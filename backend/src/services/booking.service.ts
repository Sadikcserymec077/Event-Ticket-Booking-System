import type { Booking, BookingStatus } from '@prisma/client';
import { z } from 'zod';
import { bookingRepository } from '../repositories/booking.repository';
import { AppError } from '../utils/AppError';
import type { BookTicketsInput } from '../validators/booking.validator';

const uuidSchema = z.string().uuid();

export interface BookingResponse {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
}

/**
 * Serializes a Prisma `Booking` entity to an API-safe DTO, converting
 * PostgreSQL `Decimal(10, 2)` `totalPrice` to a JavaScript `number`.
 */
export function toBookingResponse(booking: Booking): BookingResponse {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    totalPrice: Number(booking.totalPrice),
    status: booking.status,
    bookedAt: booking.bookedAt.toISOString(),
    cancelledAt: booking.cancelledAt ? booking.cancelledAt.toISOString() : null,
  };
}

/**
 * Business logic for booking event tickets with UUID validation and atomic
 * seat reservation.
 */
export const bookingService = {
  async bookEvent(
    userId: string,
    eventId: string,
    input: BookTicketsInput
  ): Promise<BookingResponse> {
    if (!uuidSchema.safeParse(eventId).success) {
      throw new AppError('Invalid event ID format', 400, {
        code: 'INVALID_EVENT_ID',
      });
    }

    const booking = await bookingRepository.createBookingTransactional({
      userId,
      eventId,
      tickets: input.tickets,
      now: new Date(),
    });

    return toBookingResponse(booking);
  },
};
