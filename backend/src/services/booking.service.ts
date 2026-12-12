import type { Booking, BookingStatus } from '@prisma/client';
import {
  bookingRepository,
  type BookingWithEvent,
} from '../repositories/booking.repository';
import { decimalToNumber } from '../utils/money';
import { assertValidUuid } from '../utils/uuid';
import type { BookTicketsInput } from '../validators/booking.validator';
import { toEventSummary, type EventSummary } from './event.service';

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

export interface BookingWithEventResponse extends BookingResponse {
  event: EventSummary;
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
 * Serializes a booking alongside its nested `EventSummary` DTO so user booking
 * views share consistent Decimal-to-number formatting with event endpoints.
 */
export function toBookingWithEventResponse(
  booking: BookingWithEvent
): BookingWithEventResponse {
  return {
    ...toBookingResponse(booking),
    event: toEventSummary(booking.event),
  };
}

/**
 * Business logic for booking event tickets, viewing user bookings, and
 * cancelling bookings with strict ownership enforcement.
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

  /**
   * Lists all bookings belonging to `userId` ordered newest-first.
   */
  async listUserBookings(userId: string): Promise<BookingWithEventResponse[]> {
    const bookings = await bookingRepository.findByUserId(userId);
    return bookings.map(toBookingWithEventResponse);
  },

  /**
   * Cancels a confirmed booking owned by `userId` prior to event start time
   * and restores its reserved seats atomically.
   */
  async cancelBooking(
    bookingId: string,
    userId: string
  ): Promise<BookingWithEventResponse> {
    assertValidUuid(bookingId, 'booking');

    const cancelled = await bookingRepository.cancelBookingAtomically(
      bookingId,
      userId,
      new Date()
    );

    return toBookingWithEventResponse(cancelled);
  },
};
