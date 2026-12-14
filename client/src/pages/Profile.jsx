import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import api from '../utils/api';

export default function Profile() {
  const { user, logout, isValidator, hasValidatorRequest, requestValidatorAccess, cancelValidatorRequest } = useAuth();
  const { t, language } = useI18n();
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [updatingValidator, setUpdatingValidator] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteOption, setDeleteOption] = useState('delete');
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const response = await api.get('/me/stats');
      setStats(response.data);
    } catch (err) {
      setError(t('profile.loadStatsError'));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    setError('');

    try {
      if (deleteOption === 'anonymize') {
        await api.post('/me/anonymize');
      } else {
        await api.delete('/me');
      }

      await logout();
      navigate('/login');
    } catch (err) {
      setError(err.message || t('profile.deleteAccountError'));
      setDeleting(false);
    }
  };

  const handleExportData = async () => {
    setExporting(true);
    setError('');

    try {
      const response = await api.get('/me/export');
      const blob = new Blob([JSON.stringify(response.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `my-data-export-${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setMessage(t('profile.exportSuccess'));
    } catch (err) {
      setError(err.message || t('profile.exportError'));
    } finally {
      setExporting(false);
    }
  };

  const handleRequestValidator = async () => {
    setUpdatingValidator(true);
    setError('');
    setMessage('');
    try {
      await requestValidatorAccess();
      setMessage(t('dashboard.validatorRequestSent'));
    } catch (err) {
      setError(err.message || t('dashboard.validatorRequestError'));
    } finally {
      setUpdatingValidator(false);
    }
  };

  const handleCancelValidatorRequest = async () => {
    setUpdatingValidator(true);
    setError('');
    setMessage('');
    try {
      await cancelValidatorRequest();
      setMessage(t('dashboard.validatorRequestCancelled'));
    } catch (err) {
      setError(err.message || t('dashboard.validatorRequestError'));
    } finally {
      setUpdatingValidator(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return t('profile.notSet');
    const locale = language === 'fi' ? 'fi-FI' : language === 'sv' ? 'sv-SE' : 'en-US';
    return new Date(dateString).toLocaleDateString(locale, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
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
        <h1 className="page-title">{t('profile.title')}</h1>
        <p className="page-subtitle">{t('profile.subtitle')}</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="card">
        <h3 className="card-title">{t('profile.accountInfo')}</h3>
        <div style={{ marginTop: '1rem' }}>
          <div style={{ marginBottom: '0.5rem' }}>
            <strong>{t('profile.email')}:</strong> {user?.email}
          </div>
          <div style={{ marginBottom: '0.5rem' }}>
            <strong>{t('profile.role')}:</strong>{' '}
            <span className={`badge badge-${user?.role === 'admin' ? 'primary' : 'success'}`}>
              {user?.role === 'admin' ? t('admin.users.userAdmin') : t('admin.users.userRegular')}
            </span>
          </div>
          <div style={{ marginBottom: '0.5rem' }}>
            <strong>{t('profile.termsAccepted')}:</strong> {formatDate(user?.termsAcceptedAt)}
          </div>
          <div style={{ marginBottom: '0.5rem' }}>
            <strong>{t('profile.recordingConsent')}:</strong>{' '}
            {user?.recordingConsentAt ? (
              <span style={{ color: 'var(--success)' }}>{formatDate(user?.recordingConsentAt)}</span>
            ) : (
              <span style={{ color: 'var(--text-secondary)' }}>{t('profile.notYetGiven')}</span>
            )}
          </div>
          <div style={{ marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <strong>{t('profile.validatorStatus')}:</strong>{' '}
            {isValidator ? (
              <span className="badge badge-success">{t('profile.validatorEnabled')}</span>
            ) : hasValidatorRequest ? (
              <>
                <span className="badge badge-warning">{t('profile.validatorPending')}</span>
                <button
                  type="button"
                  onClick={handleCancelValidatorRequest}
                  className="btn btn-outline btn-sm"
                  disabled={updatingValidator}
                >
                  {t('dashboard.cancelValidatorRequest')}
                </button>
              </>
            ) : (
              <>
                <span style={{ color: 'var(--text-secondary)' }}>{t('profile.validatorNotEnabled')}</span>
                <button
                  type="button"
                  onClick={handleRequestValidator}
                  className="btn btn-outline btn-sm"
                  disabled={updatingValidator}
                >
                  {updatingValidator ? t('dashboard.requestingValidatorAccess') : t('dashboard.requestValidatorAccess')}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="card mt-4">
        <h3 className="card-title">{t('profile.privacyAndData')}</h3>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>
          {t('profile.viewPolicies')} <Link to="/privacy">{t('legal.privacyPolicy')}</Link> {t('auth.and')} <Link to="/terms">{t('legal.termsOfService')}</Link>.
        </p>
        <button
          onClick={handleExportData}
          className="btn btn-primary"
          disabled={exporting}
        >
          {exporting ? t('profile.exporting') : t('profile.exportMyData')}
        </button>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
          {t('profile.exportDescription')}
        </p>
      </div>

      {stats && (
        <div className="card mt-4">
          <h3 className="card-title">{t('profile.yourContributions')}</h3>
          <div className="stats-grid mt-2">
            <div className="stat-card">
              <div className="stat-value">{stats.total_recordings || 0}</div>
              <div className="stat-label">{t('profile.recordings')}</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{stats.total_validations || 0}</div>
              <div className="stat-label">{t('profile.validations')}</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{stats.corpora_contributed || 0}</div>
              <div className="stat-label">{t('profile.corpora')}</div>
            </div>
          </div>
        </div>
      )}

      <div className="card mt-4">
        <h3 className="card-title" style={{ color: 'var(--danger)' }}>{t('profile.dangerZone')}</h3>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>
          {t('profile.deleteWarning')}
        </p>
        <button
          onClick={() => setShowDeleteModal(true)}
          className="btn btn-danger"
        >
          {t('profile.deleteAccount')}
        </button>
      </div>

      {/* Delete Account Modal */}
      {showDeleteModal && (
        <div className="modal-overlay" onClick={() => setShowDeleteModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{t('profile.deleteAccount')}</h3>
              <button
                onClick={() => setShowDeleteModal(false)}
                className="modal-close"
              >
                X
              </button>
            </div>

            <p style={{ marginBottom: '1rem' }}>
              {t('profile.deleteModalPrompt')}
            </p>

            <div className="form-group">
              <label style={{ display: 'block', marginBottom: '0.75rem' }}>
                <input
                  type="radio"
                  name="deleteOption"
                  value="delete"
                  checked={deleteOption === 'delete'}
                  onChange={(e) => setDeleteOption(e.target.value)}
                  style={{ marginRight: '0.5rem' }}
                />
                <strong>{t('profile.deleteEverything')}</strong>
                <div style={{ marginLeft: '1.5rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  {t('profile.deleteEverythingDesc')}
                </div>
              </label>

              <label style={{ display: 'block' }}>
                <input
                  type="radio"
                  name="deleteOption"
                  value="anonymize"
                  checked={deleteOption === 'anonymize'}
                  onChange={(e) => setDeleteOption(e.target.value)}
                  style={{ marginRight: '0.5rem' }}
                />
                <strong>{t('profile.anonymizeRecordings')}</strong>
                <div style={{ marginLeft: '1.5rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  {t('profile.anonymizeDesc')}
                </div>
              </label>
            </div>

            <div className="flex gap-2" style={{ marginTop: '1.5rem' }}>
              <button
                onClick={() => setShowDeleteModal(false)}
                className="btn btn-outline"
                disabled={deleting}
              >
                {t('common.cancel')}
              </button>
              <button
                onClick={handleDeleteAccount}
                className="btn btn-danger"
                disabled={deleting}
              >
                {deleting ? t('profile.deleting') : t('profile.confirmDelete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
