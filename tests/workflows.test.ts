import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { parseYaml, type Yaml } from './yaml.ts';

const root = new URL('../', import.meta.url);
const workflowDir = new URL('.github/workflows/', root);
const TOKEN = '$' + '{{ secrets.CLOUDFLARE_API_TOKEN }}';

const read = (name: string) => readFileSync(new URL(name, workflowDir), 'utf8');
const workflow = (name: string) => parseYaml(read(name));
const names = () =>
  readdirSync(workflowDir).filter((name) => name.endsWith('.yml'));

function record(value: Yaml | undefined): { [key: string]: Yaml } {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value));
  return value;
}

function stringsOf(value: Yaml): string[] {
  if (typeof value === 'string') return [value];
  if (!value || typeof value !== 'object') return [];
  if (Array.isArray(value)) return value.flatMap(stringsOf);
  return Object.values(value).flatMap(stringsOf);
}

describe('工作流', () => {
  test('工作流是 test、preview、release 和 rollback', () => {
    assert.deepEqual(names().sort(), [
      'preview.yml',
      'release.yml',
      'rollback.yml',
      'test.yml',
    ]);
  });

  test('test.yml 在 PR 与 main 上跑检查和构建产物审计，不执行 wrangler deploy', () => {
    const doc = workflow('test.yml');
    const on = record(doc.on);
    assert.deepEqual(Object.keys(on).sort(), [
      'pull_request',
      'push',
      'workflow_call',
    ]);
    const text = stringsOf(doc);
    assert.equal(
      text.some((item) => item.includes('wrangler deploy')),
      false,
    );
    assert.equal(
      text.some((item) => item.includes('pnpm run deploy:dry-run')),
      true,
    );
    assert.equal(
      text.some((item) => item.includes('pnpm run audit')),
      true,
    );
  });

  test('preview.yml 只部署同仓库、非草稿、目标为 main 的 PR', () => {
    const doc = workflow('preview.yml');
    const deploy = record(record(doc.jobs).deploy);
    const condition = String(deploy.if);
    assert.equal(
      condition.includes('head.repo.full_name == github.repository'),
      true,
    );
    assert.equal(condition.includes('draft == false'), true);
    assert.equal(condition.includes("base.ref == 'main'"), true);
    assert.equal(condition.includes("action != 'closed'"), true);
  });

  test('PR 关闭或转回草稿时删除预览，且删除命令是 preview delete', () => {
    const doc = workflow('preview.yml');
    const cleanup = record(record(doc.jobs).cleanup);
    const condition = String(cleanup.if);
    assert.equal(condition.includes("action == 'closed'"), true);
    assert.equal(condition.includes("action == 'converted_to_draft'"), true);
    assert.equal(
      stringsOf(cleanup).some((item) => item.includes('preview delete')),
      true,
    );
    assert.equal(
      stringsOf(doc).some((item) => item.includes('wrangler deploy')),
      false,
    );
  });

  test('预览不迁移数据库，也不改 Secret', () => {
    const source = read('preview.yml');
    assert.equal(source.includes('wrangler preview'), true);
    assert.equal(source.includes('d1 '), false);
    assert.equal(source.includes('secrets.CLOUDFLARE_API_TOKEN'), true);
    assert.equal(/wrangler secret/i.test(source), false);
    assert.equal(source.toLowerCase().includes('turnstile'), false);
  });

  test('release.yml 只在 v* tag 上先确认属于 main，再测试，再部署', () => {
    const doc = workflow('release.yml');
    const on = record(doc.on);
    assert.deepEqual(Object.keys(on), ['push']);
    const tags = record(on.push).tags;
    assert.ok(Array.isArray(tags));
    assert.deepEqual(tags, ['v*']);
    const jobs = record(doc.jobs);
    assert.equal(record(jobs.test).needs, 'on-main');
    assert.equal(record(jobs.deploy).needs, 'test');
    const source = read('release.yml');
    assert.equal(source.includes('merge-base --is-ancestor'), true);
    assert.equal(source.includes('wrangler deploy --env=""'), true);
    assert.equal(source.includes('d1 '), false);
    assert.equal(source.includes('wrangler rollback'), false);
    assert.equal(source.toLowerCase().includes('turnstile'), false);
  });

  test('rollback.yml 只在手动确认后执行 wrangler rollback，不部署', () => {
    const doc = workflow('rollback.yml');
    assert.deepEqual(Object.keys(record(doc.on)), ['workflow_dispatch']);
    const job = record(record(doc.jobs).rollback);
    assert.equal(String(job.if).includes("inputs.confirm == 'rollback'"), true);
    const steps = stringsOf(job);
    assert.equal(
      steps.some((item) => item.includes('wrangler rollback')),
      true,
    );
    assert.equal(
      steps.some((item) => item.includes('wrangler deploy')),
      false,
    );
  });

  test('四个工作流都不出现 D1 或 Turnstile', () => {
    for (const name of names()) {
      const source = read(name).toLowerCase();
      assert.equal(source.includes('turnstile'), false, name);
      assert.equal(source.includes('d1 '), false, name);
    }
  });

  test('CLOUDFLARE_API_TOKEN 只来自 secrets.CLOUDFLARE_API_TOKEN', () => {
    const values = names().flatMap((name) => tokenValues(workflow(name)));
    assert.deepEqual([...new Set(values)], [TOKEN]);
  });

  test('检出步骤关闭持久化凭据', () => {
    for (const name of names()) {
      assert.equal(
        read(name).includes('persist-credentials: false'),
        true,
        name,
      );
    }
  });
});

function tokenValues(value: Yaml): string[] {
  if (!value || typeof value !== 'object') return [];
  if (Array.isArray(value)) return value.flatMap(tokenValues);
  return Object.entries(value).flatMap(([key, item]) =>
    key === 'CLOUDFLARE_API_TOKEN' && typeof item === 'string'
      ? [item]
      : tokenValues(item),
  );
}
