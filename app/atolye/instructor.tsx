'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { limits, type InstructorQuestion, type QuestionKind } from '@/workshop-api/contract';
import { api, ApiError, errorMessage, useLive } from './client';
import type { PanelProps } from './session';
import styles from './workshop.module.css';

export function Instructor({ name, onExpired, signOut, signingOut }: PanelProps) {
  const { data, error, refresh } = useLive<InstructorQuestion[]>('instructor/questions/', onExpired);

  return (
    <>
      <div className={styles.identity}>
        <span>{name}</span>
        <button className={styles.quiet} onClick={signOut} disabled={signingOut}>Çıkış yap</button>
      </div>
      <div className={styles.listTitle}>
        <h1>Eğitmen paneli</h1>
        {data && <span className={styles.count}>{data.filter((item) => item.status === 'open').length} açık soru</span>}
      </div>
      <div className={styles.dashboard}>
        <QuestionForm onSaved={refresh} onExpired={onExpired} />
        <section className={styles.results} aria-labelledby="results-title">
          <h2 id="results-title">Sorular ve sonuçlar</h2>
          {error && <p className={styles.error} role="status">{error} Yeniden bağlanılıyor…</p>}
          {!data && !error && <p role="status" className={styles.empty}>Sorular yükleniyor…</p>}
          {data?.length === 0 && <p className={styles.empty}>Henüz soru yok. İlk soruyu oluştur.</p>}
          <ul className={styles.questionList}>
            {data?.map((question) => (
              <Result key={question.id} question={question} onSaved={refresh} onExpired={onExpired} />
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

function QuestionForm({ onSaved, onExpired }: { onSaved: () => void; onExpired: () => void }) {
  const [kind, setKind] = useState<QuestionKind>('choice');
  const [options, setOptions] = useState([0, 1]);
  const nextOption = useRef(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const status = submitter instanceof HTMLButtonElement && submitter.value === 'draft' ? 'draft' : 'open';
    setBusy(true);
    setError('');
    try {
      await api('instructor/questions/', {
        method: 'POST',
        body: JSON.stringify({ kind, prompt: form.get('prompt'), options: form.getAll('option'), status }),
      });
      formElement.reset();
      setOptions([0, 1]);
      setKind('choice');
      onSaved();
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) onExpired();
      else setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.editor}>
      <h2>Yeni soru</h2>
      <form className={styles.form} onSubmit={submit}>
        <label>Soru türü
          <select name="kind" value={kind} onChange={(event) => setKind(event.target.value as QuestionKind)}>
            <option value="choice">Çoktan seçmeli</option>
            <option value="text">Açık uçlu</option>
          </select>
        </label>
        <label>Soru metni<textarea name="prompt" required rows={3} maxLength={limits.prompt} /></label>
        {kind === 'choice' && (
          <fieldset className={styles.choices}>
            <legend>Şıklar</legend>
            {options.map((option, index) => (
              <div className={styles.option} key={option}>
                <label>
                  <span>Şık {index + 1}</span>
                  <input name="option" required maxLength={limits.option} />
                </label>
                <button
                  className={styles.iconButton}
                  type="button"
                  disabled={options.length <= 2}
                  aria-label={`Şık ${index + 1} sil`}
                  onClick={() => setOptions(options.filter((id) => id !== option))}
                ><Trash2 size={18} aria-hidden="true" /></button>
              </div>
            ))}
            <button
              type="button"
              className={styles.secondary}
              disabled={options.length >= limits.options}
              onClick={() => setOptions([...options, nextOption.current++])}
            ><Plus size={16} aria-hidden="true" /> Şık ekle</button>
          </fieldset>
        )}
        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.formActions}>
          <button type="submit" className={styles.primary} disabled={busy}>
            {busy ? 'Kaydediliyor…' : 'Oluştur ve aç'}
          </button>
          <button type="submit" value="draft" className={styles.secondary} disabled={busy}>Taslak kaydet</button>
        </div>
      </form>
    </section>
  );
}

const statusLabel = { draft: 'Taslak', open: 'Açık', closed: 'Kapalı' };

function Result({ question, onSaved, onExpired }: {
  question: InstructorQuestion;
  onSaved: () => void;
  onExpired: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const open = question.status === 'open';

  async function changeStatus() {
    setBusy(true);
    setError('');
    try {
      await api('instructor/questions/' + question.id + '/', {
        method: 'PATCH', body: JSON.stringify({ status: open ? 'closed' : 'open' }),
      });
      onSaved();
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) onExpired();
      else setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className={styles.result}>
      <div className={styles.resultHeader}>
        <div>
          <p className={styles.type}>{question.kind === 'choice' ? 'Çoktan seçmeli' : 'Açık uçlu'}</p>
          <h3>{question.prompt}</h3>
        </div>
        <span className={open ? styles.activeStatus : styles.count}>{statusLabel[question.status]}</span>
      </div>
      <div className={styles.resultActions}>
        <span>{question.total} yanıt</span>
        <button type="button" className={styles.secondary} onClick={changeStatus} disabled={busy}>
          {busy ? 'Güncelleniyor…' : open ? 'Soruyu kapat' : question.status === 'closed' ? 'Yeniden aç' : 'Soruyu aç'}
        </button>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <details className={styles.details}>
        <summary>{question.kind === 'choice' ? 'Oy dağılımı' : 'Yazılı yanıtlar'}</summary>
        {question.kind === 'choice' ? (
          <ul className={styles.votes}>
            {question.options.map((option, index) => {
              const votes = question.votes[index];
              const percentage = question.total ? Math.round(100 * votes / question.total) : 0;
              return <li key={option}>
                <div><span>{option}</span><span>{votes} oy (%{percentage})</span></div>
                <progress value={votes} max={Math.max(1, question.total)} aria-label={option} />
              </li>;
            })}
          </ul>
        ) : question.responses.length ? (
          <ul className={styles.responses}>
            {question.responses.map((response, index) => (
              <li key={index}><strong>{response.name}</strong><p>{response.text}</p></li>
            ))}
          </ul>
        ) : <p className={styles.noAnswers}>Henüz yazılı yanıt yok.</p>}
      </details>
    </li>
  );
}
