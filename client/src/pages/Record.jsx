import { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../utils/api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import AudioRecorder, { AUDIO_CONSTRAINTS } from '../utils/audioRecorder';
import Waveform, { StaticWaveform } from '../components/Waveform';
import ProgressBar from '../components/ProgressBar';

const AbcNotation = lazy(() => import('../components/AbcNotation'));

export default function Record() {
  const { corpusId } = useParams();
  const { hasRecordingConsent, giveRecordingConsent } = useAuth();
  const { t } = useI18n();
  const [consentLoading, setConsentLoading] = useState(false);

  const [corpus, setCorpus] = useState(null);
  const [prompt, setPrompt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Recording state
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [audioSamples, setAudioSamples] = useState(null);
  const [duration, setDuration] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [analysis, setAnalysis] = useState(null);

  // Waveform data for live visualization
  const [waveformData, setWaveformData] = useState(null);

  const recorderRef = useRef(null);
  const startTimeRef = useRef(null);
  const timerRef = useRef(null);
  const audioRef = useRef(null);

  useEffect(() => {
    loadCorpusAndPrompt();
  }, [corpusId]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        cancelAnimationFrame(timerRef.current);
      }
    };
  }, []);

  const loadCorpusAndPrompt = async () => {
    setLoading(true);
    setError('');
    try {
      const [corpusRes, promptRes] = await Promise.all([
        api.get(`/corpus/${corpusId}`),
        api.get(`/prompt?corpus_id=${corpusId}`)
      ]);
      setCorpus(corpusRes.data);
      setPrompt(promptRes.data.prompt);
    } catch (err) {
      setError(t('recording.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const loadNextPrompt = async () => {
    setAudioBlob(null);
    setAudioUrl(null);
    setAudioSamples(null);
    setDuration(0);
    setError('');
    setMessage('');
    setAnalysis(null);
    setWaveformData(null);

    try {
      const response = await api.get(`/prompt?corpus_id=${corpusId}`);
      setPrompt(response.data.prompt);
    } catch (err) {
      setError(t('recording.loadNextError'));
    }
  };

  const handleWaveformData = useCallback((data) => {
    setWaveformData(data);
  }, []);

  const isMusicCorpus = corpus?.type === 'music';
  const maxDuration = isMusicCorpus ? AUDIO_CONSTRAINTS.MUSIC_MAX_DURATION : AUDIO_CONSTRAINTS.MAX_DURATION;

  const startRecording = async () => {
    try {
      recorderRef.current = new AudioRecorder({
        onWaveformData: handleWaveformData,
        musicMode: isMusicCorpus
      });
      await recorderRef.current.start();

      startTimeRef.current = Date.now();
      setIsRecording(true);
      setError('');
      setAnalysis(null);

      // Update duration display
      const updateDuration = () => {
        if (recorderRef.current?.isRecording) {
          const elapsed = (Date.now() - startTimeRef.current) / 1000;
          setDuration(elapsed);

          // Warn if approaching max duration
          if (elapsed > maxDuration - 5 && elapsed < maxDuration) {
            // Will auto-stop at max
          }

          // Auto-stop at max duration
          if (elapsed >= maxDuration) {
            stopRecording();
            return;
          }

          timerRef.current = requestAnimationFrame(updateDuration);
        }
      };
      updateDuration();

    } catch (err) {
      setError(t('recording.microphoneError'));
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      cancelAnimationFrame(timerRef.current);
    }

    if (recorderRef.current?.isRecording) {
      const result = recorderRef.current.stop();
      setAudioBlob(result.blob);
      setAudioUrl(URL.createObjectURL(result.blob));
      setAudioSamples(result.samples);
      setDuration(result.duration);
      setAnalysis(result.analysis);
      setIsRecording(false);
      setWaveformData(null);

      console.log('Recording analysis:', result.analysis);
    }
  };

  const discardRecording = () => {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    setAudioBlob(null);
    setAudioUrl(null);
    setAudioSamples(null);
    setDuration(0);
    setAnalysis(null);
  };

  const submitRecording = async () => {
    if (!audioBlob || !prompt) return;

    // Check if recording is valid
    if (analysis && !analysis.isValid) {
      setError(t('recording.fixIssuesError'));
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setError('');

    try {
      const formData = new FormData();
      formData.append('audio', audioBlob, 'recording.wav');
      formData.append('prompt_id', prompt.id);
      formData.append('duration', duration.toFixed(2));

      await api.upload('/recording', formData, {
        onProgress: (percent) => setUploadProgress(percent)
      });

      setMessage(t('recording.submittedSuccess'));
      setUploadProgress(0);

      // Load next prompt after a short delay
      setTimeout(loadNextPrompt, 1500);

    } catch (err) {
      setError(err.message || t('recording.submitError'));
    } finally {
      setUploading(false);
    }
  };

  const skipPrompt = async () => {
    if (!prompt) return;

    try {
      await api.post(`/prompt/${prompt.id}/skip`);
      loadNextPrompt();
    } catch (err) {
      setError(t('recording.skipError'));
    }
  };

  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getIssueMessage = (issue) => {
    switch (issue.type) {
      case 'too_short':
        return t('recording.issues.too_short', {
          duration: duration.toFixed(1),
          min: AUDIO_CONSTRAINTS.MIN_DURATION
        });
      case 'too_long':
        return t('recording.issues.too_long', {
          duration: duration.toFixed(1),
          max: AUDIO_CONSTRAINTS.MAX_DURATION
        });
      case 'too_silent':
        return t('recording.issues.too_silent', {
          percent: Math.round((analysis?.silenceRatio || 0) * 100)
        });
      case 'too_quiet':
        return t('recording.issues.too_quiet');
      case 'clipping':
        return t('recording.issues.clipping');
      default:
        return issue.message;
    }
  };

  const handleGiveConsent = async () => {
    setConsentLoading(true);
    try {
      await giveRecordingConsent();
    } catch (err) {
      setError(t('recording.consentSaveError'));
    } finally {
      setConsentLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
      </div>
    );
  }

  // Show consent gate if user hasn't given recording consent
  if (!hasRecordingConsent) {
    return (
      <div className="page">
        <div className="page-header">
          <Link to="/" className="btn btn-outline btn-sm mb-2">
            {t('recording.backToDashboard')}
          </Link>
          <h1 className="page-title">{t('recording.consentRequired')}</h1>
        </div>

        <div className="card" style={{ maxWidth: 600, margin: '0 auto' }}>
          <h3>{t('recording.beforeRecording')}</h3>
          <p>{t('recording.readAndAccept')}</p>

          <div style={{
            background: 'var(--background)',
            border: '1px solid var(--border)',
            borderRadius: 8,
            padding: '1rem',
            marginBottom: '1rem',
            fontSize: '0.875rem'
          }}>
            <p><strong>{t('recording.consentAgreementIntro')}</strong></p>
            <ul style={{ paddingLeft: '1.5rem', marginTop: '0.5rem' }}>
              <li>{t('recording.consentItems.usage')}</li>
              <li>{t('recording.consentItems.sharing')}</li>
              <li>{t('recording.consentItems.anonymized')}</li>
              <li>{t('recording.consentItems.deletion')}</li>
              <li>{t('recording.consentItems.withdrawal')}</li>
            </ul>
          </div>

          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
            {t('recording.moreInfo')}{' '}
            <Link to="/privacy" target="_blank">{t('legal.privacyPolicy')}</Link>
            {' '}{t('auth.and')}{' '}
            <Link to="/terms" target="_blank">{t('legal.termsOfService')}</Link>.
          </p>

          {error && <div className="alert alert-error">{error}</div>}

          <div className="flex gap-2 mt-4 flex-wrap">
            <Link to="/" className="btn btn-outline">
              {t('recording.goBack')}
            </Link>
            <button
              onClick={handleGiveConsent}
              className="btn btn-primary"
              disabled={consentLoading}
            >
              {consentLoading ? t('recording.saving') : t('recording.agreeAndStart')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <Link to="/" className="btn btn-outline btn-sm mb-2">
          {t('recording.backToDashboard')}
        </Link>
        <h1 className="page-title">{corpus?.name || t('recording.title')}</h1>
        <p className="page-subtitle">
          {corpus?.language} - {corpus?.type === 'music' ? t('recording.musicNotation') : t('recording.textType')}
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      {!prompt ? (
        <div className="card text-center">
          <h3>{t('recording.allDone')}</h3>
          <p>{t('recording.completedAllPrompts')}</p>
          <Link to="/" className="btn btn-primary mt-2">
            {t('recording.backToDashboard')}
          </Link>
        </div>
      ) : (
        <div className="card recorder">
          {/* Prompt Display */}
          <div className={`prompt-display ${isMusicCorpus ? 'music' : ''}`}>
            {isMusicCorpus ? (
              <Suspense fallback={<pre style={{ margin: 0 }}>{prompt.text}</pre>}>
                <AbcNotation notation={prompt.text} />
              </Suspense>
            ) : (
              prompt.text
            )}
          </div>

          {/* Waveform Visualization */}
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}>
            {isRecording && waveformData && (
              <Waveform
                data={waveformData}
                width={500}
                height={80}
                isRecording={true}
                color="#ef4444"
              />
            )}
            {!isRecording && audioSamples && (
              <StaticWaveform
                samples={audioSamples}
                width={500}
                height={80}
              />
            )}
            {!isRecording && !audioSamples && (
              <div style={{
                width: '100%',
                maxWidth: 500,
                height: 80,
                background: 'var(--background)',
                border: '1px solid var(--border)',
                borderRadius: 8,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-secondary)',
                padding: '0 0.75rem'
              }}>
                {t('recording.clickToRecord')}
              </div>
            )}
          </div>

          {/* Recording Controls */}
          <div className="mb-4">
            {!isRecording && !audioBlob && (
              <button
                onClick={startRecording}
                className="btn btn-primary btn-lg record-btn"
                title={t('recording.startRecordingTitle')}
              >
                {t('recording.rec')}
              </button>
            )}

            {isRecording && (
              <>
                <button
                  onClick={stopRecording}
                  className="btn btn-danger btn-lg record-btn recording"
                  title={t('recording.stopRecordingTitle')}
                >
                  {t('recording.stop')}
                </button>
                <div style={{ marginTop: '1rem', fontSize: '1.5rem', fontWeight: 'bold' }}>
                  {formatDuration(duration)}
                  {duration > maxDuration - 5 && (
                    <span style={{ color: 'var(--warning)', fontSize: '0.875rem', marginLeft: '0.5rem' }}>
                      ({t('recording.maxDuration', { seconds: maxDuration })})
                    </span>
                  )}
                </div>
              </>
            )}

            {audioBlob && !isRecording && (
              <div>
                <audio
                  ref={audioRef}
                  src={audioUrl}
                  controls
                  style={{ width: '100%', marginBottom: '1rem' }}
                />

                {/* Audio Analysis Results */}
                {analysis && (
                  <div style={{ marginBottom: '1rem' }}>
                    {/* Issues/Warnings */}
                    {analysis.issues.length > 0 && (
                      <div style={{ marginBottom: '0.5rem' }}>
                        {analysis.issues.map((issue, idx) => (
                          <div
                            key={idx}
                            className={`alert ${['too_short', 'too_long', 'too_silent'].includes(issue.type) ? 'alert-error' : 'alert-info'}`}
                            style={{ marginBottom: '0.5rem', padding: '0.5rem 1rem' }}
                          >
                            {getIssueMessage(issue)}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Stats */}
                    <div style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '0.5rem 1rem',
                      justifyContent: 'center',
                      fontSize: '0.875rem',
                      color: 'var(--text-secondary)'
                    }}>
                      <span>{t('recording.duration')}: {formatDuration(duration)}</span>
                      <span>|</span>
                      <span>{t('recording.silence')}: {Math.round(analysis.silenceRatio * 100)}%</span>
                      <span>|</span>
                      <span>{t('recording.peak')}: {Math.round(analysis.peakAmplitude * 100)}%</span>
                      <span>|</span>
                      <span>WAV 16kHz</span>
                    </div>
                  </div>
                )}

                {uploading && (
                  <div style={{ marginBottom: '1rem', maxWidth: 300, margin: '0 auto 1rem' }}>
                    <ProgressBar progress={uploadProgress} />
                  </div>
                )}

                <div className="flex flex-center gap-2 flex-wrap">
                  <button
                    onClick={discardRecording}
                    className="btn btn-outline"
                    disabled={uploading}
                  >
                    {t('recording.reRecord')}
                  </button>
                  <button
                    onClick={submitRecording}
                    className="btn btn-success btn-lg"
                    disabled={uploading || (analysis && !analysis.isValid)}
                    title={analysis && !analysis.isValid ? t('recording.fixIssuesTitle') : ''}
                  >
                    {uploading ? `${t('recording.uploading')} ${uploadProgress}%` : t('recording.submitRecording')}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Skip Button */}
          {!audioBlob && (
            <button
              onClick={skipPrompt}
              className="btn btn-outline btn-sm"
              disabled={isRecording}
            >
              {t('recording.skipPrompt')}
            </button>
          )}
        </div>
      )}

      <div className="card mt-4">
        <h3 className="card-title">{t('recording.requirements')}</h3>
        <ul style={{ paddingLeft: '1.5rem', color: 'var(--text-secondary)' }}>
          <li>{t('recording.duration')}: {AUDIO_CONSTRAINTS.MIN_DURATION}s - {maxDuration}s</li>
          <li>{t('recording.silenceMax', { percent: Math.round(AUDIO_CONSTRAINTS.MAX_SILENCE_RATIO * 100) })}</li>
          <li>{t('recording.speakClearly')}</li>
          <li>{t('recording.quietEnvironment')}</li>
          {corpus?.type === 'music' && (
            <li>{t('recording.singNaturally')}</li>
          )}
        </ul>
      </div>
    </div>
  );
}
