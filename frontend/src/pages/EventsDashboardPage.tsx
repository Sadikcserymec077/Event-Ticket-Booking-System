import { CalendarX2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../api/client';
import { eventsApi } from '../api/events.api';
import { BookTicketModal } from '../components/BookTicketModal';
import { EventCard } from '../components/EventCard';
import { EventFilters } from '../components/EventFilters';
import { AlertBanner } from '../components/ui/AlertBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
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
        <AlertBanner
          variant="success"
          message={bookingConfirmation}
          onDismiss={() => setBookingConfirmation(null)}
        />
      )}

      {error && <AlertBanner variant="error" message={error} />}

      {isLoading ? (
        <LoadingSpinner message="Loading events..." />
      ) : events.length === 0 ? (
        <EmptyState
          icon={<CalendarX2 className="h-10 w-10" />}
          title={
            activeFilters
              ? 'No events found matching your filters'
              : 'No upcoming events available'
          }
          description={
            activeFilters
              ? 'Try adjusting or resetting your search criteria.'
              : 'Check back soon for newly scheduled events.'
          }
        />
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
