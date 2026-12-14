import type { MetadataRoute } from 'next';
import { projects } from '@/lib/projects';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: 'https://ack-techs.com/', priority: 1 },
    { url: 'https://ack-techs.com/privacy/' },
    { url: 'https://ack-techs.com/turfline/privacy/' },
    { url: 'https://ack-techs.com/en/privacy/' },
    { url: 'https://ack-techs.com/en/turfline/privacy/' },
    ...projects.map((project) => ({
      url: `https://ack-techs.com/projeler/${project.slug}/`,
      priority: 0.8,
    })),
  ];
}
