import { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useBranding } from '../contexts/BrandingContext';
import { useTheme } from '../contexts/ThemeContext';
import { useI18n } from '../contexts/I18nContext';

export default function Header() {
  const { isAuthenticated, isAdmin, isValidator, logout } = useAuth();
  const { appName, logoUrl } = useBranding();
  const { theme, toggleTheme } = useTheme();
  const { t, language, setLanguage, languages } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef(null);
  const menuToggleRef = useRef(null);

  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        menuToggleRef.current?.focus();
      }
    };

    const handlePointerDown = (e) => {
      if (headerRef.current && !headerRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [menuOpen]);

  const handleLogout = async () => {
    closeMenu();
    await logout();
    navigate('/login');
  };

  return (
    <header className="header" ref={headerRef}>
      <div className="container header-content">
        <div className="header-bar">
          <Link to="/" className="logo" onClick={closeMenu}>
            {logoUrl && <img src={logoUrl} alt="" className="header-logo" />}
            <span>{appName || t('nav.appTitle')}</span>
          </Link>

          <button
            ref={menuToggleRef}
            type="button"
            className="btn btn-outline btn-sm menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
            aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <span aria-hidden="true">{menuOpen ? '✕' : '☰'}</span>
          </button>
        </div>

        <nav
          id="primary-navigation"
          className={`nav ${menuOpen ? 'nav-open' : ''}`}
          aria-label={t('nav.primaryNavigation')}
        >
          <div className="nav-links">
            {isAuthenticated ? (
              <>
                <NavLink to="/" onClick={closeMenu}>{t('nav.dashboard')}</NavLink>
                {isValidator && <NavLink to="/validate" onClick={closeMenu}>{t('nav.validate')}</NavLink>}
                <NavLink to="/my-recordings" onClick={closeMenu}>{t('nav.myRecordings')}</NavLink>

                {isAdmin && (
                  <>
                    <NavLink to="/admin/dashboard" onClick={closeMenu}>{t('nav.admin')}</NavLink>
                    <NavLink to="/admin/corpora" onClick={closeMenu}>{t('nav.corpora')}</NavLink>
                    <NavLink to="/admin/users" onClick={closeMenu}>{t('nav.users')}</NavLink>
                    <NavLink to="/admin/export" onClick={closeMenu}>{t('nav.export')}</NavLink>
                  </>
                )}

                <NavLink to="/profile" onClick={closeMenu}>{t('nav.profile')}</NavLink>
              </>
            ) : (
              <>
                <NavLink to="/login" onClick={closeMenu}>{t('nav.login')}</NavLink>
                <NavLink to="/register" onClick={closeMenu}>{t('nav.register')}</NavLink>
              </>
            )}
          </div>

          <div className="nav-utilities">
            {isAuthenticated && (
              <button type="button" onClick={handleLogout} className="btn btn-outline btn-sm nav-logout">
                {t('nav.logout')}
              </button>
            )}

            {/* Language Selector */}
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="btn btn-outline btn-sm nav-lang-select"
              aria-label={t('nav.selectLanguage')}
            >
              {languages.map(({ code, flag, name }) => (
                <option key={code} value={code}>
                  {flag} {name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={toggleTheme}
              className="btn btn-outline btn-sm nav-theme-toggle"
              aria-label={theme === 'light' ? t('nav.switchToDark') : t('nav.switchToLight')}
              title={theme === 'light' ? t('nav.switchToDark') : t('nav.switchToLight')}
            >
              {theme === 'light' ? '🌙' : '☀️'}
            </button>
          </div>
        </nav>
      </div>
    </header>
  );
}
