import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import AdminDashboard from './Dashboard';
import { I18nProvider } from '../../contexts/I18nContext';
import api from '../../utils/api';

vi.mock('../../utils/api', () => ({
  default: {
    get: vi.fn(),
  },
}));

const renderDashboard = () =>
  render(
    <BrowserRouter>
      <I18nProvider>
        <AdminDashboard />
      </I18nProvider>
    </BrowserRouter>
  );

describe('AdminDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('masks recent activity emails by default and reveals/hides on click', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        totalUsers: 2,
        totalRecordings: 2,
        totalValidations: 1,
        totalCorpora: 1,
        corporaStats: [],
        recentRecordings: [
          {
            id: 10,
            user_email: 'alice@example.com',
            corpus_name: 'Corpus A',
            duration: 2.3,
            created_at: '2026-01-01T12:00:00Z',
          },
          {
            id: 11,
            user_email: null,
            corpus_name: 'Corpus A',
            duration: 1.5,
            created_at: '2026-01-01T12:05:00Z',
          },
        ],
      },
    });

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByText('Recent Activity')).toBeInTheDocument();
    });

    expect(screen.queryByText('alice@example.com')).not.toBeInTheDocument();
    expect(screen.getByText('***@***')).toBeInTheDocument();
    expect(screen.getByText('Anonymous')).toBeInTheDocument();

    const showButton = screen.getByRole('button', { name: 'Show email' });
    fireEvent.click(showButton);

    expect(screen.getByText('alice@example.com')).toBeInTheDocument();
    expect(screen.queryByText('***@***')).not.toBeInTheDocument();

    const hideButton = screen.getByRole('button', { name: 'Hide email' });
    fireEvent.click(hideButton);

    expect(screen.queryByText('alice@example.com')).not.toBeInTheDocument();
    expect(screen.getByText('***@***')).toBeInTheDocument();
  });
});
