import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import type { User } from '../types';

// Mock localStorage
const localStorageMock = {
  store: {} as Record<string, string>,
  getItem: vi.fn((key: string) => localStorageMock.store[key] || null),
  setItem: vi.fn((key: string, value: string) => { localStorageMock.store[key] = value; }),
  removeItem: vi.fn((key: string) => { delete localStorageMock.store[key]; }),
  clear: vi.fn(() => { localStorageMock.store = {}; }),
};

vi.stubGlobal('localStorage', localStorageMock);

// Mock the authApi module before importing the store
vi.mock('../api/auth', () => ({
  login: vi.fn(),
  register: vi.fn(),
}));

// Import after mocking
import { useAuthStore } from './authStore';
import * as authApi from '../api/auth';

// Helper to create a mock user with all required fields
const createMockUser = (overrides: Partial<User> = {}): User => ({
  id: '1',
  organization_id: 'org-1',
  username: 'testuser',
  email: 'test@example.com',
  display_name: 'Test User',
  role: 'admin',
  status: 'active',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
  ...overrides,
});

describe('useAuthStore', () => {
  beforeEach(() => {
    localStorageMock.clear();
    vi.clearAllMocks();
    // Reset store state
    act(() => {
      useAuthStore.setState({
        user: null,
        token: null,
        loading: false,
      });
    });
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('initial state', () => {
    it('should initialize with null user and token from localStorage', () => {
      const state = useAuthStore.getState();
      expect(state.user).toBeNull();
      expect(state.token).toBeNull();
    });
  });

  describe('login', () => {
    it('should set loading to true when login starts', async () => {
      const mockUser = createMockUser();
      const mockToken = 'new-token';

      vi.mocked(authApi.login).mockResolvedValue({
        user: mockUser,
        token: mockToken,
      });

      act(() => {
        useAuthStore.getState().login('test@example.com', 'password');
      });

      expect(useAuthStore.getState().loading).toBe(true);
    });

    it('should update user and token on successful login', async () => {
      const mockUser = createMockUser();
      const mockToken = 'new-token';

      vi.mocked(authApi.login).mockResolvedValue({
        user: mockUser,
        token: mockToken,
      });

      await act(async () => {
        await useAuthStore.getState().login('test@example.com', 'password');
      });

      const state = useAuthStore.getState();
      expect(state.user).toEqual(mockUser);
      expect(state.token).toBe(mockToken);
      expect(state.loading).toBe(false);
    });

    it('should save token and user to localStorage on successful login', async () => {
      const mockUser = createMockUser();
      const mockToken = 'new-token';

      vi.mocked(authApi.login).mockResolvedValue({
        user: mockUser,
        token: mockToken,
      });

      await act(async () => {
        await useAuthStore.getState().login('test@example.com', 'password');
      });

      expect(localStorageMock.setItem).toHaveBeenCalledWith('token', mockToken);
      expect(localStorageMock.setItem).toHaveBeenCalledWith('user', JSON.stringify(mockUser));
    });

    it('should set loading to false on login failure', async () => {
      vi.mocked(authApi.login).mockRejectedValue(new Error('Login failed'));

      await act(async () => {
        try {
          await useAuthStore.getState().login('test@example.com', 'wrong-password');
        } catch {
          // Expected error
        }
      });

      expect(useAuthStore.getState().loading).toBe(false);
    });
  });

  describe('logout', () => {
    it('should clear user and token from state', () => {
      const mockUser = createMockUser();
      act(() => {
        useAuthStore.setState({
          user: mockUser,
          token: 'token',
        });
      });

      act(() => {
        useAuthStore.getState().logout();
      });

      const state = useAuthStore.getState();
      expect(state.user).toBeNull();
      expect(state.token).toBeNull();
    });

    it('should remove user and token from localStorage', () => {
      const mockUser = createMockUser();
      act(() => {
        useAuthStore.setState({
          user: mockUser,
          token: 'token',
        });
      });

      act(() => {
        useAuthStore.getState().logout();
      });

      expect(localStorageMock.removeItem).toHaveBeenCalledWith('token');
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('user');
    });
  });

  describe('loadUser', () => {
    it('should load user from localStorage if available', () => {
      const mockUser = createMockUser();
      localStorageMock.setItem('user', JSON.stringify(mockUser));
      localStorageMock.setItem('token', 'test-token');

      act(() => {
        useAuthStore.getState().loadUser();
      });

      const state = useAuthStore.getState();
      expect(state.user).toEqual(mockUser);
      expect(state.token).toBe('test-token');
    });

    it('should clear invalid user data from localStorage', () => {
      localStorageMock.setItem('user', 'invalid-json');
      localStorageMock.setItem('token', 'test-token');

      act(() => {
        useAuthStore.getState().loadUser();
      });

      const state = useAuthStore.getState();
      expect(state.user).toBeNull();
      expect(state.token).toBeNull();
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('user');
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('token');
    });
  });
});