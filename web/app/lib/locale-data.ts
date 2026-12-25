/**
 * 依赖输入：#en（可选英文内容）、中文 profile/codehuan/business/projects/posts/catalog。
 * 目标输出：按 locale 选取英文数据；英文 YAML 或文章缺失时回退对应中文数据。
 * 任务边界：只做数据选择与字段覆盖，不渲染界面。办公室与中文站继续读原中文导出。
 */
import english from '#en' with { type: 'json' };
import { type BusinessItem, businessCatalog } from './business.ts';
import {
  type Business,
  businesses,
  selectFeaturedBusinesses,
} from './businesses.ts';
import { catalog } from './catalog.ts';
import type { CatalogItem } from './catalog-utils.ts';
import { type Codehuan, codehuan } from './codehuan.ts';
import { type Locale, localeFromPathname } from './locale.ts';
import {
  type Post,
  selectHomeLatestPosts,
  sortPostsByDate,
  toPostSummary,
} from './post-model.ts';
import { posts } from './posts.ts';
import { type Profile, profile } from './profile.ts';
import { featuredProjects, type Project, projects } from './projects.ts';

/** React Router 8 的 data 请求带 `.data` / `_.data`，先还原成页面路径再判断语言。 */
function documentPathname(pathname: string): string {
  let path = pathname.endsWith('.data')
    ? pathname.slice(0, -'.data'.length) || '/'
    : pathname;
  if (path === '/_' || path.endsWith('/_')) path = path.slice(0, -2) || '/';
  return path;
}

export function localeFromRequest(request: Request): Locale {
  return localeFromPathname(documentPathname(new URL(request.url).pathname));
}

export function pickLocalized<T>(
  locale: Locale,
  englishValue: T | null | undefined,
  chinese: T,
): T {
  return locale === 'en' && englishValue != null ? englishValue : chinese;
}

export function profileFor(locale: Locale): Profile {
  return pickLocalized(locale, english.profile as Profile | null, profile);
}

export function codehuanFor(locale: Locale): Codehuan {
  return pickLocalized(locale, english.codehuan as Codehuan | null, codehuan);
}

export function identityFor(locale: Locale) {
  const person = profileFor(locale);
  const brand = codehuanFor(locale);
  return {
    name: brand.name,
    person: person.person.nickname,
    legalName: person.person.legalName,
    role: person.person.role,
    location: person.person.location,
    receptionist: brand.receptionist.name,
    email: person.accounts.email.value,
    emailLink: person.accounts.email.link,
    github: person.accounts.github.link,
    githubOwner: person.accounts.github.value,
    x: person.accounts.x.link,
  };
}

export function businessCatalogFor(locale: Locale): readonly BusinessItem[] {
  return pickLocalized(
    locale,
    english.business?.businesses as readonly BusinessItem[] | undefined,
    businessCatalog,
  );
}

export function businessesFor(locale: Locale): readonly Business[] {
  const items = businessCatalogFor(locale);
  if (items === businessCatalog) return businesses;
  const byId = new Map(items.map((item) => [item.id, item]));
  return businesses.map((item) => {
    const next = byId.get(item.id);
    if (!next) return item;
    return {
      ...item,
      name: next.name,
      tagline: next.tagline,
      description: next.summary ?? next.tagline,
      status: next.status,
      tags: next.tags,
      ...(next.note ? { note: next.note } : {}),
      ...(next.pricing ? { pricing: next.pricing } : {}),
    };
  });
}

export function featuredBusinessesFor(locale: Locale): readonly Business[] {
  return selectFeaturedBusinesses(businessesFor(locale));
}

export function projectsFor(locale: Locale): readonly Project[] {
  return pickLocalized(
    locale,
    english.projects?.projects as readonly Project[] | undefined,
    projects,
  );
}

export function featuredProjectsFor(locale: Locale): readonly Project[] {
  const items = projectsFor(locale);
  return items === projects
    ? featuredProjects
    : items.filter((item) => item.featured);
}

export function catalogFor(locale: Locale): readonly CatalogItem[] {
  const items = projectsFor(locale);
  if (items === projects) return catalog;
  const byRepo = new Map(items.map((item) => [item.repo, item]));
  return catalog.map((item) => {
    const next = byRepo.get(item.repo);
    if (!next) return item;
    return {
      ...item,
      name: next.name,
      summary: next.summary,
      description: next.summary.trim() || item.description,
      category: next.category,
    };
  });
}

export function mergeEnglishPosts(
  zhPosts: readonly Post[],
  englishPosts: readonly Post[],
): Post[] {
  const bySlug = new Map(englishPosts.map((post) => [post.slug, post]));
  return zhPosts.map((zh) => {
    const enPost = bySlug.get(zh.slug);
    if (!enPost) return { ...zh, enAvailable: false };
    return { ...zh, ...enPost, featured: zh.featured, enAvailable: true };
  });
}

export function postsFor(locale: Locale): readonly Post[] {
  if (locale !== 'en') return posts;
  return mergeEnglishPosts(posts, english.posts as readonly Post[]);
}

export function sortedPostsFor(locale: Locale): readonly Post[] {
  const items = postsFor(locale);
  return items === posts ? sortPostsByDate(posts) : sortPostsByDate(items);
}

export function sortedPostSummariesFor(locale: Locale) {
  return sortedPostsFor(locale).map((post) => ({
    ...toPostSummary(post),
    ...(post.enAvailable === false ? { enAvailable: false } : {}),
  }));
}

export function homeLatestPostSummariesFor(locale: Locale) {
  return selectHomeLatestPosts(sortedPostSummariesFor(locale));
}

export function featuredPostsFor(locale: Locale): readonly Post[] {
  return sortedPostsFor(locale).filter((post) => post.featured);
}

export function findPostFor(
  slug: string | undefined,
  locale: Locale,
): Post | undefined {
  return postsFor(locale).find((post) => post.slug === slug);
}

export function postNeighborsFor(
  slug: string,
  locale: Locale,
): { readonly prev: Post | null; readonly next: Post | null } {
  const items = sortedPostsFor(locale);
  const index = items.findIndex((post) => post.slug === slug);
  if (index < 0) return { prev: null, next: null };
  return { prev: items[index - 1] ?? null, next: items[index + 1] ?? null };
}
