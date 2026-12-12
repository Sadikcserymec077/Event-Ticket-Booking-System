import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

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

describe('Frontend Authentication & Protected Routing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    window.history.pushState({}, '', '/');

    mockAxiosInstance.get.mockImplementation(async (url: string) => {
      if (url.includes('/events')) {
        return { data: { events: [] } };
      }
      if (url.includes('/bookings/me')) {
        return { data: { bookings: [] } };
      }
      return { data: {} };
    });
  });

  it('redirects unauthenticated users visiting "/" to "/login"', async () => {
    window.history.pushState({}, '', '/');
    render(<App />);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });
    expect(
      screen.getByRole('heading', { name: /sign in|log in/i })
    ).toBeInTheDocument();
  });

  it('allows a user to sign in, stores the token, and navigates to "/"', async () => {
    window.history.pushState({}, '', '/login');
    mockAxiosInstance.post.mockResolvedValueOnce({
      data: {
        token: 'jwt-alice-token',
        user: {
          id: 'user-1',
          name: 'Alice Johnson',
          email: 'alice@test.com',
          role: 'USER',
        },
      },
    });

    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText(/email/i), 'alice@test.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /sign in|log in/i }));

    await waitFor(() => {
      expect(mockAxiosInstance.post).toHaveBeenCalledWith('/auth/login', {
        email: 'alice@test.com',
        password: 'Password123!',
      });
    });

    expect(localStorage.getItem('token')).toBe('jwt-alice-token');
    await waitFor(() => {
      expect(window.location.pathname).toBe('/');
    });
    expect(screen.getByText(/Alice Johnson/i)).toBeInTheDocument();
  });

  it('displays an inline error alert when login fails with 401 invalid credentials', async () => {
    window.history.pushState({}, '', '/login');
    mockAxiosInstance.post.mockRejectedValueOnce({
      isAxiosError: true,
      response: {
        status: 401,
        data: { message: 'Invalid email or password' },
      },
    });

    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText(/email/i), 'alice@test.com');
    await user.type(screen.getByLabelText(/password/i), 'WrongPass1!');
    await user.click(screen.getByRole('button', { name: /sign in|log in/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/invalid email or password/i);
    expect(window.location.pathname).toBe('/login');
  });

  it('validates registration inputs client-side before calling the API and registers valid users', async () => {
    window.history.pushState({}, '', '/register');
    const user = userEvent.setup();
    render(<App />);

    // Empty fields must fail client-side without calling the API.
    await user.click(
      screen.getByRole('button', { name: /create account|register|sign up/i })
    );
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(mockAxiosInstance.post).not.toHaveBeenCalled();

    // Short password (< 6 characters) must fail client-side without calling the API.
    await user.type(screen.getByLabelText(/name/i), 'Bob Builder');
    await user.type(screen.getByLabelText(/email/i), 'bob@test.com');
    await user.type(screen.getByLabelText(/password/i), '12345');
    await user.click(
      screen.getByRole('button', { name: /create account|register|sign up/i })
    );

    const shortPwAlert = await screen.findByRole('alert');
    expect(shortPwAlert).toHaveTextContent(/6 characters/i);
    expect(mockAxiosInstance.post).not.toHaveBeenCalled();

    // Valid registration submits and redirects to "/".
    mockAxiosInstance.post.mockResolvedValueOnce({
      data: {
        token: 'jwt-bob-token',
        user: {
          id: 'user-2',
          name: 'Bob Builder',
          email: 'bob@test.com',
          role: 'USER',
        },
      },
    });

    const passwordInput = screen.getByLabelText(/password/i);
    await user.clear(passwordInput);
    await user.type(passwordInput, 'Password123!');
    await user.click(
      screen.getByRole('button', { name: /create account|register|sign up/i })
    );

    await waitFor(() => {
      expect(mockAxiosInstance.post).toHaveBeenCalledWith('/auth/register', {
        name: 'Bob Builder',
        email: 'bob@test.com',
        password: 'Password123!',
      });
    });

    expect(localStorage.getItem('token')).toBe('jwt-bob-token');
    await waitFor(() => {
      expect(window.location.pathname).toBe('/');
    });
  });

  it('displays an inline error alert when registration fails with 409 duplicate email', async () => {
    window.history.pushState({}, '', '/register');
    mockAxiosInstance.post.mockRejectedValueOnce({
      isAxiosError: true,
      response: {
        status: 409,
        data: { message: 'Email is already registered' },
      },
    });

    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText(/name/i), 'Alice Duplicate');
    await user.type(screen.getByLabelText(/email/i), 'alice@test.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(
      screen.getByRole('button', { name: /create account|register|sign up/i })
    );

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/already registered/i);
    expect(window.location.pathname).toBe('/register');
  });

  it('renders RBAC navbar links for USER vs ADMIN and logs out cleanly to "/login"', async () => {
    // 1. Authenticated regular USER: Admin Panel link must NOT appear.
    localStorage.setItem('token', 'token-user');
    mockAxiosInstance.get.mockImplementation(async (url: string) => {
      if (url.includes('/auth/me')) {
        return {
          data: {
            user: {
              id: 'user-1',
              name: 'Regular Alice',
              email: 'alice@test.com',
              role: 'USER',
            },
          },
        };
      }
      return { data: { events: [] } };
    });

    const { unmount } = render(<App />);

    expect(await screen.findByText(/Regular Alice/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /events/i })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /my bookings/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /admin/i })
    ).not.toBeInTheDocument();

    unmount();

    // 2. Authenticated ADMIN: Admin badge + Admin Panel link appear, Logout clears session.
    localStorage.setItem('token', 'token-admin');
    mockAxiosInstance.get.mockImplementation(async (url: string) => {
      if (url.includes('/auth/me')) {
        return {
          data: {
            user: {
              id: 'admin-1',
              name: 'Admin Sam',
              email: 'sam@test.com',
              role: 'ADMIN',
            },
          },
        };
      }
      return { data: { events: [] } };
    });

    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText(/Admin Sam/i)).toBeInTheDocument();
    expect(screen.getByText(/^ADMIN$/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /events/i })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /my bookings/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /admin/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /log ?out/i }));

    expect(localStorage.getItem('token')).toBeNull();
    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });
  });
});
