import { useState, useEffect, useRef } from 'react';
import { useI18n } from '../../contexts/I18nContext';
import api from '../../utils/api';
import ProgressBar from '../../components/ProgressBar';

export default function AdminCorpora() {
  const { t, language } = useI18n();
  const [corpora, setCorpora] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Create corpus modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    language: '',
    type: 'text',
    description: ''
  });
  const [creating, setCreating] = useState(false);

  // Upload modal
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadCorpusId, setUploadCorpusId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef(null);

  useEffect(() => {
    loadCorpora();
  }, []);

  const loadCorpora = async () => {
    try {
      const response = await api.get('/corpus');
      setCorpora(response.data);
    } catch (err) {
      setError(t('admin.corpora.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCorpus = async (e) => {
    e.preventDefault();
    setCreating(true);
    setError('');

    try {
      await api.post('/corpus', createForm);
      setMessage(t('admin.corpora.createSuccess'));
      setShowCreateModal(false);
      setCreateForm({ name: '', language: '', type: 'text', description: '' });
      loadCorpora();
    } catch (err) {
      setError(err.message || t('admin.corpora.createError'));
    } finally {
      setCreating(false);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    const file = fileInputRef.current?.files[0];
    if (!file || !uploadCorpusId) return;

    setUploading(true);
    setUploadProgress(0);
    setError('');

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await api.upload(`/corpus/${uploadCorpusId}/upload`, formData, {
        onProgress: (percent) => setUploadProgress(percent)
      });
      setMessage(t('admin.corpora.uploadSuccess', { count: response.data.promptsCreated }));
      setShowUploadModal(false);
      setUploadCorpusId(null);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
      loadCorpora();
    } catch (err) {
      setError(err.message || t('admin.corpora.uploadError'));
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteCorpus = async (id, name) => {
    if (!confirm(t('admin.corpora.confirmDelete', { name }))) {
      return;
    }

    try {
      await api.delete(`/corpus/${id}`);
      setMessage(t('admin.corpora.deleteSuccess'));
      loadCorpora();
    } catch (err) {
      setError(t('admin.corpora.deleteError'));
    }
  };

  const handleDownloadSource = async (id, name) => {
    try {
      const response = await api.get(`/corpus/${id}/source`);
      const { filename, content } = response.data;

      // Create download
      const blob = new Blob([content], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || `${name}-source.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || t('admin.corpora.noSourceError'));
    }
  };

  const formatDate = (dateString) => {
    const locale = language === 'fi' ? 'fi-FI' : language === 'sv' ? 'sv-SE' : 'en-US';
    return new Date(dateString).toLocaleDateString(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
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
      <div className="page-header flex flex-between items-center flex-wrap gap-2">
        <div>
          <h1 className="page-title">{t('admin.corpora.title')}</h1>
          <p className="page-subtitle">{t('admin.corpora.subtitle')}</p>
        </div>
        <button onClick={() => setShowCreateModal(true)} className="btn btn-primary">
          {t('admin.corpora.createCorpus')}
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      {corpora.length === 0 ? (
        <div className="card text-center">
          <h3>{t('admin.corpora.noCorpora')}</h3>
          <p>{t('admin.corpora.createFirst')}</p>
        </div>
      ) : (
        <div className="card">
          <div className="table-responsive" tabIndex={0} role="region" aria-label={t('admin.corpora.title')}>
            <table className="table">
              <thead>
                <tr>
                  <th>{t('admin.corpora.name')}</th>
                  <th>{t('admin.corpora.type')}</th>
                  <th>{t('admin.corpora.language')}</th>
                  <th>{t('admin.corpora.prompts')}</th>
                  <th>{t('admin.corpora.recordings')}</th>
                  <th>{t('admin.corpora.validated')}</th>
                  <th>{t('admin.corpora.created')}</th>
                  <th>{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {corpora.map((corpus) => (
                  <tr key={corpus.id}>
                    <td>
                      <strong>{corpus.name}</strong>
                      {corpus.description && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                          {corpus.description}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className={`badge badge-${corpus.type === 'text' ? 'primary' : 'warning'}`}>
                        {corpus.type === 'text' ? t('dashboard.typeText') : t('dashboard.typeMusic')}
                      </span>
                    </td>
                    <td>{corpus.language}</td>
                    <td>{corpus.prompt_count || 0}</td>
                    <td>{corpus.recording_count || 0}</td>
                    <td>{corpus.validated_count || 0}</td>
                    <td style={{ fontSize: '0.875rem' }}>{formatDate(corpus.created_at)}</td>
                    <td>
                      <div className="flex gap-1">
                        <button
                          onClick={() => {
                            setUploadCorpusId(corpus.id);
                            setShowUploadModal(true);
                          }}
                          className="btn btn-outline btn-sm"
                        >
                          {t('admin.corpora.upload')}
                        </button>
                        <button
                          onClick={() => handleDownloadSource(corpus.id, corpus.name)}
                          className="btn btn-secondary btn-sm"
                          title={t('admin.corpora.sourceTitle')}
                        >
                          {t('admin.corpora.source')}
                        </button>
                        <button
                          onClick={() => handleDeleteCorpus(corpus.id, corpus.name)}
                          className="btn btn-danger btn-sm"
                        >
                          {t('common.delete')}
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

      {/* Create Corpus Modal */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{t('admin.corpora.createCorpus')}</h3>
              <button onClick={() => setShowCreateModal(false)} className="modal-close">X</button>
            </div>

            <form onSubmit={handleCreateCorpus}>
              <div className="form-group">
                <label className="form-label">{t('admin.corpora.name')} *</label>
                <input
                  type="text"
                  className="form-input"
                  value={createForm.name}
                  onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  required
                  placeholder={t('admin.corpora.namePlaceholder')}
                />
              </div>

              <div className="form-group">
                <label className="form-label">{t('admin.corpora.language')} *</label>
                <input
                  type="text"
                  className="form-input"
                  value={createForm.language}
                  onChange={(e) => setCreateForm({ ...createForm, language: e.target.value })}
                  required
                  placeholder={t('admin.corpora.languagePlaceholder')}
                />
              </div>

              <div className="form-group">
                <label className="form-label">{t('admin.corpora.type')} *</label>
                <select
                  className="form-input"
                  value={createForm.type}
                  onChange={(e) => setCreateForm({ ...createForm, type: e.target.value })}
                >
                  <option value="text">{t('admin.corpora.typeText')}</option>
                  <option value="music">{t('admin.corpora.typeMusic')}</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">{t('admin.corpora.description')}</label>
                <textarea
                  className="form-input"
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  rows={3}
                  placeholder={t('admin.corpora.descriptionPlaceholder')}
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="btn btn-outline"
                  disabled={creating}
                >
                  {t('common.cancel')}
                </button>
                <button type="submit" className="btn btn-primary" disabled={creating}>
                  {creating ? t('admin.corpora.creating') : t('admin.corpora.createCorpus')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="modal-overlay" onClick={() => setShowUploadModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{t('admin.corpora.uploadFile')}</h3>
              <button onClick={() => setShowUploadModal(false)} className="modal-close">X</button>
            </div>

            <form onSubmit={handleUpload}>
              <div className="form-group">
                <label className="form-label">{t('admin.corpora.file')} *</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="form-input"
                  accept=".txt,.json,.csv,.abc"
                  required
                />
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                  {t('admin.corpora.supportedFormats')}
                </div>
              </div>

              <div className="alert alert-info">
                {t('admin.corpora.textSplit')}<br />
                {t('admin.corpora.musicSplit')}
              </div>

              {uploading && (
                <div style={{ marginBottom: '1rem' }}>
                  <ProgressBar progress={uploadProgress} />
                  <div style={{ textAlign: 'center', fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                    {uploadProgress < 100 ? t('admin.corpora.uploading') : t('admin.corpora.processing')}
                  </div>
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="btn btn-outline"
                  disabled={uploading}
                >
                  {t('common.cancel')}
                </button>
                <button type="submit" className="btn btn-primary" disabled={uploading}>
                  {uploading ? (uploadProgress < 100 ? t('admin.corpora.uploading') : t('admin.corpora.processing')) : t('admin.corpora.uploadAndProcess')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
