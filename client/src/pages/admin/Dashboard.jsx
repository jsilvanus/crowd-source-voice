import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../contexts/I18nContext';
import { useBranding } from '../../contexts/BrandingContext';
import api from '../../utils/api';
import { maskEmail } from '../../utils/maskEmail';

export default function AdminDashboard() {
  const { t, language } = useI18n();
  const { appName, logoUrl, setBranding } = useBranding();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revealedIds, setRevealedIds] = useState(() => new Set());
  const [brandName, setBrandName] = useState('');
  const [brandLogoUrl, setBrandLogoUrl] = useState('');
  const [brandMessage, setBrandMessage] = useState('');
  const [brandError, setBrandError] = useState('');
  const [savingBrand, setSavingBrand] = useState(false);

  useEffect(() => {
    setBrandName(appName || '');
    setBrandLogoUrl(logoUrl || '');
  }, [appName, logoUrl]);

  const toggleReveal = (id) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const response = await api.get('/admin/stats');
      setStats(response.data);
    } catch (err) {
      setError(err.message || t('admin.dashboard.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const handleSaveBranding = async (e) => {
    e.preventDefault();
    setSavingBrand(true);
    setBrandError('');
    setBrandMessage('');
    try {
      const payload = { appName: brandName };
      // Only send logoUrl if it changed from the current resolved logoUrl
      if (brandLogoUrl !== (logoUrl || '')) {
        payload.logoUrl = brandLogoUrl;
      }
      const response = await api.put('/admin/branding', payload);
      setBranding(response.data);
      setBrandMessage(t('admin.dashboard.brandingSaved'));
    } catch (err) {
      setBrandError(err.message || t('admin.dashboard.brandingError'));
    } finally {
      setSavingBrand(false);
    }
  };

  const handleUploadLogo = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSavingBrand(true);
    setBrandError('');
    setBrandMessage('');
    try {
      const formData = new FormData();
      formData.append('logo', file);
      const response = await api.upload('/admin/branding/logo', formData);
      setBranding(response.data);
      setBrandMessage(t('admin.dashboard.brandingSaved'));
    } catch (err) {
      setBrandError(err.message || t('admin.dashboard.brandingError'));
    } finally {
      setSavingBrand(false);
      e.target.value = '';
    }
  };

  const handleRemoveLogo = async () => {
    setSavingBrand(true);
    setBrandError('');
    setBrandMessage('');
    try {
      const response = await api.delete('/admin/branding/logo');
      setBranding(response.data);
      setBrandLogoUrl('');
      setBrandMessage(t('admin.dashboard.brandingSaved'));
    } catch (err) {
      setBrandError(err.message || t('admin.dashboard.brandingError'));
    } finally {
      setSavingBrand(false);
    }
  };

  const formatBytes = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">{t('admin.dashboard.title')}</h1>
        <p className="page-subtitle">{t('admin.dashboard.subtitle')}</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {stats && (
        <>
          {/* Main Stats */}
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-value">{stats.totalUsers}</div>
              <div className="stat-label">{t('admin.dashboard.totalUsers')}</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{stats.totalRecordings}</div>
              <div className="stat-label">{t('admin.dashboard.totalRecordings')}</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{stats.totalValidations}</div>
              <div className="stat-label">{t('admin.dashboard.totalValidations')}</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{stats.totalCorpora}</div>
              <div className="stat-label">{t('admin.dashboard.totalCorpora')}</div>
            </div>
          </div>

          {/* Disk Space */}
          {stats.diskSpace && (
            <div className="card mt-4">
              <h3 className="card-title">{t('admin.dashboard.storageUsed')}</h3>
              <div style={{ marginTop: '1rem' }}>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: '0.5rem',
                  fontSize: '0.875rem'
                }}>
                  <span>{formatBytes(stats.diskSpace.total - stats.diskSpace.available)} {t('admin.dashboard.used')}</span>
                  <span>{formatBytes(stats.diskSpace.available)} {t('admin.dashboard.free')}</span>
                </div>
                <div style={{
                  width: '100%',
                  height: 12,
                  backgroundColor: 'var(--border)',
                  borderRadius: 6,
                  overflow: 'hidden'
                }}>
                  <div style={{
                    width: `${stats.diskSpace.percentUsed}%`,
                    height: '100%',
                    backgroundColor: stats.diskSpace.isLow ? 'var(--danger)' : 'var(--primary)',
                    borderRadius: 6,
                    transition: 'width 0.3s ease'
                  }} />
                </div>
                {stats.diskSpace.isLow && (
                  <div className="alert alert-error mt-2" style={{ padding: '0.5rem 1rem' }}>
                    {t('admin.dashboard.lowDiskSpace', { min: stats.diskSpace.minRequiredMB })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Corpus Progress */}
          <div className="card mt-4">
            <h3 className="card-title">{t('admin.dashboard.corpusProgress')}</h3>
            {stats.corporaStats && stats.corporaStats.length > 0 ? (
              <div className="table-responsive mt-2" tabIndex={0} role="region" aria-label={t('admin.dashboard.corpusProgress')}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>{t('admin.corpora.name')}</th>
                      <th>{t('admin.corpora.language')}</th>
                      <th>{t('admin.dashboard.prompts')}</th>
                      <th>{t('admin.dashboard.recorded')}</th>
                      <th>{t('admin.dashboard.validated')}</th>
                      <th>{t('admin.dashboard.completion')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.corporaStats.map((corpus) => {
                      const completion = corpus.prompt_count > 0
                        ? Math.round((corpus.recording_count / corpus.prompt_count) * 100)
                        : 0;
                      return (
                        <tr key={corpus.id}>
                          <td>
                            <strong>{corpus.name}</strong>
                            <span className={`badge badge-${corpus.type === 'text' ? 'primary' : 'warning'} ml-1`} style={{ marginLeft: '0.5rem' }}>
                              {corpus.type}
                            </span>
                          </td>
                          <td>{corpus.language}</td>
                          <td>{corpus.prompt_count}</td>
                          <td>{corpus.recording_count}</td>
                          <td>{corpus.validated_count}</td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <div style={{
                                width: 80,
                                height: 8,
                                backgroundColor: 'var(--border)',
                                borderRadius: 4,
                                overflow: 'hidden'
                              }}>
                                <div style={{
                                  width: `${completion}%`,
                                  height: '100%',
                                  backgroundColor: 'var(--success)',
                                  borderRadius: 4
                                }} />
                              </div>
                              <span style={{ fontSize: '0.875rem' }}>{completion}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ color: 'var(--text-secondary)' }}>
                {t('admin.dashboard.noCorporaYet')}{' '}
                <Link to="/admin/corpora">{t('admin.dashboard.createOne')}</Link>{' '}
                {t('admin.dashboard.toGetStarted')}
              </p>
            )}
          </div>

          {/* Recent Activity */}
          {stats.recentRecordings && stats.recentRecordings.length > 0 && (
            <div className="card mt-4">
              <h3 className="card-title">{t('admin.dashboard.recentActivity')}</h3>
              <div className="table-responsive mt-2" tabIndex={0} role="region" aria-label={t('admin.dashboard.recentActivity')}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>{t('admin.users.user')}</th>
                      <th>{t('myRecordings.corpus')}</th>
                      <th>{t('myRecordings.duration')}</th>
                      <th>{t('myRecordings.date')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.recentRecordings.map((recording) => {
                      const isRevealed = revealedIds.has(recording.id);
                      return (
                        <tr key={recording.id}>
                          <td>
                            {recording.user_email ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <span>{isRevealed ? recording.user_email : maskEmail(recording.user_email)}</span>
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={() => toggleReveal(recording.id)}
                                  aria-label={isRevealed ? t('common.hideEmail') : t('common.showEmail')}
                                  style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
                                >
                                  {isRevealed ? t('common.hide') : t('common.show')}
                                </button>
                              </div>
                            ) : (
                              t('admin.dashboard.anonymous')
                            )}
                          </td>
                          <td>{recording.corpus_name}</td>
                          <td>{recording.duration?.toFixed(1)}s</td>
                          <td style={{ fontSize: '0.875rem' }}>
                            {new Date(recording.created_at).toLocaleString(language === 'fi' ? 'fi-FI' : language === 'sv' ? 'sv-SE' : 'en-US')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Site Branding */}
      <div className="card mt-4">
        <h3 className="card-title">{t('admin.dashboard.brandingTitle')}</h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1rem' }}>
          {t('admin.dashboard.brandingSubtitle')}
        </p>

        {brandError && <div className="alert alert-error">{brandError}</div>}
        {brandMessage && <div className="alert alert-success">{brandMessage}</div>}

        <form onSubmit={handleSaveBranding}>
          <div className="form-group">
            <label className="form-label" htmlFor="branding-app-name">
              {t('admin.dashboard.appNameLabel')}
            </label>
            <input
              id="branding-app-name"
              type="text"
              className="form-input"
              maxLength={100}
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder={t('nav.appTitle')}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="branding-logo-url">
              {t('admin.dashboard.logoUrlLabel')}
            </label>
            <input
              id="branding-logo-url"
              type="text"
              className="form-input"
              value={brandLogoUrl}
              onChange={(e) => setBrandLogoUrl(e.target.value)}
              placeholder="https://... or /logo.png"
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="branding-logo-file">
              {t('admin.dashboard.uploadLogoLabel')}
            </label>
            <input
              id="branding-logo-file"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleUploadLogo}
              disabled={savingBrand}
            />
          </div>

          {logoUrl && (
            <div style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <img src={logoUrl} alt="" className="header-logo" style={{ height: 40 }} />
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleRemoveLogo}
                disabled={savingBrand}
              >
                {t('admin.dashboard.removeLogo')}
              </button>
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={savingBrand}>
            {savingBrand ? t('common.loading') : t('common.save')}
          </button>
        </form>
      </div>
    </div>
  );
}
