import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  MapPin,
  Ticket,
  TicketX,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { bookingsApi } from '../api/bookings.api';
import { extractErrorMessage } from '../api/client';
import type { BookingWithEvent } from '../types';
import {
  formatCurrency,
  formatEventDateTime,
  isEventPast,
} from '../utils/format';

/**
 * Determines whether the booking owner may still cancel: only CONFIRMED
 * bookings whose underlying event has not yet started are eligible.
 */
export function canCancelBooking(booking: BookingWithEvent): boolean {
  return (
    booking.status === 'CONFIRMED' && !isEventPast(booking.event.dateTime)
  );
}

/**
 * Displays the authenticated user's booking history with status badges,
 * summary metrics, and eligibility-guarded cancellation.
 */
export function MyBookingsPage() {
  const [bookings, setBookings] = useState<BookingWithEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(
    null
  );
  const [bookingToCancel, setBookingToCancel] =
    useState<BookingWithEvent | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await bookingsApi.getMyBookings();
      setBookings(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load your bookings.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const handleConfirmCancel = async () => {
    if (!bookingToCancel) {
      return;
    }

    setIsCancelling(true);
    setError(null);
    setConfirmationMessage(null);

    try {
      const updated = await bookingsApi.cancelBooking(bookingToCancel.id);
      setBookings((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setConfirmationMessage(
        `Booking cancelled for ${bookingToCancel.event.name}. Seats have been released.`
      );
      setBookingToCancel(null);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to cancel booking.'));
      setBookingToCancel(null);
    } finally {
      setIsCancelling(false);
    }
  };

  const confirmedCount = bookings.filter((b) => b.status === 'CONFIRMED').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            View your ticket reservations and cancel eligible upcoming bookings.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 shadow-sm">
            <p className="text-xs text-slate-500">Total Bookings</p>
            <p className="text-lg font-bold text-slate-900">
              {bookings.length}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 shadow-sm">
            <p className="text-xs text-emerald-700">Active Confirmed</p>
            <p className="text-lg font-bold text-emerald-800">
              {confirmedCount}
            </p>
          </div>
        </div>
      </div>

      {confirmationMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{confirmationMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setConfirmationMessage(null)}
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
            Loading bookings...
          </p>
        </div>
      ) : bookings.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <TicketX className="mb-3 h-10 w-10 text-slate-400" />
          <h2 className="text-base font-semibold text-slate-900">
            No bookings yet
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Explore upcoming events and reserve your seats in seconds.
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <Ticket className="h-4 w-4" />
            <span>Browse Events</span>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {bookings.map((booking) => {
            const cancellable = canCancelBooking(booking);
            const isConfirmed = booking.status === 'CONFIRMED';

            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-600">
                      {booking.event.eventCode}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide ${
                        isConfirmed
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {booking.status}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-slate-900">
                    {booking.event.name}
                  </h2>

                  <div className="mt-3 space-y-1.5 text-sm text-slate-600">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                      <span>{booking.event.venue}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                      <span>
                        {formatEventDateTime(booking.event.dateTime)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-slate-700">
                        {booking.tickets}{' '}
                        {booking.tickets === 1 ? 'ticket' : 'tickets'}
                      </p>
                      <p className="text-xs text-slate-400">
                        Booked {formatEventDateTime(booking.bookedAt)}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-xs uppercase tracking-wide text-slate-400">
                        Total Paid
                      </p>
                      <p className="text-lg font-bold text-slate-900">
                        {formatCurrency(booking.totalPrice)}
                      </p>
                    </div>
                  </div>

                  {cancellable && (
                    <button
                      type="button"
                      onClick={() => setBookingToCancel(booking)}
                      className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
                    >
                      <XCircle className="h-4 w-4" />
                      <span>Cancel Booking</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {bookingToCancel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-booking-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <h2
              id="cancel-booking-title"
              className="text-lg font-bold text-slate-900"
            >
              Cancel this booking?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to cancel your{' '}
              <span className="font-semibold">
                {bookingToCancel.tickets}{' '}
                {bookingToCancel.tickets === 1 ? 'ticket' : 'tickets'}
              </span>{' '}
              for <span className="font-semibold">{bookingToCancel.event.name}</span>?
              Your seats will be returned to availability.
            </p>

            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setBookingToCancel(null)}
                disabled={isCancelling}
                className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Keep Booking
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={isCancelling}
                className="flex-1 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-60"
              >
                {isCancelling ? 'Cancelling...' : 'Confirm Cancellation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
