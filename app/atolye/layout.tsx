import type { Metadata } from 'next';
import Link from 'next/link';
import { LogoMark } from '@/components/logo';
import styles from './workshop.module.css';

export const metadata: Metadata = {
  title: 'Canlı Atölye | ACK Techs',
  description: 'ACK Techs canlı atölye soru-cevap oturumu.',
  robots: { index: false, follow: false },
};

export default function WorkshopLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.workshop}>
      <header className={styles.topbar}>
        <div className={styles.shell}>
          <Link href="/" className={styles.brand}><LogoMark /> ACK Techs</Link>
          <Link href="/atolye/" className={styles.topLink}>Atölye</Link>
        </div>
      </header>
      <main className={styles.shell}>{children}</main>
    </div>
  );
}
