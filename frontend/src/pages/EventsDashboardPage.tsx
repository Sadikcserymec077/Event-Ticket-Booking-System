import { AlertCircle, CalendarX2, CheckCircle2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../api/client';
import { eventsApi } from '../api/events.api';
import { BookTicketModal } from '../components/BookTicketModal';
import { EventCard } from '../components/EventCard';
import { EventFilters } from '../components/EventFilters';
import type { Booking, Event, EventSearchParams } from '../types';
import { formatCurrency } from '../utils/format';

/**
 * Main Events Dashboard allowing authenticated users to browse upcoming events,
 * run multi-filter searches, and reserve tickets via an interactive modal.
 */
export function EventsDashboardPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeFilters, setActiveFilters] = useState<EventSearchParams | null>(
    null
  );
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [bookingConfirmation, setBookingConfirmation] = useState<string | null>(
    null
  );

  const loadUpcomingEvents = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await eventsApi.getUpcomingEvents();
      setEvents(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load upcoming events.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUpcomingEvents();
  }, [loadUpcomingEvents]);

  const handleSearch = async (params: EventSearchParams) => {
    setIsLoading(true);
    setError(null);
    setActiveFilters(params);
    try {
      const data = await eventsApi.searchEvents(params);
      setEvents(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to search events.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setActiveFilters(null);
    void loadUpcomingEvents();
  };

  const handleBookingSuccess = async (booking: Booking) => {
    const bookedEventName = selectedEvent?.name ?? 'selected event';
    setSelectedEvent(null);
    setBookingConfirmation(
      `Booking confirmed! Reserved ${booking.tickets} ${
        booking.tickets === 1 ? 'ticket' : 'tickets'
      } for ${bookedEventName} (${formatCurrency(booking.totalPrice)}).`
    );

    if (activeFilters) {
      await handleSearch(activeFilters);
    } else {
      await loadUpcomingEvents();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Upcoming Events
        </h1>
        <p className="text-sm text-slate-500">
          Browse scheduled events, filter by category or price, and reserve seats
          instantly.
        </p>
      </div>

      <EventFilters
        onSearch={handleSearch}
        onReset={handleReset}
        isLoading={isLoading}
      />

      {bookingConfirmation && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{bookingConfirmation}</span>
          </div>
          <button
            type="button"
            onClick={() => setBookingConfirmation(null)}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <div
          role="status"
          className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm"
        >
          <p className="text-sm font-medium text-slate-500">
            Loading events...
          </p>
        </div>
      ) : events.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <CalendarX2 className="mb-3 h-10 w-10 text-slate-400" />
          <h2 className="text-base font-semibold text-slate-900">
            {activeFilters
              ? 'No events found matching your filters'
              : 'No upcoming events available'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {activeFilters
              ? 'Try adjusting or resetting your search criteria.'
              : 'Check back soon for newly scheduled events.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              onBook={(evt) => {
                setBookingConfirmation(null);
                setSelectedEvent(evt);
              }}
            />
          ))}
        </div>
      )}

      {selectedEvent && (
        <BookTicketModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onBookingSuccess={handleBookingSuccess}
        />
      )}
    </div>
  );
}
