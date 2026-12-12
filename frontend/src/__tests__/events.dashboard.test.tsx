import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import type { Event } from '../types';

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

const futureDate = (daysAhead: number) =>
  new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

const pastDate = (daysAgo: number) =>
  new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

const sampleEvents: Event[] = [
  {
    id: 'evt-1',
    eventCode: 'EVT-101',
    name: 'React Summit Live',
    venue: 'Grand Arena',
    category: 'Technology',
    dateTime: futureDate(5),
    ticketPrice: 45,
    seatsAvailable: 10,
    createdAt: futureDate(-1),
    updatedAt: futureDate(-1),
  },
  {
    id: 'evt-2',
    eventCode: 'EVT-102',
    name: 'Midnight Rock Show',
    venue: 'Metro Stadium',
    category: 'Concert',
    dateTime: futureDate(8),
    ticketPrice: 80,
    seatsAvailable: 0,
    createdAt: futureDate(-1),
    updatedAt: futureDate(-1),
  },
];

function setupAuthenticatedUser() {
  localStorage.setItem('token', 'valid-user-token');
  window.history.pushState({}, '', '/');
}

describe('Events Dashboard, Search & Ticket Booking Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    setupAuthenticatedUser();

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
      if (url === '/events') {
        return { data: { events: sampleEvents } };
      }
      return { data: { events: [] } };
    });
  });

  it('renders loading state then displays upcoming events with code, venue, category, price, and seats', async () => {
    let resolveEvents!: (value: { data: { events: Event[] } }) => void;
    const deferredEvents = new Promise<{ data: { events: Event[] } }>(
      (resolve) => {
        resolveEvents = resolve;
      }
    );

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
      if (url === '/events') {
        return deferredEvents;
      }
      return { data: { events: [] } };
    });

    render(<App />);

    expect(await screen.findByText(/loading events/i)).toBeInTheDocument();

    resolveEvents({ data: { events: sampleEvents } });

    expect(await screen.findByText('React Summit Live')).toBeInTheDocument();
    expect(screen.getByText('EVT-101')).toBeInTheDocument();
    expect(screen.getByText('Grand Arena')).toBeInTheDocument();
    expect(screen.getByText('Technology')).toBeInTheDocument();
    expect(screen.getByText(/\$45\.00/)).toBeInTheDocument();
    expect(screen.getByText(/10\s+seats?\s+(available|left)/i)).toBeInTheDocument();
  });

  it('displays a friendly empty state when no upcoming events exist', async () => {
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
      return { data: { events: [] } };
    });

    render(<App />);

    expect(
      await screen.findByText(/no upcoming events|no events found/i)
    ).toBeInTheDocument();
  });

  it('filters events via GET /events/search with all filter fields and resets back to full upcoming list', async () => {
    const filteredResult: Event[] = [
      {
        id: 'evt-3',
        eventCode: 'EVT-303',
        name: 'Acoustic Rock Night',
        venue: 'Downtown Club',
        category: 'Concert',
        dateTime: futureDate(6),
        ticketPrice: 60,
        seatsAvailable: 15,
        createdAt: futureDate(-1),
        updatedAt: futureDate(-1),
      },
    ];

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
      if (url === '/events/search') {
        return { data: { events: filteredResult } };
      }
      if (url === '/events') {
        return { data: { events: sampleEvents } };
      }
      return { data: { events: [] } };
    });

    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText('React Summit Live')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event name|^name$/i), 'Rock');
    await user.type(screen.getByLabelText(/venue/i), 'Club');
    await user.type(screen.getByLabelText(/category/i), 'Concert');
    await user.type(screen.getByLabelText(/start date/i), '2026-12-15');
    await user.type(screen.getByLabelText(/end date/i), '2026-12-30');
    await user.type(screen.getByLabelText(/min price/i), '20');
    await user.type(screen.getByLabelText(/max price/i), '100');

    await user.click(screen.getByRole('button', { name: /search|apply filters/i }));

    await waitFor(() => {
      expect(mockAxiosInstance.get).toHaveBeenCalledWith(
        '/events/search',
        expect.objectContaining({
          params: expect.objectContaining({
            name: 'Rock',
            venue: 'Club',
            category: 'Concert',
            minPrice: '20',
            maxPrice: '100',
          }),
        })
      );
    });

    expect(await screen.findByText('Acoustic Rock Night')).toBeInTheDocument();
    expect(screen.queryByText('React Summit Live')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /reset|clear/i }));

    expect(await screen.findByText('React Summit Live')).toBeInTheDocument();
    expect(screen.queryByText('Acoustic Rock Night')).not.toBeInTheDocument();
  });

  it('enables Book button for available upcoming events and disables it for sold-out or past events', async () => {
    const eventsWithPast: Event[] = [
      ...sampleEvents,
      {
        id: 'evt-past',
        eventCode: 'EVT-OLD',
        name: 'Yesterday Gala',
        venue: 'Old Hall',
        category: 'Theater',
        dateTime: pastDate(1),
        ticketPrice: 35,
        seatsAvailable: 12,
        createdAt: pastDate(5),
        updatedAt: pastDate(5),
      },
    ];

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
      if (url === '/events') {
        return { data: { events: eventsWithPast } };
      }
      return { data: { events: [] } };
    });

    render(<App />);

    const availableCard = (await screen.findByText('React Summit Live')).closest(
      'article'
    )!;
    const soldOutCard = screen.getByText('Midnight Rock Show').closest('article')!;
    const pastCard = screen.getByText('Yesterday Gala').closest('article')!;

    expect(
      within(availableCard).getByRole('button', { name: /book/i })
    ).toBeEnabled();

    expect(
      within(soldOutCard).getByRole('button', { name: /sold out|book/i })
    ).toBeDisabled();
    expect(within(soldOutCard).getByText(/sold out/i)).toBeInTheDocument();

    expect(
      within(pastCard).getByRole('button', { name: /event started|book/i })
    ).toBeDisabled();
    expect(within(pastCard).getByText(/event started/i)).toBeInTheDocument();
  });

  it('opens booking modal with live total calculation, books tickets, and updates remaining seats', async () => {
    let currentSeats = 10;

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
      if (url === '/events') {
        return {
          data: {
            events: [{ ...sampleEvents[0], seatsAvailable: currentSeats }],
          },
        };
      }
      return { data: { events: [] } };
    });

    mockAxiosInstance.post.mockImplementationOnce(async () => {
      currentSeats = 8;
      return {
        data: {
          booking: {
            id: 'booking-1',
            userId: 'user-1',
            eventId: 'evt-1',
            tickets: 2,
            totalPrice: 90,
            status: 'CONFIRMED',
            bookedAt: new Date().toISOString(),
            cancelledAt: null,
          },
        },
      };
    });

    const user = userEvent.setup();
    render(<App />);

    const availableCard = (await screen.findByText('React Summit Live')).closest(
      'article'
    )!;
    await user.click(within(availableCard).getByRole('button', { name: /book/i }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('React Summit Live')).toBeInTheDocument();

    const quantityInput = within(dialog).getByLabelText(/tickets|quantity/i);
    expect(quantityInput).toHaveAttribute('min', '1');
    expect(quantityInput).toHaveAttribute('max', '10');
    expect(within(dialog).getByText(/\$45\.00/)).toBeInTheDocument();

    await user.clear(quantityInput);
    await user.type(quantityInput, '2');

    expect(within(dialog).getByText(/\$90\.00/)).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole('button', { name: /confirm booking/i })
    );

    await waitFor(() => {
      expect(mockAxiosInstance.post).toHaveBeenCalledWith(
        '/events/evt-1/book',
        { tickets: 2 }
      );
    });

    expect(
      await screen.findByText(/booking confirmed|successfully booked/i)
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/8\s+seats?\s+(available|left)/i)
    ).toBeInTheDocument();
  });

  it('displays an inline error alert inside the booking modal if the booking API fails', async () => {
    mockAxiosInstance.post.mockRejectedValueOnce({
      isAxiosError: true,
      response: {
        status: 409,
        data: { message: 'Not enough seats available for this event' },
      },
    });

    const user = userEvent.setup();
    render(<App />);

    const availableCard = (await screen.findByText('React Summit Live')).closest(
      'article'
    )!;
    await user.click(within(availableCard).getByRole('button', { name: /book/i }));

    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: /confirm booking/i })
    );

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent(/not enough seats available/i);
  });
});
