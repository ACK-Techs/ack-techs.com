import Privacy, { policyMetadata } from '@/components/privacy';

export const metadata = policyMetadata('en', 'turfline');

export default function Page() {
  return <Privacy lang="en" scope="turfline" />;
}
