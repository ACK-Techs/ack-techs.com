'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

const ID = 'G-N90GMF0C81';
const KEY = 'analytics-consent-v1';

declare global {
  interface Window {
    dataLayer: unknown[];
    gtag: (...args: unknown[]) => void;
  }
}

export default function AnalyticsConsent() {
  const pathname = usePathname();
  const en = pathname.startsWith('/en/');
  const workshop = pathname === '/atolye' || pathname.startsWith('/atolye/');
  const label = en ? 'Analytics cookies' : 'Analiz çerezleri';
  const [choice, setChoice] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const initialized = useRef(false);

  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(KEY); } catch {}
    setChoice(saved);
    setOpen(saved !== 'accepted' && saved !== 'rejected');
  }, []);

  useEffect(() => {
    if (choice !== 'accepted') return;
    if (!initialized.current) {
      initialized.current = true;
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', ID, { allow_google_signals: false, page_location: window.location.origin + window.location.pathname });
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${ID}`;
      document.head.appendChild(script);
    }
  }, [choice]);

  function choose(value: 'accepted' | 'rejected') {
    try { localStorage.setItem(KEY, value); } catch {}
    if (value === 'rejected' && initialized.current) {
      document.cookie.split(';').forEach((cookie) => {
        const name = cookie.trim().split('=')[0];
        if (name === '_ga' || name.startsWith('_ga_')) {
          document.cookie = `${name}=; Max-Age=0; path=/`;
          document.cookie = `${name}=; Max-Age=0; path=/; domain=.ack-techs.com`;
        }
      });
      window.location.reload();
      return;
    }
    setChoice(value);
    setOpen(false);
  }

  return <div lang={en ? 'en' : 'tr'} className={workshop ? 'workshop-cookie-controls' : undefined}>
    <button className="analytics-settings" onClick={() => setOpen(true)}>
      {en ? 'Cookie preferences' : 'Çerez tercihleri'}
    </button>
    {open && <section className="analytics-consent" aria-label={label} aria-live="polite">
      <p><strong>{label}</strong><br />
        {en
          ? 'With your consent, we use Google Analytics to measure visits and interactions. Data is shared with Google. You can change your choice at any time.'
          : 'İzninizle Google Analytics kullanarak ziyaretleri ve site etkileşimlerini ölçüyoruz. Veriler Google ile paylaşılır. Tercihinizi istediğiniz zaman değiştirebilirsiniz.'}{' '}
        <a href={en ? '/en/privacy/' : '/privacy/'}>{en ? 'Our privacy policy' : 'Gizlilik politikamız'}</a>
        {' · '}<a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">{en ? 'Google Privacy Policy' : 'Google gizlilik politikası'}</a>
      </p>
      <div>
        <button onClick={() => choose('rejected')}>{en ? 'Decline' : 'Reddet'}</button>
        <button onClick={() => choose('accepted')}>{en ? 'Accept' : 'Kabul et'}</button>
      </div>
    </section>}
  </div>;
}
