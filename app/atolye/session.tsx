'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { limits, type Role } from '@/workshop-api/contract';
import { api, ApiError, errorMessage } from './client';
import { Instructor } from './instructor';
import { Student } from './student';
import styles from './workshop.module.css';

export default function WorkshopSession({ role }: { role: Role }) {
  const [session, setSession] = useState<{ name: string } | null>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const instructor = role === 'instructor';
  const resource = role + '/session/';

  useEffect(() => {
    const controller = new AbortController();
    api<{ name: string }>(resource, { signal: controller.signal })
      .then((active) => { if (!controller.signal.aborted) setSession(active); })
      .catch((failure) => {
        if (controller.signal.aborted) return;
        if (!(failure instanceof ApiError && failure.status === 401)) setError(errorMessage(failure));
        setSession(null);
      });
    return () => controller.abort();
  }, [resource]);

  const expire = useCallback(() => {
    setSession(null);
    setError('Oturum sona erdi. Tekrar giriş yap.');
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const body = { name: form.get('name'), ...(instructor && { password: form.get('password') }) };
      setSession(await api<{ name: string }>(resource, { method: 'POST', body: JSON.stringify(body) }));
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    setError('');
    try {
      await api(resource, { method: 'DELETE' });
      setSession(null);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  if (session === undefined) return <p className={styles.loading} role="status">Oturum kontrol ediliyor…</p>;

  if (session) {
    const shared = { name: session.name, onExpired: expire, signOut, signingOut: busy };
    return (
      <>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {instructor ? <Instructor {...shared} /> : <Student {...shared} />}
      </>
    );
  }

  return (
    <div className={styles.entry}>
      <Link className={styles.back} href="/atolye/">← Atölye girişi</Link>
      <h1>{instructor ? 'Eğitmen girişi' : 'Atölyeye katıl'}</h1>
      <form className={styles.form} onSubmit={signIn}>
        <label>{instructor ? 'Kullanıcı adı' : 'Adın veya takma adın'}
          <input name="name" required maxLength={limits.name} autoComplete={instructor ? 'username' : 'nickname'} />
        </label>
        {instructor && <label>Şifre
          <input name="password" type="password" required maxLength={256} autoComplete="current-password" />
        </label>}
        {error && <p className={styles.error} role="alert">{error}</p>}
        <button className={styles.primary} disabled={busy}>{busy ? 'Bağlanıyor…' : instructor ? 'Giriş yap' : 'Katıl'}</button>
      </form>
    </div>
  );
}

export type PanelProps = {
  name: string;
  onExpired: () => void;
  signOut: () => void;
  signingOut: boolean;
};
