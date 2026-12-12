import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import type { BookingWithEvent } from '../types';

const mockAxiosInstance = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
  interceptors: {
    request: { use: vi.fn() },
    response: { use: vi.fn() },
  },
}));

vi.mock('axios', () => ({
  default: {
    create: vi.fn(() => mockAxiosInstance),
    isAxiosError: (err: unknown) =>
      Boolean((err as { isAxiosError?: boolean })?.isAxiosError),
  },
}));

const futureDate = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

const pastDate = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

const sampleBookings: BookingWithEvent[] = [
  {
    id: 'bkg-1',
    userId: 'user-1',
    eventId: 'evt-1',
    tickets: 2,
    totalPrice: 90,
    status: 'CONFIRMED',
    bookedAt: pastDate(1),
    cancelledAt: null,
    event: {
      id: 'evt-1',
      eventCode: 'EVT-101',
      name: 'React Summit Live',
      venue: 'Grand Arena',
      category: 'Technology',
      dateTime: futureDate(5),
      ticketPrice: 45,
    },
  },
  {
    id: 'bkg-2',
    userId: 'user-1',
    eventId: 'evt-2',
    tickets: 1,
    totalPrice: 60,
    status: 'CANCELLED',
    bookedAt: pastDate(2),
    cancelledAt: pastDate(1),
    event: {
      id: 'evt-2',
      eventCode: 'EVT-102',
      name: 'Jazz Evening',
      venue: 'Blue Note',
      category: 'Concert',
      dateTime: futureDate(7),
      ticketPrice: 60,
    },
  },
  {
    id: 'bkg-3',
    userId: 'user-1',
    eventId: 'evt-3',
    tickets: 3,
    totalPrice: 105,
    status: 'CONFIRMED',
    bookedAt: pastDate(4),
    cancelledAt: null,
    event: {
      id: 'evt-3',
      eventCode: 'EVT-103',
      name: 'Past Tech Meetup',
      venue: 'Downtown Hub',
      category: 'Technology',
      dateTime: pastDate(1),
      ticketPrice: 35,
    },
  },
];

describe('My Bookings Page (/bookings)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem('token', 'valid-user-token');
    window.history.pushState({}, '', '/bookings');

    mockAxiosInstance.get.mockImplementation(async (url: string) => {
      if (url.includes('/auth/me')) {
        return {
          data: {
            user: {
              id: 'user-1',
              name: 'Alice Booker',
              email: 'alice@test.com',
              role: 'USER',
            },
          },
        };
      }
      if (url.includes('/bookings/me')) {
        return { data: { bookings: sampleBookings } };
      }
      return { data: { events: [] } };
    });
  });

  it('fetches and displays user bookings with event details, ticket count, total price, and status badges', async () => {
    render(<App />);

    expect(await screen.findByText('React Summit Live')).toBeInTheDocument();
    expect(screen.getByText('Grand Arena')).toBeInTheDocument();
    expect(screen.getByText(/2\s+tickets?/i)).toBeInTheDocument();
    expect(screen.getByText(/\$90\.00/)).toBeInTheDocument();

    expect(screen.getByText('Jazz Evening')).toBeInTheDocument();
    expect(screen.getByText(/\$60\.00/)).toBeInTheDocument();

    expect(screen.getAllByText(/^CONFIRMED$/i).length).toBeGreaterThanOrEqual(
      1
    );
    expect(screen.getAllByText(/^CANCELLED$/i).length).toBeGreaterThanOrEqual(
      1
    );
  });

  it('renders an empty state with a link back to browse events when user has no bookings', async () => {
    mockAxiosInstance.get.mockImplementation(async (url: string) => {
      if (url.includes('/auth/me')) {
        return {
          data: {
            user: {
              id: 'user-1',
              name: 'Alice Booker',
              email: 'alice@test.com',
              role: 'USER',
            },
          },
        };
      }
      return { data: { bookings: [] } };
    });

    render(<App />);

    expect(
      await screen.findByText(/no bookings yet|haven't booked any/i)
    ).toBeInTheDocument();

    const browseLink = screen.getByRole('link', { name: /browse events/i });
    expect(browseLink).toHaveAttribute('href', '/');
  });

  it('enables Cancel button ONLY for CONFIRMED future bookings and hides/disables it for CANCELLED or past bookings', async () => {
    render(<App />);

    const upcomingCard = (await screen.findByText('React Summit Live')).closest(
      'article'
    )!;
    const cancelledCard = screen.getByText('Jazz Evening').closest('article')!;
    const pastCard = screen.getByText('Past Tech Meetup').closest('article')!;

    expect(
      within(upcomingCard).getByRole('button', { name: /cancel/i })
    ).toBeEnabled();

    const cancelledBtn = within(cancelledCard).queryByRole('button', {
      name: /cancel/i,
    });
    if (cancelledBtn) {
      expect(cancelledBtn).toBeDisabled();
    } else {
      expect(cancelledBtn).toBeNull();
    }

    const pastBtn = within(pastCard).queryByRole('button', {
      name: /cancel/i,
    });
    if (pastBtn) {
      expect(pastBtn).toBeDisabled();
    } else {
      expect(pastBtn).toBeNull();
    }
  });

  it('cancels an eligible booking, updates status to CANCELLED, disables cancel, and shows confirmation', async () => {
    mockAxiosInstance.post.mockResolvedValueOnce({
      data: {
        booking: {
          ...sampleBookings[0],
          status: 'CANCELLED',
          cancelledAt: new Date().toISOString(),
        },
      },
    });

    const user = userEvent.setup();
    render(<App />);

    const upcomingCard = (await screen.findByText('React Summit Live')).closest(
      'article'
    )!;

    await user.click(
      within(upcomingCard).getByRole('button', { name: /cancel/i })
    );

    const confirmBtn = screen.queryByRole('button', {
      name: /confirm cancel/i,
    });
    if (confirmBtn) {
      await user.click(confirmBtn);
    }

    await waitFor(() => {
      expect(mockAxiosInstance.post).toHaveBeenCalledWith(
        '/bookings/bkg-1/cancel'
      );
    });

    expect(
      await screen.findByText(/booking cancelled|successfully cancelled/i)
    ).toBeInTheDocument();

    expect(
      within(upcomingCard).getByText(/^CANCELLED$/i)
    ).toBeInTheDocument();
    const remainingCancelBtn = within(upcomingCard).queryByRole('button', {
      name: /cancel/i,
    });
    if (remainingCancelBtn) {
      expect(remainingCancelBtn).toBeDisabled();
    }
  });

  it('displays an inline error alert when cancellation fails', async () => {
    mockAxiosInstance.post.mockRejectedValueOnce({
      isAxiosError: true,
      response: {
        status: 400,
        data: { message: 'Cannot cancel a booking after the event has started' },
      },
    });

    const user = userEvent.setup();
    render(<App />);

    const upcomingCard = (await screen.findByText('React Summit Live')).closest(
      'article'
    )!;

    await user.click(
      within(upcomingCard).getByRole('button', { name: /cancel/i })
    );

    const confirmBtn = screen.queryByRole('button', {
      name: /confirm cancel/i,
    });
    if (confirmBtn) {
      await user.click(confirmBtn);
    }

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      /cannot cancel a booking after the event has started/i
    );
  });
});
