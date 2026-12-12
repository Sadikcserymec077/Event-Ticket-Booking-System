import { AlertCircle, PlusCircle, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { extractErrorMessage } from '../api/client';
import { eventsApi } from '../api/events.api';
import type { Event } from '../types';

interface AddSeatsModalProps {
  event: Event;
  onClose: () => void;
  onSuccess: (updatedEvent: Event) => void;
}

/**
 * Admin modal for restocking an event with a strictly positive whole number
 * of additional seats (`seats >= 1`).
 */
export function AddSeatsModal({
  event,
  onClose,
  onSuccess,
}: AddSeatsModalProps) {
  const [seatsInput, setSeatsInput] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const parsedSeats = Number(seatsInput);
  const validSeats =
    seatsInput.trim() !== '' &&
    Number.isInteger(parsedSeats) &&
    parsedSeats >= 1
      ? parsedSeats
      : 0;
  const projectedSeats = event.seatsAvailable + validSeats;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (
      seatsInput.trim() === '' ||
      !Number.isInteger(parsedSeats) ||
      parsedSeats < 1
    ) {
      setError('Please enter a whole number of seats (at least 1).');
      return;
    }

    setIsSubmitting(true);
    try {
      const updated = await eventsApi.addEventSeats(event.id, parsedSeats);
      onSuccess(updated);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to add seats.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-seats-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
              Restock Capacity
            </p>
            <h2
              id="add-seats-title"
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

        <div className="mb-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-sm">
          <div>
            <p className="text-xs text-slate-500">Current Seats</p>
            <p className="text-lg font-bold text-slate-900">
              {event.seatsAvailable}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">New Total</p>
            <p className="text-lg font-bold text-indigo-700">
              {projectedSeats}
            </p>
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
              htmlFor="add-seats-count"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Seats to Add
            </label>
            <input
              id="add-seats-count"
              type="number"
              min={1}
              step={1}
              value={seatsInput}
              onChange={(e) => setSeatsInput(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex items-center gap-3">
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
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
            >
              <PlusCircle className="h-4 w-4" />
              <span>{isSubmitting ? 'Adding...' : 'Add Seats'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
