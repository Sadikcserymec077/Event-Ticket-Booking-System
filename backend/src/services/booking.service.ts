import type { Booking, BookingStatus } from '@prisma/client';
import { bookingRepository } from '../repositories/booking.repository';
import { decimalToNumber } from '../utils/money';
import { assertValidUuid } from '../utils/uuid';
import type { BookTicketsInput } from '../validators/booking.validator';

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
    totalPrice: decimalToNumber(booking.totalPrice),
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
  /**
   * Reserves `input.tickets` seats for an upcoming event on behalf of `userId`
   * and returns the serialized booking with its locked-in total price.
   */
  async bookEvent(
    userId: string,
    eventId: string,
    input: BookTicketsInput
  ): Promise<BookingResponse> {
    assertValidUuid(eventId, 'event');

    const booking = await bookingRepository.createBookingTransactional({
      userId,
      eventId,
      tickets: input.tickets,
      now: new Date(),
    });

    return toBookingResponse(booking);
  },
};
