import type {
  Booking,
  Event,
  EventSearchParams,
} from '../types';
import { apiClient } from './client';

/**
 * Strips undefined/blank filter fields so optional inputs are omitted from
 * the query string rather than triggering backend empty-string edge cases.
 */
function sanitizeSearchParams(
  params: EventSearchParams
): Record<string, string | number> {
  const cleaned: Record<string, string | number> = {};

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) {
      continue;
    }

    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) {
        continue;
      }
      // Expand date-only endDate (YYYY-MM-DD) to end-of-day UTC for inclusive filtering.
      if (key === 'endDate' && /^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        cleaned[key] = `${trimmed}T23:59:59.999Z`;
      } else {
        cleaned[key] = trimmed;
      }
      continue;
    }

    cleaned[key] = value;
  }

  return cleaned;
}

/**
 * Typed Events & Ticket Booking API functions matching backend `/api/events` routes.
 */
export const eventsApi = {
  async getUpcomingEvents(): Promise<Event[]> {
    const response = await apiClient.get<{ events: Event[] }>('/events');
    return response.data.events;
  },

  async searchEvents(params: EventSearchParams): Promise<Event[]> {
    const response = await apiClient.get<{ events: Event[] }>(
      '/events/search',
      {
        params: sanitizeSearchParams(params),
      }
    );
    return response.data.events;
  },

  async bookEventTickets(eventId: string, tickets: number): Promise<Booking> {
    const response = await apiClient.post<{ booking: Booking }>(
      `/events/${eventId}/book`,
      { tickets }
    );
    return response.data.booking;
  },
};
