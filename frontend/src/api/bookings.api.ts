import type { BookingWithEvent } from '../types';
import { apiClient } from './client';

/**
 * Typed booking management API functions matching backend `/api/bookings` routes.
 */
export const bookingsApi = {
  async getMyBookings(): Promise<BookingWithEvent[]> {
    const response = await apiClient.get<{ bookings: BookingWithEvent[] }>(
      '/bookings/me'
    );
    return response.data.bookings;
  },

  async cancelBooking(bookingId: string): Promise<BookingWithEvent> {
    const response = await apiClient.post<{ booking: BookingWithEvent }>(
      `/bookings/${bookingId}/cancel`
    );
    return response.data.booking;
  },
};
