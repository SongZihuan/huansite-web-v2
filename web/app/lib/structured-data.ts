/**
 * 依赖输入：web/config.json 的站名、对外称呼、法定名、规范地址、X 与 GitHub。
 * 目标输出：首页 head 使用的 schema.org @graph（WebSite、Organization、Person）。
 * 任务边界：只描述站点身份。实体只通过 @id 引用，不重复展开。
 * Organization 的 logo 与 Person 的 image 都指向 /icon-512.png。
 */
import config from '#config' with { type: 'json' };
import { canonical } from './pages.ts';

export function siteStructuredData() {
  const url = canonical('/');
  const logo = `${config.site.url}/icon-512.png`;
  const websiteId = `${url}#website`;
  const organizationId = `${url}#organization`;
  const personId = `${url}#person`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': websiteId,
        name: config.site.name,
        url,
        publisher: { '@id': organizationId },
      },
      {
        '@type': 'Organization',
        '@id': organizationId,
        name: config.site.name,
        url,
        logo,
        founder: { '@id': personId },
      },
      {
        '@type': 'Person',
        '@id': personId,
        name: config.site.person,
        alternateName: config.site.legalName,
        url,
        image: logo,
        sameAs: [config.site.x, config.site.github],
      },
    ],
  } as const;
}
