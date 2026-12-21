'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { limits, type StudentQuestion } from '@/workshop-api/contract';
import { api, ApiError, errorMessage, useLive } from './client';
import type { PanelProps } from './session';
import styles from './workshop.module.css';

type StudentData = { questions: StudentQuestion[]; selected: StudentQuestion | null };

export function Student({ name, onExpired, signOut, signingOut }: PanelProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<Set<string>>(new Set());
  const title = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  const path = 'student/questions/' + (selectedId ? '?selected=' + encodeURIComponent(selectedId) : '');
  const { data, current, error, refresh } = useLive<StudentData>(path, onExpired);

  useEffect(() => {
    setSelectedId(new URLSearchParams(window.location.search).get('soru'));
  }, []);

  useEffect(() => {
    if (moveFocus.current && title.current) {
      title.current.focus();
      moveFocus.current = false;
    }
  });

  function select(id: string | null) {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set('soru', id);
    else url.searchParams.delete('soru');
    window.history.replaceState(null, '', url);
    moveFocus.current = true;
    setSelectedId(id);
  }

  const question = data?.selected?.id === selectedId ? data.selected
    : data?.questions.find((item) => item.id === selectedId);

  return (
    <>
      <div className={styles.identity}>
        <span>{name}</span>
        <button className={styles.quiet} onClick={signOut} disabled={signingOut}>Çıkış yap</button>
      </div>
      {error && <p className={styles.error} role="status">{error} Yeniden bağlanılıyor…</p>}
      {selectedId ? (
        <section className={styles.studentDetail}>
          <button className={styles.back} onClick={() => select(null)}>← Açık sorulara dön</button>
          {question ? (
            <>
              <p className={styles.type}>{question.kind === 'choice' ? 'Çoktan seçmeli' : 'Açık uçlu'}</p>
              <h1 ref={title} tabIndex={-1}>{question.prompt}</h1>
              <AnswerForm
                key={selectedId}
                question={question}
                answered={question.answered || confirmed.has(question.id)}
                onExpired={onExpired}
                onSubmit={(saved) => {
                  if (saved) setConfirmed((previous) => new Set(previous).add(question.id));
                  refresh();
                }}
              />
            </>
          ) : <h1 ref={title} tabIndex={-1}>{current ? 'Soru bulunamadı' : 'Soru yükleniyor…'}</h1>}
        </section>
      ) : (
        <>
          <div className={styles.listTitle}>
            <h1 ref={title} tabIndex={-1}>Açık sorular</h1>
            {data && <span className={styles.count}>{data.questions.length} soru</span>}
          </div>
          {!data && !error && <p role="status" className={styles.empty}>Sorular yükleniyor…</p>}
          {data?.questions.length === 0 && (
            <p className={styles.empty}>Şu anda açık soru yok. Eğitmen soru açtığında burada görünecek.</p>
          )}
          <ul className={styles.questionList}>
            {data?.questions.map((item) => (
              <li key={item.id}>
                <button className={styles.questionLink} onClick={() => select(item.id)}>
                  <span>
                    <span className={styles.type}>{item.kind === 'choice' ? 'Çoktan seçmeli' : 'Açık uçlu'}</span>
                    <strong>{item.prompt}</strong>
                  </span>
                  {(item.answered || confirmed.has(item.id)) && (
                    <span className={styles.answered}><Check size={16} aria-hidden="true" /> Yanıtlandı</span>
                  )}
                  <ArrowRight size={19} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function AnswerForm({ question, answered, onSubmit, onExpired }: {
  question: StudentQuestion;
  answered: boolean;
  onSubmit: (saved: boolean) => void;
  onExpired: () => void;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const closed = question.status === 'closed';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const answer = question.kind === 'choice' ? { choice: Number(form.get('choice')) } : { text: form.get('text') };
    setBusy(true);
    setError('');
    try {
      await api('student/questions/' + question.id + '/answer/', { method: 'POST', body: JSON.stringify(answer) });
      onSubmit(true);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) onExpired();
      else {
        setError(errorMessage(failure));
        onSubmit(false);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.answerArea}>
      <div role="status">
        {closed && <p className={styles.notice}>Bu soru kapatıldı.</p>}
        {answered && <p className={styles.answered}><Check size={18} aria-hidden="true" /> Yanıtlandı</p>}
      </div>
      {!closed && !answered && (
        <form className={styles.form} onSubmit={submit}>
          {question.kind === 'choice' ? (
            <fieldset className={styles.choices}>
              <legend>Bir şık seç</legend>
              {question.options.map((option, index) => (
                <label className={styles.choice} key={option}>
                  <input type="radio" name="choice" value={index} required />
                  <span>{option}</span>
                </label>
              ))}
            </fieldset>
          ) : (
            <label>Yanıtın<textarea name="text" required maxLength={limits.answer} rows={5} /></label>
          )}
          {error && <p className={styles.error} role="alert">{error}</p>}
          <button className={styles.primary} disabled={busy}>{busy ? 'Gönderiliyor…' : 'Yanıtı gönder'}</button>
        </form>
      )}
    </div>
  );
}
