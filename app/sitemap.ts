import type { MetadataRoute } from 'next';
import { ackSiteUrl } from '@/lib/paths';
import { projects } from '@/lib/projects';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: ackSiteUrl + '/', priority: 1 },
    { url: ackSiteUrl + '/privacy/' },
    { url: ackSiteUrl + '/turfline/privacy/' },
    { url: ackSiteUrl + '/en/privacy/' },
    { url: ackSiteUrl + '/en/turfline/privacy/' },
    ...projects.map((project) => ({
      url: `${ackSiteUrl}/projeler/${project.slug}/`,
      priority: 0.8,
    })),
  ];
}
