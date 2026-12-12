import type {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  User,
} from '../types';
import { apiClient } from './client';

/**
 * Typed authentication API client functions matching backend `/api/auth` routes.
 */
export const authApi = {
  async login(payload: LoginRequest): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>('/auth/login', payload);
    return response.data;
  },

  async register(payload: RegisterRequest): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>(
      '/auth/register',
      payload
    );
    return response.data;
  },

  async getCurrentUser(): Promise<User> {
    const response = await apiClient.get<{ user: User }>('/auth/me');
    return response.data.user;
  },
};
