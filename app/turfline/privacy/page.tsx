import Privacy, { policyMetadata } from '@/components/privacy';

export const metadata = policyMetadata('tr', 'turfline');

export default function Page() {
  return <Privacy lang="tr" scope="turfline" />;
}
