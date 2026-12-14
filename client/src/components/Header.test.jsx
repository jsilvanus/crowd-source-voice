import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Header from './Header';
import { ThemeProvider } from '../contexts/ThemeContext';
import { I18nProvider } from '../contexts/I18nContext';

const mockUseBranding = vi.hoisted(() => vi.fn(() => ({ appName: null, logoUrl: null })));
  vi.mock('../contexts/BrandingContext', async () => {
    const actual = await vi.importActual('../contexts/BrandingContext');
    return {
      ...actual,
      useBranding: mockUseBranding
    };
  });
// Mock the auth context
vi.mock('../contexts/AuthContext', async () => {
  const actual = await vi.importActual('../contexts/AuthContext');
  return {
    ...actual,
    useAuth: vi.fn()
  };
});

import { useAuth } from '../contexts/AuthContext';

const renderHeader = () => {
  return render(
    <BrowserRouter>
      <ThemeProvider>
        <I18nProvider>
          <Header />
        </I18nProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
};

describe('Header', () => {
  test('shows login and register links when not authenticated', () => {
    useAuth.mockReturnValue({
      user: null,
      isAuthenticated: false,
      isAdmin: false,
      logout: vi.fn()
    });

    renderHeader();

    expect(screen.getByText('Login')).toBeInTheDocument();
    expect(screen.getByText('Register')).toBeInTheDocument();
    expect(screen.queryByText('Dashboard')).not.toBeInTheDocument();
  });

  test('shows user navigation when authenticated without validate link for non-validators', () => {
    useAuth.mockReturnValue({
      user: { id: 1, email: 'test@example.com', role: 'user', isValidator: false },
      isAuthenticated: true,
      isAdmin: false,
      isValidator: false,
      logout: vi.fn()
    });

    renderHeader();

    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.queryByText('Validate')).not.toBeInTheDocument();
    expect(screen.getByText('My Recordings')).toBeInTheDocument();
    expect(screen.getByText('Profile')).toBeInTheDocument();
    expect(screen.getByText('Logout')).toBeInTheDocument();
    expect(screen.queryByText('Login')).not.toBeInTheDocument();
  });

  test('shows validate link for approved validators', () => {
    useAuth.mockReturnValue({
      user: { id: 1, email: 'validator@example.com', role: 'user', isValidator: true },
      isAuthenticated: true,
      isAdmin: false,
      isValidator: true,
      logout: vi.fn()
    });

    renderHeader();

    expect(screen.getByText('Validate')).toBeInTheDocument();
  });

  test('shows admin links when user is admin', () => {
    useAuth.mockReturnValue({
      user: { id: 1, email: 'admin@example.com', role: 'admin' },
      isAuthenticated: true,
      isAdmin: true,
      logout: vi.fn()
    });

    renderHeader();

    expect(screen.getByText('Corpora')).toBeInTheDocument();
    expect(screen.getByText('Export')).toBeInTheDocument();
  });

  test('does not show admin links for regular users', () => {
    useAuth.mockReturnValue({
      user: { id: 1, email: 'test@example.com', role: 'user' },
      isAuthenticated: true,
      isAdmin: false,
      logout: vi.fn()
    });

    renderHeader();

    expect(screen.queryByText('Corpora')).not.toBeInTheDocument();
    expect(screen.queryByText('Export')).not.toBeInTheDocument();
  });

  test('displays app logo', () => {
    useAuth.mockReturnValue({
      user: null,
      isAuthenticated: false,
      isAdmin: false,
      logout: vi.fn()
    });

    renderHeader();

    expect(screen.getByText('Voice Crowdsourcing')).toBeInTheDocument();
  });

  test('toggles mobile navigation menu with aria attributes and closes on Escape or link click', () => {
    useAuth.mockReturnValue({
      user: { id: 1, email: 'test@example.com', role: 'user', isValidator: false },
      isAuthenticated: true,
      isAdmin: false,
      isValidator: false,
      logout: vi.fn()
    });

    renderHeader();

    const toggleButton = screen.getByRole('button', { name: 'Open navigation menu' });
    const nav = screen.getByRole('navigation', { name: 'Primary navigation' });

    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');
    expect(toggleButton).toHaveAttribute('aria-controls', 'primary-navigation');
    expect(nav).not.toHaveClass('nav-open');

    // Open menu
    fireEvent.click(toggleButton);
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true');
    expect(toggleButton).toHaveAccessibleName('Close navigation menu');
    expect(nav).toHaveClass('nav-open');

    // Close on Escape
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');
    expect(nav).not.toHaveClass('nav-open');

    // Open again and close on nav link click
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    expect(nav).toHaveClass('nav-open');
    fireEvent.click(screen.getByText('My Recordings'));
    expect(nav).not.toHaveClass('nav-open');
    expect(screen.getByRole('button', { name: 'Open navigation menu' })).toHaveAttribute('aria-expanded', 'false');
  });
});
