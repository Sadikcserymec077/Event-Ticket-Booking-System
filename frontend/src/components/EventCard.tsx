import { Calendar, MapPin, Tag, Ticket, Users } from 'lucide-react';
import type { Event } from '../types';
import {
  formatCurrency,
  formatEventDateTime,
  isEventPast,
} from '../utils/format';

interface EventCardProps {
  event: Event;
  onBook: (event: Event) => void;
}

/**
 * Displays an event summary card and enforces past-event and sold-out booking
 * guards directly on the action button.
 */
export function EventCard({ event, onBook }: EventCardProps) {
  const isPast = isEventPast(event.dateTime);
  const isSoldOut = event.seatsAvailable <= 0;
  // Disable booking whenever the event has already started or has zero seats left.
  const isDisabled = isPast || isSoldOut;

  const buttonLabel = isPast
    ? 'Event Started'
    : isSoldOut
      ? 'Sold Out'
      : 'Book';

  const seatTone = isSoldOut
    ? 'text-red-600 bg-red-50 border-red-200'
    : event.seatsAvailable <= 10
      ? 'text-amber-700 bg-amber-50 border-amber-200'
      : 'text-emerald-700 bg-emerald-50 border-emerald-200';

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
            <Tag className="h-3 w-3" />
            <span>{event.category}</span>
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-600">
            {event.eventCode}
          </span>
        </div>

        <h2 className="text-lg font-bold tracking-tight text-slate-900">
          {event.name}
        </h2>

        <div className="mt-3 space-y-2 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{formatEventDateTime(event.dateTime)}</span>
          </div>
        </div>
      </div>

      <div className="mt-6 border-t border-slate-100 pt-4">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Price
            </p>
            <p className="text-xl font-bold text-slate-900">
              {formatCurrency(event.ticketPrice)}
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${seatTone}`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>
              {event.seatsAvailable}{' '}
              {event.seatsAvailable === 1 ? 'seat' : 'seats'} left
            </span>
          </span>
        </div>

        <button
          type="button"
          disabled={isDisabled}
          onClick={() => onBook(event)}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
        >
          <Ticket className="h-4 w-4" />
          <span>{buttonLabel}</span>
        </button>
      </div>
    </article>
  );
}
