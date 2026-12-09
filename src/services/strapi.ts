import {
  StrapiSiteSettings,
  StrapiArticle,
  StrapiEvent,
  StrapiFAQ,
  StrapiPage
} from '../types/strapi';
import {
  STATIC_SITE_SETTINGS,
  STATIC_ARTICLES,
  STATIC_EVENTS,
  STATIC_FAQS,
  STATIC_PAGES
} from '../data/cmsContent';

// Media URL formatter for static/local assets
export function formatImageUrl(urlPath: any): string | null {
  if (!urlPath) return null;

  let pathString = '';
  if (typeof urlPath === 'string') {
    pathString = urlPath;
  } else if (urlPath.url) {
    pathString = urlPath.url;
  } else if (urlPath.data?.attributes?.url) {
    pathString = urlPath.data.attributes.url;
  } else if (urlPath.data?.url) {
    pathString = urlPath.data.url;
  }

  return pathString || null;
}

export async function getSiteSettings(): Promise<StrapiSiteSettings | null> {
  return STATIC_SITE_SETTINGS;
}

export async function getArticles(): Promise<StrapiArticle[]> {
  return STATIC_ARTICLES;
}

export async function getFeaturedArticles(): Promise<StrapiArticle[]> {
  return STATIC_ARTICLES.filter((a) => a.featured === true);
}

export async function getArticle(slug: string): Promise<StrapiArticle | null> {
  return STATIC_ARTICLES.find((a) => a.slug === slug) || null;
}

export async function getEvents(): Promise<StrapiEvent[]> {
  return STATIC_EVENTS;
}

export async function getUpcomingEvents(): Promise<StrapiEvent[]> {
  return STATIC_EVENTS.filter((e) => e.status === 'Upcoming');
}

export async function getFAQs(): Promise<StrapiFAQ[]> {
  return STATIC_FAQS;
}

export async function getPage(slug: string): Promise<StrapiPage | null> {
  const targetSlug = slug.toLowerCase().replace(/-policy$/, '').replace(/-of-service$/, '');
  return (
    STATIC_PAGES.find((p) => {
      const pageSlug = p.slug.toLowerCase().replace(/-policy$/, '').replace(/-of-service$/, '');
      return pageSlug === targetSlug || p.slug.toLowerCase() === slug.toLowerCase();
    }) || null
  );
}
