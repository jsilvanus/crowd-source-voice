import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../contexts/I18nContext';
import { useAuth } from '../contexts/AuthContext';
import api from '../utils/api';

const AbcNotation = lazy(() => import('../components/AbcNotation'));

export default function Validate() {
  const { t } = useI18n();
  const { isValidator, hasValidatorRequest, requestValidatorAccess, cancelValidatorRequest } = useAuth();
  const [recording, setRecording] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [selectedScore, setSelectedScore] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [updatingValidator, setUpdatingValidator] = useState(false);
  const [stats, setStats] = useState(null);

  const audioRef = useRef(null);

  useEffect(() => {
    if (isValidator) {
      loadRecording();
      loadStats();
    } else {
      setLoading(false);
    }
  }, [isValidator]);

  const loadRecording = async () => {
    setLoading(true);
    setError('');
    setMessage('');
    setSelectedScore(null);

    try {
      const response = await api.get('/validation');
      setRecording(response.data.recording);
    } catch (err) {
      setError(t('validation.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const response = await api.get('/validation/stats');
      setStats(response.data);
    } catch (err) {
      // Ignore stats errors
    }
  };

  const submitValidation = async () => {
    if (!recording || selectedScore === null) return;

    setSubmitting(true);
    setError('');

    try {
      await api.post('/validation', {
        recording_id: recording.id,
        score: selectedScore
      });

      setMessage(t('validation.ratingSuccess'));
      loadStats();

      // Load next recording after a short delay
      setTimeout(loadRecording, 1000);

    } catch (err) {
      setError(err.message || t('validation.submitError'));
    } finally {
      setSubmitting(false);
    }
  };

  const skipRecording = () => {
    loadRecording();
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

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
      </div>
    );
  }

  if (!isValidator) {
    return (
      <div className="page">
        <div className="page-header">
          <h1 className="page-title">{t('validation.title')}</h1>
          <p className="page-subtitle">{t('validation.subtitle')}</p>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {message && <div className="alert alert-success">{message}</div>}

        <div className="card">
          <h3 className="card-title mb-2">{t('dashboard.validateRecordings')}</h3>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>
            {t('dashboard.validateDescription')}
          </p>
          {hasValidatorRequest ? (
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
              <Link to="/" className="btn btn-primary btn-sm">
                {t('recording.backToDashboard')}
              </Link>
            </div>
          ) : (
            <div className="flex gap-2" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleRequestValidator}
                className="btn btn-secondary"
                disabled={updatingValidator}
              >
                {updatingValidator ? t('dashboard.requestingValidatorAccess') : t('dashboard.requestValidatorAccess')}
              </button>
              <Link to="/" className="btn btn-outline">
                {t('recording.backToDashboard')}
              </Link>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">{t('validation.title')}</h1>
        <p className="page-subtitle">{t('validation.subtitle')}</p>
      </div>

      {stats && (
        <div className="stats-grid mb-4">
          <div className="card stat-card">
            <div className="stat-value">{stats.total_recordings || 0}</div>
            <div className="stat-label">{t('validation.totalRecordings')}</div>
          </div>
          <div className="card stat-card">
            <div className="stat-value">{stats.fully_validated || 0}</div>
            <div className="stat-label">{t('validation.fullyValidated')}</div>
          </div>
          <div className="card stat-card">
            <div className="stat-value">{stats.accepted_recordings || 0}</div>
            <div className="stat-label">{t('validation.accepted')}</div>
          </div>
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      {!recording ? (
        <div className="card text-center">
          <h3>{t('validation.allDone')}</h3>
          <p>{t('validation.noRecordings')}</p>
          <Link to="/" className="btn btn-primary mt-2">
            {t('recording.backToDashboard')}
          </Link>
        </div>
      ) : (
        <div className="card validation-card">
          {/* Corpus Info */}
          <div className="mb-2">
            <span className="badge badge-primary">{recording.corpus_name}</span>
            <span className="badge badge-success" style={{ marginLeft: '0.5rem' }}>
              {recording.language}
            </span>
          </div>

          {/* Prompt Display */}
          <div className={`prompt-display ${recording.prompt_type === 'music' ? 'music' : ''}`}>
            {recording.prompt_type === 'music' ? (
              <Suspense fallback={<pre style={{ margin: 0 }}>{recording.prompt_text}</pre>}>
                <AbcNotation notation={recording.prompt_text} />
              </Suspense>
            ) : (
              recording.prompt_text
            )}
          </div>

          {/* Audio Player */}
          <div className="mb-4">
            <audio
              ref={audioRef}
              src={recording.file_path}
              controls
              style={{ width: '100%' }}
            />
            {recording.duration && (
              <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                {t('recording.duration')}: {parseFloat(recording.duration).toFixed(1)}s
              </div>
            )}
          </div>

          {/* Score Selection */}
          <div className="mb-4">
            <h4 className="mb-2">{t('validation.rateRecording')}</h4>
            <div className="score-buttons">
              {[1, 2, 3, 4, 5].map((score) => (
                <button
                  key={score}
                  onClick={() => setSelectedScore(score)}
                  className={`btn btn-outline score-btn ${selectedScore === score ? 'selected' : ''}`}
                >
                  {score}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
              <span>{t('validation.ratingLabels.2')}</span>
              <span>{t('validation.ratingLabels.5')}</span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-center gap-2 flex-wrap">
            <button
              onClick={skipRecording}
              className="btn btn-outline"
              disabled={submitting}
            >
              {t('validation.skip')}
            </button>
            <button
              onClick={submitValidation}
              className="btn btn-primary btn-lg"
              disabled={selectedScore === null || submitting}
            >
              {submitting ? t('validation.submitting') : t('validation.submitRating')}
            </button>
          </div>
        </div>
      )}

      <div className="card mt-4">
        <h3 className="card-title">{t('validation.scoringGuidelines')}</h3>
        <ul style={{ paddingLeft: '1.5rem', color: 'var(--text-secondary)' }}>
          <li><strong>5 - {t('validation.ratingLabels.5')}:</strong> {t('validation.guidelines.5')}</li>
          <li><strong>4 - {t('validation.ratingLabels.4')}:</strong> {t('validation.guidelines.4')}</li>
          <li><strong>3 - {t('validation.ratingLabels.3')}:</strong> {t('validation.guidelines.3')}</li>
          <li><strong>2 - {t('validation.ratingLabels.2')}:</strong> {t('validation.guidelines.2')}</li>
          <li><strong>1 - {t('validation.guidelineUnusable')}:</strong> {t('validation.guidelines.1')}</li>
        </ul>
      </div>
    </div>
  );
}
