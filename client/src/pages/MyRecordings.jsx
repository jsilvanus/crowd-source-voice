import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../contexts/I18nContext';
import api from '../utils/api';

export default function MyRecordings() {
  const { t, language } = useI18n();
  const [recordings, setRecordings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    loadRecordings();
  }, []);

  const loadRecordings = async () => {
    try {
      const response = await api.get('/me/recordings');
      setRecordings(response.data);
    } catch (err) {
      setError(t('myRecordings.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const deleteRecording = async (id) => {
    if (!confirm(t('myRecordings.confirmDelete'))) {
      return;
    }

    setDeleting(id);
    try {
      await api.delete(`/recording/${id}`);
      setRecordings(recordings.filter(r => r.id !== id));
    } catch (err) {
      setError(t('myRecordings.deleteError'));
    } finally {
      setDeleting(null);
    }
  };

  const formatDate = (dateString) => {
    const locale = language === 'fi' ? 'fi-FI' : language === 'sv' ? 'sv-SE' : 'en-US';
    return new Date(dateString).toLocaleDateString(locale, {
      year: 'numeric',
      month: 'short',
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
        <h1 className="page-title">{t('myRecordings.title')}</h1>
        <p className="page-subtitle">{t('myRecordings.subtitle')}</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {recordings.length === 0 ? (
        <div className="card text-center">
          <h3>{t('myRecordings.noRecordings')}</h3>
          <p>{t('myRecordings.startContributing')}</p>
          <Link to="/" className="btn btn-primary mt-2">
            {t('myRecordings.browseCorpora')}
          </Link>
        </div>
      ) : (
        <div className="card">
          <div className="table-responsive" tabIndex={0} role="region" aria-label={t('myRecordings.title')}>
            <table className="table">
              <thead>
                <tr>
                  <th>{t('myRecordings.corpus')}</th>
                  <th>{t('myRecordings.prompt')}</th>
                  <th>{t('myRecordings.duration')}</th>
                  <th>{t('myRecordings.validations')}</th>
                  <th>{t('myRecordings.date')}</th>
                  <th>{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {recordings.map((recording) => (
                  <tr key={recording.id}>
                    <td>
                      <span className="badge badge-primary">{recording.corpus_name}</span>
                    </td>
                    <td style={{ maxWidth: '300px' }}>
                      <div style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}>
                        {recording.prompt_text}
                      </div>
                    </td>
                    <td>{recording.duration ? `${parseFloat(recording.duration).toFixed(1)}s` : '-'}</td>
                    <td>
                      <span className={`badge ${recording.validation_count >= 2 ? 'badge-success' : 'badge-warning'}`}>
                        {recording.validation_count || 0}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                      {formatDate(recording.created_at)}
                    </td>
                    <td>
                      <div className="flex gap-1">
                        <audio
                          src={recording.file_path}
                          controls
                          style={{ height: '30px', width: '150px' }}
                        />
                        <button
                          onClick={() => deleteRecording(recording.id)}
                          className="btn btn-danger btn-sm"
                          disabled={deleting === recording.id}
                        >
                          {deleting === recording.id ? '...' : t('common.delete')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card mt-4">
        <h3 className="card-title">{t('myRecordings.aboutQualityScores')}</h3>
        <p style={{ color: 'var(--text-secondary)' }}>
          {t('myRecordings.qualityScoresDesc')}
        </p>
        <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
          <em>{t('myRecordings.qualityScoresNote')}</em>
        </p>
      </div>
    </div>
  );
}
