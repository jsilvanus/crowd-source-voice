import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AdminUsers from './Users';
import { I18nProvider } from '../../contexts/I18nContext';
import api from '../../utils/api';

vi.mock('../../utils/api', () => ({
  default: {
    get: vi.fn(),
    put: vi.fn(),
  },
}));

vi.mock('../../contexts/AuthContext', async () => {
  const actual = await vi.importActual('../../contexts/AuthContext');
  return {
    ...actual,
    useAuth: () => ({
      user: { id: 1, email: 'admin@example.com', role: 'admin' },
    }),
  };
});

const renderUsers = () =>
  render(
    <I18nProvider>
      <AdminUsers />
    </I18nProvider>
  );

describe('AdminUsers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('masks user emails by default, supports search, and toggles reveal per row', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        {
          id: 1,
          email: 'admin@example.com',
          role: 'admin',
          recording_count: 3,
          validation_count: 5,
          created_at: '2026-01-01T10:00:00Z',
        },
        {
          id: 2,
          email: 'singer@example.com',
          role: 'user',
          recording_count: 1,
          validation_count: 0,
          created_at: '2026-01-02T10:00:00Z',
        },
      ],
    });

    renderUsers();

    await waitFor(() => {
      expect(screen.getByText('User Management')).toBeInTheDocument();
    });

    expect(screen.queryByText('admin@example.com')).not.toBeInTheDocument();
    expect(screen.queryByText('singer@example.com')).not.toBeInTheDocument();
    expect(screen.getAllByText('***@***')).toHaveLength(2);

    const showButtons = screen.getAllByRole('button', { name: 'Show email' });
    fireEvent.click(showButtons[1]);

    expect(screen.getByText('singer@example.com')).toBeInTheDocument();
    expect(screen.queryByText('admin@example.com')).not.toBeInTheDocument();

    // Search still works while emails are masked
    const searchInput = screen.getByPlaceholderText('Search by email...');
    fireEvent.change(searchInput, { target: { value: 'singer' } });
    expect(screen.getByText('1 user matching "singer"')).toBeInTheDocument();

    const hideButton = screen.getByRole('button', { name: 'Hide email' });
    fireEvent.click(hideButton);
    expect(screen.queryByText('singer@example.com')).not.toBeInTheDocument();
  });

  test('allows admin to approve pending validator requests and toggle validator access', async () => {
    api.get.mockResolvedValue({
      data: [
        {
          id: 1,
          email: 'admin@example.com',
          role: 'admin',
          is_validator: false,
          validator_requested_at: null,
          recording_count: 3,
          validation_count: 5,
          created_at: '2026-01-01T10:00:00Z',
        },
        {
          id: 2,
          email: 'pending@example.com',
          role: 'user',
          is_validator: false,
          validator_requested_at: '2026-01-02T12:00:00Z',
          recording_count: 1,
          validation_count: 0,
          created_at: '2026-01-02T10:00:00Z',
        },
        {
          id: 3,
          email: 'regular@example.com',
          role: 'user',
          is_validator: false,
          validator_requested_at: null,
          recording_count: 0,
          validation_count: 0,
          created_at: '2026-01-03T10:00:00Z',
        },
      ],
    });
    api.put.mockResolvedValue({ data: {} });

    renderUsers();

    await waitFor(() => {
      expect(screen.getByText('1 user(s) waiting for validator approval.')).toBeInTheDocument();
    });

    expect(screen.getByText('Pending')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/admin/users/2/validator', { isValidator: true });
    });

    fireEvent.click(screen.getByRole('button', { name: 'Enable Validator' }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/admin/users/3/validator', { isValidator: true });
    });
  });
});
