import { useState, useEffect } from 'react';
import { useI18n } from '../../contexts/I18nContext';
import api from '../../utils/api';

export default function AdminExport() {
  const { t } = useI18n();
  const [corpora, setCorpora] = useState([]);
  const [stats, setStats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [exporting, setExporting] = useState(null);
  const [flaggedRecordings, setFlaggedRecordings] = useState([]);
  const [showFlagged, setShowFlagged] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [corporaRes, statsRes, flaggedRes] = await Promise.all([
        api.get('/corpus'),
        api.get('/export/stats'),
        api.get('/validation/flagged')
      ]);
      setCorpora(corporaRes.data);
      setStats(statsRes.data);
      setFlaggedRecordings(flaggedRes.data);
    } catch (err) {
      setError(t('admin.export.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async (corpusId, format, includeAll = false) => {
    setExporting(corpusId);
    setError('');

    try {
      const url = `/export?corpus_id=${corpusId}&format=${format}&include_all=${includeAll}`;

      if (format === 'csv') {
        const response = await api.get(url);
        // Create download link
        const blob = new Blob([response.data], { type: 'text/csv' });
        const downloadUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = `corpus-${corpusId}-dataset.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(downloadUrl);
        setMessage(t('admin.export.csvSuccess'));
      } else {
        const response = await api.get(url);
        // Create download link for JSON
        const blob = new Blob([JSON.stringify(response.data, null, 2)], { type: 'application/json' });
        const downloadUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = `corpus-${corpusId}-dataset.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(downloadUrl);
        setMessage(t('admin.export.jsonSuccess'));
      }
    } catch (err) {
      setError(err.message || t('admin.export.exportError'));
    } finally {
      setExporting(null);
    }
  };

  const formatDuration = (seconds) => {
    if (!seconds) return '-';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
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
        <h1 className="page-title">{t('admin.export.title')}</h1>
        <p className="page-subtitle">{t('admin.export.subtitle')}</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      {/* Export Stats */}
      <div className="card">
        <h3 className="card-title mb-2">{t('admin.export.statsTitle')}</h3>
        <div className="table-responsive" tabIndex={0} role="region" aria-label={t('admin.export.statsTitle')}>
          <table className="table">
            <thead>
              <tr>
                <th>{t('admin.export.corpus')}</th>
                <th>{t('admin.export.type')}</th>
                <th>{t('admin.export.totalRecordings')}</th>
                <th>{t('admin.export.exportable')}</th>
                <th>{t('admin.export.duration')}</th>
                <th>{t('admin.export.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {stats.map((stat) => (
                <tr key={stat.corpus_id}>
                  <td><strong>{stat.corpus_name}</strong></td>
                  <td>
                    <span className={`badge badge-${stat.type === 'text' ? 'primary' : 'warning'}`}>
                      {stat.type === 'text' ? t('dashboard.typeText') : t('dashboard.typeMusic')}
                    </span>
                  </td>
                  <td>{stat.total_recordings || 0}</td>
                  <td>
                    <span className="badge badge-success">
                      {stat.exportable_recordings || 0}
                    </span>
                  </td>
                  <td>{formatDuration(stat.total_duration_seconds)}</td>
                  <td>
                    <div className="flex gap-1">
                      <button
                        onClick={() => handleExport(stat.corpus_id, 'csv')}
                        className="btn btn-primary btn-sm"
                        disabled={exporting === stat.corpus_id || !stat.exportable_recordings}
                      >
                        {exporting === stat.corpus_id ? '...' : 'CSV'}
                      </button>
                      <button
                        onClick={() => handleExport(stat.corpus_id, 'json')}
                        className="btn btn-outline btn-sm"
                        disabled={exporting === stat.corpus_id || !stat.exportable_recordings}
                      >
                        JSON
                      </button>
                      <button
                        onClick={() => handleExport(stat.corpus_id, 'csv', true)}
                        className="btn btn-secondary btn-sm"
                        disabled={exporting === stat.corpus_id || !stat.total_recordings}
                        title={t('admin.export.exportAllTitle')}
                      >
                        {t('admin.export.all')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Export Format Info */}
      <div className="card mt-4">
        <h3 className="card-title">{t('admin.export.formatsTitle')}</h3>
        <div className="grid grid-2 mt-2">
          <div>
            <h4>{t('admin.export.csvFormat')}</h4>
            <pre style={{
              background: 'var(--background)',
              padding: '1rem',
              borderRadius: 'var(--radius)',
              fontSize: '0.875rem',
              overflow: 'auto'
            }}>
{`file,text
0001.wav,"Sample text here"
0002.wav,"Another sample"`}
            </pre>
          </div>
          <div>
            <h4>{t('admin.export.jsonFormat')}</h4>
            <pre style={{
              background: 'var(--background)',
              padding: '1rem',
              borderRadius: 'var(--radius)',
              fontSize: '0.875rem',
              overflow: 'auto'
            }}>
{`{
  "corpus": {...},
  "recordings": [
    {"file": "0001.wav", "text": "..."}
  ]
}`}
            </pre>
          </div>
        </div>
      </div>

      {/* Flagged Recordings */}
      <div className="card mt-4">
        <div className="card-header">
          <h3 className="card-title">{t('admin.export.flaggedTitle', { count: flaggedRecordings.length })}</h3>
          <button
            onClick={() => setShowFlagged(!showFlagged)}
            className="btn btn-outline btn-sm"
          >
            {showFlagged ? t('admin.export.hide') : t('admin.export.show')}
          </button>
        </div>
        <p style={{ color: 'var(--text-secondary)' }}>
          {t('admin.export.flaggedDesc')}
        </p>

        {showFlagged && flaggedRecordings.length > 0 && (
          <div className="table-responsive mt-2" tabIndex={0} role="region" aria-label={t('admin.export.flaggedTitle', { count: flaggedRecordings.length })}>
            <table className="table">
              <thead>
                <tr>
                  <th>{t('admin.export.corpus')}</th>
                  <th>{t('myRecordings.prompt')}</th>
                  <th>{t('admin.export.avgScore')}</th>
                  <th>{t('admin.export.validations')}</th>
                  <th>{t('admin.export.variance')}</th>
                  <th>{t('admin.export.audio')}</th>
                </tr>
              </thead>
              <tbody>
                {flaggedRecordings.slice(0, 20).map((rec) => (
                  <tr key={rec.id}>
                    <td>{rec.corpus_name}</td>
                    <td style={{ maxWidth: '200px' }}>
                      <div style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}>
                        {rec.prompt_text}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${rec.avg_score >= 4 ? 'badge-success' : 'badge-danger'}`}>
                        {parseFloat(rec.avg_score).toFixed(1)}
                      </span>
                    </td>
                    <td>{rec.validation_count}</td>
                    <td>{rec.score_variance}</td>
                    <td>
                      <audio src={rec.file_path} controls style={{ height: '30px', width: '150px' }} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quality Requirements */}
      <div className="card mt-4">
        <h3 className="card-title">{t('admin.export.qualityReqTitle')}</h3>
        <ul style={{ paddingLeft: '1.5rem', color: 'var(--text-secondary)' }}>
          <li>{t('admin.export.qualityReq1')}</li>
          <li>{t('admin.export.qualityReq2')}</li>
          <li>{t('admin.export.qualityReq3')}</li>
        </ul>
      </div>
    </div>
  );
}
