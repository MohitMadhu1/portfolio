import type { MetadataRoute } from 'next';

/** Everything is public except the local /dev test pages (which 404 on the live site anyway). */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/dev/' },
  };
}
