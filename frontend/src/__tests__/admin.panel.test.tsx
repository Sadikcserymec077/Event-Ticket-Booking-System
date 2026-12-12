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

const futureDate = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

const sampleAdminEvents: Event[] = [
  {
    id: 'evt-1',
    eventCode: 'EVT-101',
    name: 'React Summit',
    venue: 'Grand Arena',
    category: 'Technology',
    dateTime: futureDate(5),
    ticketPrice: 50,
    seatsAvailable: 100,
    createdAt: futureDate(-2),
    updatedAt: futureDate(-2),
  },
];

function mockUserRole(role: 'USER' | 'ADMIN', events: Event[] = sampleAdminEvents) {
  localStorage.setItem('token', `token-${role.toLowerCase()}`);
  window.history.pushState({}, '', '/admin');

  mockAxiosInstance.get.mockImplementation(async (url: string) => {
    if (url.includes('/auth/me')) {
      return {
        data: {
          user: {
            id: `${role.toLowerCase()}-1`,
            name: role === 'ADMIN' ? 'Admin Sam' : 'Regular Alice',
            email: `${role.toLowerCase()}@test.com`,
            role,
          },
        },
      };
    }
    if (url.includes('/events')) {
      return { data: { events } };
    }
    return { data: {} };
  });
}

describe('Admin Panel (/admin)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('redirects regular USER navigating to "/admin" back to "/" without showing admin controls', async () => {
    mockUserRole('USER');
    render(<App />);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/');
    });
    expect(
      screen.queryByRole('button', { name: /add event/i })
    ).not.toBeInTheDocument();
  });

  it('renders events management controls (Add Event, Edit, Delete, Add Seats) for ADMIN', async () => {
    mockUserRole('ADMIN');
    render(<App />);

    expect(await screen.findByText('React Summit')).toBeInTheDocument();
    expect(screen.getByText('EVT-101')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /add event/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /edit/i })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /add seats/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /delete/i })).toBeInTheDocument();
  });

  it('creates a new event via POST /events and displays 409 error on duplicate eventCode', async () => {
    mockUserRole('ADMIN');

    const createdEvent: Event = {
      id: 'evt-2',
      eventCode: 'EVT-202',
      name: 'Summer Jazz Fest',
      venue: 'Open Amphitheater',
      category: 'Concert',
      dateTime: '2026-12-28T19:00:00.000Z',
      ticketPrice: 75,
      seatsAvailable: 200,
      createdAt: futureDate(0),
      updatedAt: futureDate(0),
    };

    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText('React Summit')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /add event/i }));
    const dialog = await screen.findByRole('dialog');

    // First simulate a 409 duplicate eventCode error.
    mockAxiosInstance.post.mockRejectedValueOnce({
      isAxiosError: true,
      response: {
        status: 409,
        data: { message: 'Event with code "EVT-101" already exists' },
      },
    });

    await user.type(within(dialog).getByLabelText(/event code/i), 'EVT-101');
    await user.type(
      within(dialog).getByLabelText(/event name|^name$/i),
      'Summer Jazz Fest'
    );
    await user.type(
      within(dialog).getByLabelText(/venue/i),
      'Open Amphitheater'
    );
    await user.type(within(dialog).getByLabelText(/category/i), 'Concert');
    await user.type(
      within(dialog).getByLabelText(/date/i),
      '2026-12-28T19:00'
    );
    await user.type(within(dialog).getByLabelText(/price/i), '75');
    await user.type(within(dialog).getByLabelText(/seats/i), '200');

    await user.click(
      within(dialog).getByRole('button', { name: /create event|save event/i })
    );

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent(/already exists/i);

    // Now fix eventCode and succeed.
    mockAxiosInstance.post.mockResolvedValueOnce({
      data: { event: createdEvent },
    });

    const codeInput = within(dialog).getByLabelText(/event code/i);
    await user.clear(codeInput);
    await user.type(codeInput, 'EVT-202');

    await user.click(
      within(dialog).getByRole('button', { name: /create event|save event/i })
    );

    await waitFor(() => {
      expect(mockAxiosInstance.post).toHaveBeenLastCalledWith(
        '/events',
        expect.objectContaining({
          eventCode: 'EVT-202',
          name: 'Summer Jazz Fest',
          venue: 'Open Amphitheater',
          category: 'Concert',
          ticketPrice: 75,
          seatsAvailable: 200,
        })
      );
    });

    expect(await screen.findByText(/event created/i)).toBeInTheDocument();
    expect(screen.getByText('Summer Jazz Fest')).toBeInTheDocument();
  });

  it('edits an existing event with pre-populated values via PUT /events/:id', async () => {
    mockUserRole('ADMIN');

    const updatedEvent: Event = {
      ...sampleAdminEvents[0],
      name: 'React Summit Pro',
      ticketPrice: 85,
    };
    mockAxiosInstance.put.mockResolvedValueOnce({
      data: { event: updatedEvent },
    });

    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText('React Summit')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /edit/i }));
    const dialog = await screen.findByRole('dialog');

    const nameInput = within(dialog).getByLabelText(/event name|^name$/i);
    const priceInput = within(dialog).getByLabelText(/price/i);

    expect(nameInput).toHaveValue('React Summit');
    expect(priceInput).toHaveValue(50);

    await user.clear(nameInput);
    await user.type(nameInput, 'React Summit Pro');
    await user.clear(priceInput);
    await user.type(priceInput, '85');

    await user.click(
      within(dialog).getByRole('button', { name: /save changes|update event/i })
    );

    await waitFor(() => {
      expect(mockAxiosInstance.put).toHaveBeenCalledWith(
        '/events/evt-1',
        expect.objectContaining({
          name: 'React Summit Pro',
          ticketPrice: 85,
        })
      );
    });

    expect(await screen.findByText('React Summit Pro')).toBeInTheDocument();
    expect(screen.getByText(/\$85\.00/)).toBeInTheDocument();
  });

  it('adds seats via POST /events/:id/add-seats and updates displayed seatsAvailable', async () => {
    mockUserRole('ADMIN');

    mockAxiosInstance.post.mockResolvedValueOnce({
      data: {
        event: {
          ...sampleAdminEvents[0],
          seatsAvailable: 150,
        },
      },
    });

    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText('React Summit')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /add seats/i }));
    const dialog = await screen.findByRole('dialog');

    const seatsInput = within(dialog).getByLabelText(/seats to add|seats/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, '50');

    await user.click(
      within(dialog).getByRole('button', { name: /confirm|add seats/i })
    );

    await waitFor(() => {
      expect(mockAxiosInstance.post).toHaveBeenCalledWith(
        '/events/evt-1/add-seats',
        { seats: 50 }
      );
    });

    expect(await screen.findByText(/150/)).toBeInTheDocument();
  });

  it('deletes an event via DELETE /events/:id and removes it from the list', async () => {
    mockUserRole('ADMIN');

    mockAxiosInstance.delete.mockResolvedValueOnce({
      data: { message: 'Event deleted successfully' },
    });

    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText('React Summit')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /delete/i }));

    const confirmBtn = screen.queryByRole('button', {
      name: /confirm delete/i,
    });
    if (confirmBtn) {
      await user.click(confirmBtn);
    }

    await waitFor(() => {
      expect(mockAxiosInstance.delete).toHaveBeenCalledWith('/events/evt-1');
    });

    await waitFor(() => {
      expect(screen.queryByText('React Summit')).not.toBeInTheDocument();
    });
  });
});
