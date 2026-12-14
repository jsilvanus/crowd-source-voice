import { useI18n } from '../contexts/I18nContext';

export default function TermsOfService() {
  const { t } = useI18n();

  return (
    <div className="page">
      <div className="card" style={{ maxWidth: 800, margin: '0 auto' }}>
        <h1 className="page-title">{t('legal.termsOfService')}</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>
          {t('legal.lastUpdated')}: {t('legal.terms.lastUpdatedDate')}
        </p>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.terms.s1Title')}</h2>
          <p>{t('legal.terms.s1Text')}</p>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.terms.s2Title')}</h2>
          <p>{t('legal.terms.s2Intro')}</p>
          <ul>
            {t('legal.terms.s2Items').map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.terms.s3Title')}</h2>
          <p>{t('legal.terms.s3Intro')}</p>
          <ul>
            {t('legal.terms.s3Items').map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.terms.s4Title')}</h2>

          <h3>{t('legal.terms.s4_1Title')}</h3>
          <p>{t('legal.terms.s4_1Intro')}</p>
          <ul>
            {t('legal.terms.s4_1Items').map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>

          <h3>{t('legal.terms.s4_2Title')}</h3>
          <p>{t('legal.terms.s4_2Text')}</p>

          <h3>{t('legal.terms.s4_3Title')}</h3>
          <p>{t('legal.terms.s4_3Text')}</p>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.terms.s5Title')}</h2>
          <p>{t('legal.terms.s5Intro')}</p>
          <ul>
            {t('legal.terms.s5Items').map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.terms.s6Title')}</h2>
          <p>{t('legal.terms.s6Intro')}</p>
          <ul>
            {t('legal.terms.s6Items').map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
          <p>{t('legal.terms.s6Note')}</p>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.terms.s7Title')}</h2>
          <p>{t('legal.terms.s7Text')}</p>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.terms.s8Title')}</h2>
          <p>{t('legal.terms.s8Intro')}</p>
          <ul>
            {t('legal.terms.s8Items').map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.terms.s9Title')}</h2>
          <p>{t('legal.terms.s9Text')}</p>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.terms.s10Title')}</h2>
          <p>{t('legal.terms.s10Text')}</p>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.terms.s11Title')}</h2>
          <p>{t('legal.terms.s11Text')}</p>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.terms.s12Title')}</h2>
          <p>{t('legal.terms.s12Text')}</p>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2>{t('legal.terms.s13Title')}</h2>
          <p>{t('legal.terms.s13Intro')}</p>
          <p>
            {t('legal.terms.contactEmail')}<br />
            {t('legal.terms.contactAddress')}
          </p>
        </section>
      </div>
    </div>
  );
}
