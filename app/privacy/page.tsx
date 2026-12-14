import Privacy, { policyMetadata } from '@/components/privacy';

export const metadata = policyMetadata('tr', 'site');

export default function Page() {
  return <Privacy lang="tr" scope="site" />;
}
