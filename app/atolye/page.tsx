import Link from 'next/link';
import { ArrowRight, GraduationCap, Presentation } from 'lucide-react';
import styles from './workshop.module.css';

export default function WorkshopHome() {
  return (
    <>
      <div className={styles.intro}>
        <h1>Canlı atölye</h1>
        <p>Ortak soru-cevap oturumuna katıl.</p>
      </div>
      <div className={styles.roles}>
        <Link href="/atolye/ogrenci/" className={styles.role}>
          <GraduationCap size={28} aria-hidden="true" />
          <div><h2>Öğrenci</h2><p>Açık soruları gör ve yanıtla.</p></div>
          <ArrowRight size={20} aria-hidden="true" />
        </Link>
        <Link href="/atolye/egitmen/" className={styles.role}>
          <Presentation size={28} aria-hidden="true" />
          <div><h2>Eğitmen</h2><p>Soruları yönet ve sonuçları izle.</p></div>
          <ArrowRight size={20} aria-hidden="true" />
        </Link>
      </div>
    </>
  );
}
