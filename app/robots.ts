import type { MetadataRoute } from 'next';
import { ackSiteUrl } from '@/lib/paths';

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: ackSiteUrl + '/sitemap.xml',
  };
}
