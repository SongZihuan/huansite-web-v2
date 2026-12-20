import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import generated from '#website' with { type: 'json' };
import { websiteByDomain, websites } from './website.ts';

describe('站点备案', () => {
  test('生成数据中的第一个域名能读到 copyright.startYear', () => {
    const domain = Object.keys(generated)[0];
    assert.ok(domain);
    assert.equal(
      websiteByDomain(domain)?.copyright.startYear,
      generated[domain as keyof typeof generated]?.copyright.startYear,
    );
  });

  test('每个站点都有非空 icp.number', () => {
    const domains = Object.keys(websites);
    assert.equal(domains.length >= 1, true);
    for (const domain of domains) {
      assert.equal(
        (websiteByDomain(domain)?.filing.icp.number.length ?? 0) > 0,
        true,
        domain,
      );
    }
  });
});
