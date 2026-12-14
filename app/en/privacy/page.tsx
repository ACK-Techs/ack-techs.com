import Privacy, { policyMetadata } from '@/components/privacy';

export const metadata = policyMetadata('en', 'site');

export default function Page() {
  return <Privacy lang="en" scope="site" />;
}
