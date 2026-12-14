import type { Metadata } from 'next';
import { policies } from '@/lib/privacy';
import { LogoMark } from './logo';
import styles from './privacy.module.css';

type Language = keyof typeof policies;
type Scope = keyof typeof policies.tr;

function path(lang: Language, scope: Scope) {
  return `${lang === 'en' ? '/en' : ''}${scope === 'site' ? '' : '/turfline'}/privacy/`;
}

function title(lang: Language, scope: Scope) {
  return (scope === 'site' ? 'ACK Techs' : 'Turfline') +
    (lang === 'tr' ? ' Gizlilik Politikası' : ' Privacy Policy');
}

export function policyMetadata(lang: Language, scope: Scope): Metadata {
  const name = title(lang, scope);
  const description = policies[lang][scope][0][1];
  const url = path(lang, scope);
  return {
    title: name, description,
    alternates: { canonical: url, languages: { tr: path('tr', scope), en: path('en', scope) } },
    openGraph: { title: name, description, url, locale: lang === 'tr' ? 'tr_TR' : 'en_US' },
    twitter: { card: 'summary', title: name, description },
  };
}

export default function Privacy({ lang, scope }: { lang: Language; scope: Scope }) {
  const en = lang === 'en';
  const other = scope === 'site' ? 'turfline' : 'site';
  const language = en ? 'tr' : 'en';
  return (
    <main lang={lang} className={styles.policy}>
      <nav>
        <a href="/"><LogoMark /> ACK Techs</a>
        <a lang={language} hrefLang={language} href={path(language, scope)}>{en ? 'Türkçe' : 'English'}</a>
      </nav>
      <h1>{title(lang, scope)}</h1>
      <p><time dateTime="2026-12-14">{en ? 'Last updated on 14 December 2026' : 'Son güncelleme 14 Aralık 2026'}</time></p>
      <p>{en ? 'The data controller is Ali Çağlar Koçer (ACK Techs).' : 'Veri sorumlusu Ali Çağlar Koçer’dir (ACK Techs).'}{' '}
        <a href="mailto:founder@ack-techs.com">founder@ack-techs.com</a>
      </p>
      {policies[lang][scope].map(([heading, ...paragraphs]) => (
        <section key={heading}>
          <h2>{heading}</h2>
          {paragraphs.map(text => <p key={text}>{text}</p>)}
        </section>
      ))}
      <h2>{en ? 'Transfers and safeguards' : 'Aktarımlar ve koruma önlemleri'}</h2>
      <p>{en
        ? 'Providers may process information outside Türkiye. International transfers are subject to the conditions and safeguards required by applicable law, including Article 9 of Turkish Law No. 6698 where applicable. We limit access to those who need it for their work. We may share required records with competent authorities to meet legal obligations or retain them to establish, exercise or defend legal claims.'
        : 'Hizmet sağlayıcılar bilgileri Türkiye dışında işleyebilir. Yurt dışına aktarımlarda 6698 sayılı Kanun’un 9. maddesi dahil geçerli mevzuatın gerektirdiği koşul ve güvenceler uygulanır. Erişimi görevi gereği ihtiyaç duyanlarla sınırlarız. Yasal yükümlülüklerimiz için gerekli kayıtları yetkili makamlarla paylaşabilir veya bir hakkın tesisi, kullanılması veya korunması için saklayabiliriz.'}</p>
      <h2>{en ? 'Your rights and requests' : 'Haklarınız ve başvuru'}</h2>
      <p>{en
        ? 'Under Article 11 of Turkish Law No. 6698, you may ask whether we process your data, how and why we use it, and who receives it in Türkiye or abroad. You may request correction, deletion or destruction where applicable, notification of these actions to recipients, object to adverse results based solely on automated processing and seek compensation for damage caused by unlawful processing.'
        : '6698 sayılı Kanun’un 11. maddesi kapsamında verilerinizin işlenip işlenmediğini, nasıl ve hangi amaçla kullanıldığını, amacına uygun kullanılıp kullanılmadığını ve yurt içi veya dışındaki alıcılarını öğrenebilirsiniz. Düzeltme, koşulları varsa silme veya yok etme ve bunların alıcılara bildirilmesini isteyebilir, yalnızca otomatik analizle aleyhinize doğan sonuca itiraz edebilir ve hukuka aykırı işleme nedeniyle uğradığınız zararın giderilmesini talep edebilirsiniz.'}</p>
      <p>{en ? 'For questions or requests, email ' : 'Soru ve talepleriniz için '}
        <a href="mailto:founder@ack-techs.com">founder@ack-techs.com</a>
        {en ? '. We may need to verify your identity. Please do not send passwords or raw health records. We will publish updates on this page.' : ' adresine yazabilirsiniz. Kimliğinizi doğrulamamız gerekebilir. Lütfen parola veya ham sağlık kaydı göndermeyin. Güncellemeleri bu sayfada yayımlarız.'}
      </p>
      <footer><a href={path(lang, other)}>{title(lang, other)} →</a></footer>
    </main>
  );
}
