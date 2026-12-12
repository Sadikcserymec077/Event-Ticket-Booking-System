import { AlertCircle, Calendar, MapPin, Ticket, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { extractErrorMessage } from '../api/client';
import { eventsApi } from '../api/events.api';
import type { Booking, Event } from '../types';
import { formatCurrency, formatEventDateTime } from '../utils/format';

interface BookTicketModalProps {
  event: Event;
  onClose: () => void;
  onBookingSuccess: (booking: Booking) => Promise<void> | void;
}

/**
 * Accessible modal for reserving tickets on a selected event, calculating a
 * live total price (`ticketPrice * tickets`) and surfacing server errors inline.
 */
export function BookTicketModal({
  event,
  onClose,
  onBookingSuccess,
}: BookTicketModalProps) {
  const [ticketInput, setTicketInput] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const parsedTickets = Number.parseInt(ticketInput, 10);
  const validQuantity =
    Number.isFinite(parsedTickets) && parsedTickets >= 1 ? parsedTickets : 0;
  const totalPrice =
    Math.round(event.ticketPrice * validQuantity * 100) / 100;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (
      !Number.isInteger(parsedTickets) ||
      parsedTickets < 1 ||
      parsedTickets > event.seatsAvailable
    ) {
      setError(
        `Please enter a whole number between 1 and ${event.seatsAvailable}.`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const booking = await eventsApi.bookEventTickets(event.id, parsedTickets);
      await onBookingSuccess(booking);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to complete booking'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
              Reserve Tickets
            </p>
            <h2
              id="booking-modal-title"
              className="mt-0.5 text-xl font-bold text-slate-900"
            >
              {event.name}
            </h2>
          </div>

          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5 space-y-1.5 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-slate-400" />
            <span>{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-400" />
            <span>{formatEventDateTime(event.dateTime)}</span>
          </div>
          <div className="flex items-center justify-between pt-1 text-slate-800">
            <span>Price per ticket</span>
            <span className="font-semibold">
              {Number.isInteger(event.ticketPrice)
                ? `$${event.ticketPrice}`
                : formatCurrency(event.ticketPrice)}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-800">
            <span>Available seats</span>
            <span className="font-semibold">{event.seatsAvailable}</span>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="booking-tickets"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Tickets
            </label>
            <input
              id="booking-tickets"
              type="number"
              min={1}
              max={event.seatsAvailable}
              step={1}
              value={ticketInput}
              onChange={(e) => setTicketInput(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3">
            <span className="text-sm font-medium text-slate-700">
              Total Price
            </span>
            <span className="text-lg font-bold text-indigo-700">
              {formatCurrency(totalPrice)}
            </span>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Ticket className="h-4 w-4" />
              <span>{isSubmitting ? 'Booking...' : 'Confirm Booking'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
