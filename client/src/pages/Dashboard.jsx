import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../contexts/I18nContext';
import { useAuth } from '../contexts/AuthContext';
import api from '../utils/api';

export default function Dashboard() {
  const { t } = useI18n();
  const { isValidator, hasValidatorRequest, requestValidatorAccess, cancelValidatorRequest } = useAuth();
  const [corpora, setCorpora] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [validatorMessage, setValidatorMessage] = useState('');
  const [updatingValidator, setUpdatingValidator] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [corporaRes, statsRes] = await Promise.all([
        api.get('/corpus'),
        api.get('/me/stats')
      ]);
      setCorpora(corporaRes.data);
      setStats(statsRes.data);
    } catch (err) {
      setError(t('dashboard.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const handleRequestValidator = async () => {
    setUpdatingValidator(true);
    setError('');
    setValidatorMessage('');
    try {
      await requestValidatorAccess();
      setValidatorMessage(t('dashboard.validatorRequestSent'));
    } catch (err) {
      setError(err.message || t('dashboard.validatorRequestError'));
    } finally {
      setUpdatingValidator(false);
    }
  };

  const handleCancelValidatorRequest = async () => {
    setUpdatingValidator(true);
    setError('');
    setValidatorMessage('');
    try {
      await cancelValidatorRequest();
      setValidatorMessage(t('dashboard.validatorRequestCancelled'));
    } catch (err) {
      setError(err.message || t('dashboard.validatorRequestError'));
    } finally {
      setUpdatingValidator(false);
    }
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
        <h1 className="page-title">{t('dashboard.title')}</h1>
        <p className="page-subtitle">{t('dashboard.subtitle')}</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {stats && (
        <div className="stats-grid mb-4">
          <div className="card stat-card">
            <div className="stat-value">{stats.total_recordings || 0}</div>
            <div className="stat-label">{t('dashboard.yourRecordings')}</div>
          </div>
          <div className="card stat-card">
            <div className="stat-value">{stats.total_validations || 0}</div>
            <div className="stat-label">{t('dashboard.validationsMade')}</div>
          </div>
          <div className="card stat-card">
            <div className="stat-value">{stats.corpora_contributed || 0}</div>
            <div className="stat-label">{t('dashboard.corporaContributed')}</div>
          </div>
        </div>
      )}

      <h2 className="mb-2">{t('dashboard.availableCorpora')}</h2>

      {corpora.length === 0 ? (
        <div className="card text-center">
          <p>{t('dashboard.noCorpora')}</p>
        </div>
      ) : (
        <div className="grid grid-3">
          {corpora.map((corpus) => (
            <div key={corpus.id} className="card">
              <div className="card-header">
                <h3 className="card-title">{corpus.name}</h3>
                <span className={`badge badge-${corpus.type === 'text' ? 'primary' : 'warning'}`}>
                  {corpus.type === 'text' ? t('dashboard.typeText') : t('dashboard.typeMusic')}
                </span>
              </div>

              {corpus.description && (
                <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                  {corpus.description}
                </p>
              )}

              <div style={{ marginBottom: '1rem' }}>
                <span className="badge badge-success">{corpus.language}</span>
              </div>

              <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                <div>{corpus.prompt_count || 0} {t('dashboard.prompts')}</div>
                <div>{corpus.recording_count || 0} {t('dashboard.recordings')}</div>
                <div>{corpus.validated_count || 0} {t('dashboard.validated')}</div>
              </div>

              <Link to={`/record/${corpus.id}`} className="btn btn-primary" style={{ width: '100%' }}>
                {t('dashboard.startRecording')}
              </Link>
            </div>
          ))}
        </div>
      )}

      <div className="card mt-4">
        <h3 className="card-title mb-2">{t('dashboard.validateRecordings')}</h3>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>
          {t('dashboard.validateDescription')}
        </p>
        {validatorMessage && <div className="alert alert-success mb-2">{validatorMessage}</div>}
        {isValidator ? (
          <Link to="/validate" className="btn btn-secondary">
            {t('dashboard.startValidating')}
          </Link>
        ) : hasValidatorRequest ? (
          <div className="flex gap-2" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="badge badge-warning">{t('dashboard.validatorRequestPending')}</span>
            <button
              type="button"
              onClick={handleCancelValidatorRequest}
              className="btn btn-outline btn-sm"
              disabled={updatingValidator}
            >
              {t('dashboard.cancelValidatorRequest')}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleRequestValidator}
            className="btn btn-secondary"
            disabled={updatingValidator}
          >
            {updatingValidator ? t('dashboard.requestingValidatorAccess') : t('dashboard.requestValidatorAccess')}
          </button>
        )}
      </div>
    </div>
  );
}
