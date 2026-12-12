import { CalendarPlus, Pencil, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../api/client';
import { eventsApi } from '../api/events.api';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { EventFormModal } from '../components/EventFormModal';
import { AlertBanner } from '../components/ui/AlertBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { Modal } from '../components/ui/Modal';
import type { Event } from '../types';
import { formatCurrency, formatEventDateTime } from '../utils/format';

/**
 * Admin-only Events Management Panel allowing creation, editing, deletion,
 * and seat restocking across all events. Protected both at the route level via
 * `<ProtectedRoute requireAdmin>` and server-side via `authorize('ADMIN')`.
 */
export function AdminPanelPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [formModalState, setFormModalState] = useState<{
    open: boolean;
    event: Event | null;
  }>({ open: false, event: null });
  const [seatsTarget, setSeatsTarget] = useState<Event | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Event | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadAllEvents = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await eventsApi.searchEvents({});
      setEvents(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load events.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllEvents();
  }, [loadAllEvents]);

  const handleFormSuccess = (savedEvent: Event, mode: 'create' | 'edit') => {
    setFormModalState({ open: false, event: null });
    if (mode === 'create') {
      setEvents((prev) => [...prev, savedEvent]);
      setSuccessMessage(`Event created: ${savedEvent.name}`);
    } else {
      setEvents((prev) =>
        prev.map((item) => (item.id === savedEvent.id ? savedEvent : item))
      );
      setSuccessMessage(`Event updated: ${savedEvent.name}`);
    }
  };

  const handleSeatsSuccess = (updatedEvent: Event) => {
    setSeatsTarget(null);
    setEvents((prev) =>
      prev.map((item) => (item.id === updatedEvent.id ? updatedEvent : item))
    );
    setSuccessMessage(`Added seats for ${updatedEvent.name} successfully.`);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) {
      return;
    }

    setIsDeleting(true);
    setError(null);
    setSuccessMessage(null);

    try {
      await eventsApi.deleteEvent(deleteTarget.id);
      setEvents((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setSuccessMessage(`Event deleted: ${deleteTarget.name}`);
      setDeleteTarget(null);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete event.'));
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Admin Panel
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create new events, update details, restock seats, or remove events.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSuccessMessage(null);
            setFormModalState({ open: true, event: null });
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        >
          <Plus className="h-4 w-4" />
          <span>Add Event</span>
        </button>
      </div>

      {successMessage && (
        <AlertBanner
          variant="success"
          message={successMessage}
          onDismiss={() => setSuccessMessage(null)}
        />
      )}

      {error && <AlertBanner variant="error" message={error} />}

      {isLoading ? (
        <LoadingSpinner message="Loading events..." />
      ) : events.length === 0 ? (
        <EmptyState
          icon={<CalendarPlus className="h-10 w-10" />}
          title="No events configured yet"
          description='Click "Add Event" to publish your first event.'
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Seats</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.map((event) => (
                <tr key={event.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-medium text-slate-700">
                    {event.eventCode}
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-slate-900">{event.name}</p>
                    <p className="text-xs text-slate-500">{event.venue}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5">
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                      {event.category}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                    {formatEventDateTime(event.dateTime)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 font-medium text-slate-900">
                    {formatCurrency(event.ticketPrice)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-slate-800">
                    {event.seatsAvailable}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSuccessMessage(null);
                          setFormModalState({ open: true, event });
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-300"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSuccessMessage(null);
                          setSeatsTarget(event);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                      >
                        <PlusCircle className="h-3.5 w-3.5" />
                        <span>Add Seats</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSuccessMessage(null);
                          setDeleteTarget(event);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-500/30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {formModalState.open && (
        <EventFormModal
          event={formModalState.event}
          onClose={() => setFormModalState({ open: false, event: null })}
          onSuccess={handleFormSuccess}
        />
      )}

      {seatsTarget && (
        <AddSeatsModal
          event={seatsTarget}
          onClose={() => setSeatsTarget(null)}
          onSuccess={handleSeatsSuccess}
        />
      )}

      {deleteTarget && (
        <Modal
          title="Delete event?"
          onClose={() => {
            if (!isDeleting) {
              setDeleteTarget(null);
            }
          }}
        >
          <p className="text-sm text-slate-600">
            Are you sure you want to delete{' '}
            <span className="font-semibold">{deleteTarget.name}</span> (
            {deleteTarget.eventCode})?
          </p>

          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              disabled={isDeleting}
              className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-300"
            >
              Keep Event
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="flex-1 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500/30 disabled:opacity-60"
            >
              {isDeleting ? 'Deleting...' : 'Confirm Delete'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
