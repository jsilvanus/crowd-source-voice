import { useI18n } from '../contexts/I18nContext';

export default function PrivacyPolicy() {
  const { t } = useI18n();

  return (
    <div className="page">
      <div className="card" style={{ maxWidth: 800, margin: '0 auto' }}>
        <h1 className="page-title">{t('legal.privacyPolicy')}</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>
          {t('legal.lastUpdated')}: {t('legal.privacy.lastUpdatedDate')}
        </p>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.privacy.s1Title')}</h2>
          <p>{t('legal.privacy.s1Text')}</p>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.privacy.s2Title')}</h2>

          <h3>{t('legal.privacy.s2_1Title')}</h3>
          <p>{t('legal.privacy.s2_1Intro')}</p>
          <ul>
            {t('legal.privacy.s2_1Items').map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>

          <h3>{t('legal.privacy.s2_2Title')}</h3>
          <p>{t('legal.privacy.s2_2Intro')}</p>
          <ul>
            {t('legal.privacy.s2_2Items').map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>

          <h3>{t('legal.privacy.s2_3Title')}</h3>
          <p>{t('legal.privacy.s2_3Intro')}</p>
          <ul>
            {t('legal.privacy.s2_3Items').map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.privacy.s3Title')}</h2>
          <p>{t('legal.privacy.s3Intro')}</p>
          <ul>
            {t('legal.privacy.s3Items').map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.privacy.s4Title')}</h2>
          <p>{t('legal.privacy.s4Intro')}</p>
          <ul>
            {t('legal.privacy.s4Items').map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
          <p>{t('legal.privacy.s4Note')}</p>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.privacy.s5Title')}</h2>
          <p>{t('legal.privacy.s5Text')}</p>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.privacy.s6Title')}</h2>
          <p>{t('legal.privacy.s6Intro')}</p>
          <ul>
            {t('legal.privacy.s6Items').map((item, idx) => (
              <li key={idx}>
                <strong>{item.label}</strong> {item.text}
              </li>
            ))}
          </ul>
          <p>{t('legal.privacy.s6Note')}</p>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.privacy.s7Title')}</h2>
          <p>{t('legal.privacy.s7Intro')}</p>
          <ul>
            {t('legal.privacy.s7Items').map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.privacy.s8Title')}</h2>
          <p>{t('legal.privacy.s8Text')}</p>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.privacy.s9Title')}</h2>
          <p>{t('legal.privacy.s9Text')}</p>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.privacy.s10Title')}</h2>
          <p>{t('legal.privacy.s10Intro')}</p>
          <p>
            {t('legal.privacy.contactEmail')}<br />
            {t('legal.privacy.contactAddress')}
          </p>
        </section>
      </div>
    </div>
  );
}
