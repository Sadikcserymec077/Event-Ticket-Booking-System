import { useState, type FormEvent } from 'react';
import { extractErrorMessage } from '../api/client';
import { eventsApi } from '../api/events.api';
import type { Event } from '../types';
import { AlertBanner } from './ui/AlertBanner';
import { Modal } from './ui/Modal';

interface EventFormModalProps {
  event: Event | null;
  onClose: () => void;
  onSuccess: (savedEvent: Event, mode: 'create' | 'edit') => void;
}

const SUGGESTED_CATEGORIES = [
  'Concert',
  'Conference',
  'Technology',
  'Sports',
  'Theater',
  'Workshop',
];

function toDateTimeLocalValue(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * Reusable modal form for creating a new event or editing an existing event's
 * metadata, pricing, schedule, and seat inventory.
 */
export function EventFormModal({
  event,
  onClose,
  onSuccess,
}: EventFormModalProps) {
  const isEditMode = event !== null;

  const [eventCode, setEventCode] = useState(event?.eventCode ?? '');
  const [name, setName] = useState(event?.name ?? '');
  const [venue, setVenue] = useState(event?.venue ?? '');
  const [category, setCategory] = useState(event?.category ?? '');
  const [dateTime, setDateTime] = useState(
    event ? toDateTimeLocalValue(event.dateTime) : ''
  );
  const [ticketPrice, setTicketPrice] = useState(
    event !== null ? String(event.ticketPrice) : ''
  );
  const [seatsAvailable, setSeatsAvailable] = useState(
    event !== null ? String(event.seatsAvailable) : ''
  );
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const trimmedCode = eventCode.trim().toUpperCase();
    const trimmedName = name.trim();
    const trimmedVenue = venue.trim();
    const trimmedCategory = category.trim();

    if (
      !trimmedCode ||
      !trimmedName ||
      !trimmedVenue ||
      !trimmedCategory ||
      !dateTime
    ) {
      setError('All event details and date/time are required.');
      return;
    }

    const parsedDate = new Date(dateTime);
    if (Number.isNaN(parsedDate.getTime())) {
      setError('Please enter a valid date and time.');
      return;
    }

    const parsedPrice = Number(ticketPrice);
    if (
      ticketPrice.trim() === '' ||
      !Number.isFinite(parsedPrice) ||
      parsedPrice < 0
    ) {
      setError('Ticket price must be a non-negative number.');
      return;
    }

    const parsedSeats = Number(seatsAvailable);
    if (
      seatsAvailable.trim() === '' ||
      !Number.isInteger(parsedSeats) ||
      parsedSeats < 0
    ) {
      setError('Seats available must be a non-negative whole integer.');
      return;
    }

    const payload = {
      eventCode: trimmedCode,
      name: trimmedName,
      venue: trimmedVenue,
      category: trimmedCategory,
      dateTime: parsedDate.toISOString(),
      ticketPrice: parsedPrice,
      seatsAvailable: parsedSeats,
    };

    setIsSubmitting(true);
    try {
      const saved = isEditMode
        ? await eventsApi.updateEvent(event.id, payload)
        : await eventsApi.createEvent(payload);
      onSuccess(saved, isEditMode ? 'edit' : 'create');
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          isEditMode ? 'Failed to update event.' : 'Failed to create event.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      title={isEditMode ? 'Edit Event' : 'Add New Event'}
      maxWidth="lg"
      onClose={onClose}
    >
      {error && (
        <AlertBanner variant="error" message={error} className="mb-4" />
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="event-code"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Event Code
            </label>
            <input
              id="event-code"
              type="text"
              value={eventCode}
              onChange={(e) => setEventCode(e.target.value)}
              placeholder="EVT-101"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label
              htmlFor="event-category"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Category
            </label>
            <input
              id="event-category"
              type="text"
              list="admin-event-categories"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Concert"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <datalist id="admin-event-categories">
              {SUGGESTED_CATEGORIES.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
          </div>
        </div>

        <div>
          <label
            htmlFor="event-name"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            Event Name
          </label>
          <input
            id="event-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Summer Music Festival"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label
            htmlFor="event-venue"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            Venue
          </label>
          <input
            id="event-venue"
            type="text"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="Grand Convention Center"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label
            htmlFor="event-datetime"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            Date &amp; Time
          </label>
          <input
            id="event-datetime"
            type="datetime-local"
            value={dateTime}
            onChange={(e) => setDateTime(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="event-price"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Ticket Price
            </label>
            <input
              id="event-price"
              type="number"
              min="0"
              step="0.01"
              value={ticketPrice}
              onChange={(e) => setTicketPrice(e.target.value)}
              placeholder="49.99"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label
              htmlFor="event-seats"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Seats Available
            </label>
            <input
              id="event-seats"
              type="number"
              min="0"
              step="1"
              value={seatsAvailable}
              onChange={(e) => setSeatsAvailable(e.target.value)}
              placeholder="100"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-300"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-60"
          >
            {isSubmitting
              ? 'Saving...'
              : isEditMode
                ? 'Save Changes'
                : 'Create Event'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
