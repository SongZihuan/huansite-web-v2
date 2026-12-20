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
  test('工作流是 daily-data、main-preview、preview、release、rollback 和 test', () => {
    assert.deepEqual(names().sort(), [
      'daily-data.yml',
      'main-preview.yml',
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

  test('PR 关闭时 pull_request_target 也触发，类型只有 closed', () => {
    const on = record(workflow('preview.yml').on);
    assert.deepEqual(record(on.pull_request_target).types, ['closed']);
  });

  test('部署预览只在 pull_request 事件运行', () => {
    const deploy = record(record(workflow('preview.yml').jobs).deploy);
    assert.equal(
      String(deploy.if).includes("github.event_name == 'pull_request'"),
      true,
    );
  });

  test('部署预览的条件不包含 pull_request_target', () => {
    const deploy = record(record(workflow('preview.yml').jobs).deploy);
    assert.equal(String(deploy.if).includes('pull_request_target'), false);
  });

  test('下线预览在 pull_request_target 的 closed 也会运行', () => {
    const cleanup = record(record(workflow('preview.yml').jobs).cleanup);
    assert.equal(
      String(cleanup.if).includes("github.event_name == 'pull_request_target'"),
      true,
    );
  });

  test('下线预览只处理同仓库 PR', () => {
    const cleanup = record(record(workflow('preview.yml').jobs).cleanup);
    assert.equal(
      String(cleanup.if).includes('head.repo.full_name == github.repository'),
      true,
    );
  });

  test('下线预览不检出代码', () => {
    const cleanup = record(record(workflow('preview.yml').jobs).cleanup);
    assert.equal(
      stringsOf(cleanup).some((item) => item.includes('actions/checkout')),
      false,
    );
  });

  test('下线预览不运行 pnpm', () => {
    const cleanup = record(record(workflow('preview.yml').jobs).cleanup);
    assert.equal(
      stringsOf(cleanup).some((item) => item.includes('pnpm')),
      false,
    );
  });

  test('下线命令使用固定版本号的 wrangler', () => {
    const version = String(
      record(workflow('preview.yml').env).WRANGLER_VERSION,
    );
    assert.equal(/^\d+\.\d+\.\d+$/.test(version), true);
  });

  test('下线命令按 WRANGLER_VERSION 调用 wrangler', () => {
    const cleanup = record(record(workflow('preview.yml').jobs).cleanup);
    assert.equal(
      /wrangler@\$\{WRANGLER_VERSION\}/.test(stringsOf(cleanup).join('\n')),
      true,
    );
  });

  test('预览不存在时下线视为成功', () => {
    const cleanup = record(record(workflow('preview.yml').jobs).cleanup);
    assert.equal(
      stringsOf(cleanup).some((item) => item.includes('code: 10025')),
      true,
    );
  });

  test('下线作业与部署共用同一预览 concurrency 组', () => {
    const jobs = record(workflow('preview.yml').jobs);
    assert.equal(
      record(record(jobs.cleanup).concurrency).group,
      record(record(jobs.deploy).concurrency).group,
    );
  });

  test('下线作业权限只有 pull-requests 写', () => {
    const cleanup = record(record(workflow('preview.yml').jobs).cleanup);
    assert.deepEqual(cleanup.permissions, { 'pull-requests': 'write' });
  });

  test('preview.yml 工作流默认权限只有 contents 读', () => {
    assert.deepEqual(workflow('preview.yml').permissions, { contents: 'read' });
  });

  test('部署作业可以读内容、读包、写 PR 评论', () => {
    const deploy = record(record(workflow('preview.yml').jobs).deploy);
    assert.deepEqual(deploy.permissions, {
      contents: 'read',
      packages: 'read',
      'pull-requests': 'write',
    });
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
    const migrate = 'wrangler d1 migrations apply DB_CHAT --remote --env=""';
    assert.equal(source.includes(migrate), true);
    assert.equal(
      source.indexOf(migrate) < source.indexOf('wrangler deploy --env=""'),
      true,
    );
    assert.equal(source.includes('wrangler rollback'), false);
    assert.equal(source.toLowerCase().includes('turnstile'), false);
  });

  test('main-preview.yml 只在推送到 main 时触发', () => {
    const doc = workflow('main-preview.yml');
    const on = record(doc.on);
    assert.deepEqual(Object.keys(on), ['push']);
    const push = record(on.push);
    assert.deepEqual(push.branches, ['main']);
    assert.equal('tags' in push, false);
  });

  test('main-preview.yml 先复用 test.yml，再执行 versions upload 并带 --preview-alias main', () => {
    const doc = workflow('main-preview.yml');
    const jobs = record(doc.jobs);
    assert.equal(record(jobs.test).uses, './.github/workflows/test.yml');
    assert.equal(record(jobs.upload).needs, 'test');
    const uploadText = stringsOf(record(jobs.upload)).join('\n');
    assert.equal(uploadText.includes('versions upload'), true);
    assert.equal(uploadText.includes('--preview-alias main'), true);
  });

  test('main-preview.yml 不含 wrangler deploy', () => {
    const source = read('main-preview.yml');
    assert.equal(source.includes('wrangler deploy'), false);
  });

  test('main-preview.yml 的 CLOUDFLARE_API_TOKEN 来自 secrets.CLOUDFLARE_API_TOKEN', () => {
    const values = tokenValues(workflow('main-preview.yml'));
    assert.deepEqual(values, [TOKEN]);
  });

  test('preview.yml 的 wrangler preview 步骤 SITE_URL 是 pr-<PR 号>-huansite-web-v2.songzihuan.workers.dev', () => {
    const deploy = record(record(workflow('preview.yml').jobs).deploy);
    assert.equal(
      stepEnv(deploy, 'wrangler preview').SITE_URL,
      'https://pr-$' +
        '{{ github.event.pull_request.number }}-huansite-web-v2.songzihuan.workers.dev',
    );
  });

  test('preview.yml 的 wrangler preview 步骤 SITE_NOINDEX 是 "1"', () => {
    const deploy = record(record(workflow('preview.yml').jobs).deploy);
    assert.equal(stepEnv(deploy, 'wrangler preview').SITE_NOINDEX, '1');
  });

  test('main-preview.yml 的 versions upload 步骤 SITE_URL 是 main-huansite-web-v2.songzihuan.workers.dev', () => {
    const upload = record(record(workflow('main-preview.yml').jobs).upload);
    assert.equal(
      stepEnv(upload, 'versions upload').SITE_URL,
      'https://main-huansite-web-v2.songzihuan.workers.dev',
    );
  });

  test('main-preview.yml 的 versions upload 步骤 SITE_NOINDEX 是 "1"', () => {
    const upload = record(record(workflow('main-preview.yml').jobs).upload);
    assert.equal(stepEnv(upload, 'versions upload').SITE_NOINDEX, '1');
  });

  test('部署生产的 release.yml、daily-data.yml 与 rollback.yml 不设 SITE_URL、SITE_NOINDEX', () => {
    for (const name of ['release.yml', 'daily-data.yml', 'rollback.yml']) {
      const source = read(name);
      assert.equal(/SITE_URL|SITE_NOINDEX/.test(source), false, name);
    }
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

  test('除 release.yml 的生产库迁移外，工作流不出现 D1；都不出现 Turnstile', () => {
    for (const name of names()) {
      const source = read(name).toLowerCase();
      assert.equal(source.includes('turnstile'), false, name);
      if (name === 'release.yml') continue;
      assert.equal(source.includes('d1 '), false, name);
    }
  });

  test('CLOUDFLARE_API_TOKEN 只来自 secrets.CLOUDFLARE_API_TOKEN', () => {
    const values = names().flatMap((name) => tokenValues(workflow(name)));
    assert.deepEqual([...new Set(values)], [TOKEN]);
  });

  test('检出步骤关闭持久化凭据', () => {
    for (const name of names()) {
      const steps = checkoutSteps(workflow(name));
      assert.equal(steps.length > 0, true, name);
      for (const step of steps) {
        assert.equal(record(step.with)['persist-credentials'], false, name);
      }
    }
  });
});

describe('内容仓检出', () => {
  const contentJobs = [
    ['test.yml', 'test'],
    ['preview.yml', 'deploy'],
    ['main-preview.yml', 'upload'],
    ['release.yml', 'deploy'],
    ['daily-data.yml', 'daily'],
  ] as const;

  test('构建作业用 ssh-key 检出 SongZihuan/huansite-content 的 main', () => {
    for (const [file, job] of contentJobs) {
      const checkout = contentCheckout(workflow(file), job);
      assert.equal(
        record(checkout.with).repository,
        'SongZihuan/huansite-content',
        file,
      );
    }
  });

  test('内容仓检出的 ref 是 main', () => {
    for (const [file, job] of contentJobs) {
      const checkout = contentCheckout(workflow(file), job);
      assert.equal(record(checkout.with).ref, 'main', file);
    }
  });

  test('内容仓检出的 ssh-key 来自 secrets.CONTENT_DEPLOY_KEY', () => {
    for (const [file, job] of contentJobs) {
      const checkout = contentCheckout(workflow(file), job);
      assert.equal(
        record(checkout.with)['ssh-key'],
        '$' + '{{ secrets.CONTENT_DEPLOY_KEY }}',
        file,
      );
    }
  });

  test('内容仓检出到工作区 huansite-content', () => {
    for (const [file, job] of contentJobs) {
      const checkout = contentCheckout(workflow(file), job);
      assert.equal(record(checkout.with).path, 'huansite-content', file);
    }
  });

  test('缺少 CONTENT_DEPLOY_KEY 时以非 0 退出', () => {
    for (const [file, job] of contentJobs) {
      const steps = jobSteps(workflow(file), job);
      const check = steps.find((step) =>
        String(step.run ?? '').includes('缺少 CONTENT_DEPLOY_KEY'),
      );
      assert.equal(String(check?.run ?? '').includes('exit 1'), true, file);
    }
  });

  test('内容仓检出步骤不因缺少密钥而跳过', () => {
    for (const [file, job] of contentJobs) {
      const checkout = contentCheckout(workflow(file), job);
      assert.equal(
        String(checkout.if ?? '').includes('CONTENT_DEPLOY_KEY'),
        false,
        file,
      );
    }
  });

  test('检出内容仓后把 HUANSITE_CONTENT_DIR 写入 GITHUB_ENV', () => {
    for (const [file, job] of contentJobs) {
      const steps = jobSteps(workflow(file), job);
      const setDir = steps.find((step) =>
        String(step.run ?? '').includes('HUANSITE_CONTENT_DIR='),
      );
      assert.equal(
        String(setDir?.run ?? '').includes('GITHUB_ENV'),
        true,
        file,
      );
    }
  });

  test('main-preview.yml 调用 test.yml 时继承 secrets', () => {
    const testJob = record(record(workflow('main-preview.yml').jobs).test);
    assert.equal(testJob.secrets, 'inherit');
  });

  test('release.yml 调用 test.yml 时继承 secrets', () => {
    const testJob = record(record(workflow('release.yml').jobs).test);
    assert.equal(testJob.secrets, 'inherit');
  });

  test('rollback.yml 不引用 CONTENT_DEPLOY_KEY', () => {
    assert.equal(read('rollback.yml').includes('CONTENT_DEPLOY_KEY'), false);
  });

  test('release.yml 校验 tag 的作业不检出内容仓', () => {
    const steps = jobSteps(workflow('release.yml'), 'on-main');
    assert.equal(
      steps.some(
        (step) =>
          record(step.with ?? {}).repository === 'SongZihuan/huansite-content',
      ),
      false,
    );
  });
});

describe('每日数据工作流', () => {
  const doc = () => workflow('daily-data.yml');
  const steps = () => {
    const job = record(record(doc().jobs).daily);
    assert.ok(Array.isArray(job.steps));
    return job.steps.map((step) => record(step));
  };
  const deployStep = () =>
    steps().find((step) => String(step.run ?? '').includes('wrangler deploy'));

  test('由每日 cron 和手动运行触发', () => {
    assert.deepEqual(Object.keys(record(doc().on)).sort(), [
      'schedule',
      'workflow_dispatch',
    ]);
  });

  test('schedule 有一条 cron', () => {
    const schedule = record(doc().on).schedule;
    assert.ok(Array.isArray(schedule));
    assert.equal(typeof record(schedule[0]).cron, 'string');
  });

  test('权限是 contents、packages 只读，actions 可写以便保存缓存', () => {
    assert.deepEqual(doc().permissions, {
      contents: 'read',
      packages: 'read',
      actions: 'write',
    });
  });

  test('作业不提升权限', () => {
    const jobs = Object.values(record(doc().jobs)).map(record);
    assert.equal(
      jobs.some((job) => 'permissions' in job),
      false,
    );
  });

  test('wrangler deploy 只在 DAILY_DEPLOY_ENABLED 为 true 时运行', () => {
    assert.equal(
      String(deployStep()?.if).includes("vars.DAILY_DEPLOY_ENABLED == 'true'"),
      true,
    );
  });

  test('wrangler deploy 只在 main 上运行', () => {
    assert.equal(
      String(deployStep()?.if).includes("github.ref == 'refs/heads/main'"),
      true,
    );
  });

  test('未启用部署时在 job summary 写明「每日部署未启用」', () => {
    const note = steps().find((step) =>
      String(step.if ?? '').includes("vars.DAILY_DEPLOY_ENABLED != 'true'"),
    );
    const run = String(note?.run ?? '');
    assert.equal(
      run.includes('每日部署未启用') && run.includes('GITHUB_STEP_SUMMARY'),
      true,
    );
  });

  test('抓取数据的 GITHUB_TOKEN 来自 secrets.GITHUB_TOKEN', () => {
    const fetchStep = steps().find((step) => step.run === 'pnpm run data');
    assert.equal(
      record(fetchStep?.env).GITHUB_TOKEN,
      '$' + '{{ secrets.GITHUB_TOKEN }}',
    );
  });

  test('抓取前恢复、抓取后保存 web/data/generated 缓存', () => {
    const uses = steps().map((step) => String(step.uses ?? step.run ?? ''));
    const restore = uses.findIndex((item) =>
      item.startsWith('actions/cache/restore'),
    );
    const fetchData = uses.indexOf('pnpm run data');
    const save = uses.findIndex((item) =>
      item.startsWith('actions/cache/save'),
    );
    assert.equal(restore < fetchData && fetchData < save, true);
  });

  test('不打 tag', () => {
    assert.equal(/git (tag|push)/.test(read('daily-data.yml')), false);
  });
});

describe('Secret 引用', () => {
  test('工作流只引用 CONTENT_DEPLOY_KEY、GITHUB_TOKEN 和 CLOUDFLARE_API_TOKEN', () => {
    const used = names().flatMap((name) =>
      [...read(name).matchAll(/secrets\.([A-Za-z0-9_]+)/g)].map(
        (match) => match[1],
      ),
    );
    assert.deepEqual([...new Set(used)].sort(), [
      'CLOUDFLARE_API_TOKEN',
      'CONTENT_DEPLOY_KEY',
      'GITHUB_TOKEN',
    ]);
  });
});

/** 任意层级里名为 name 的键的字符串值。 */
function valuesOf(value: Yaml, name: string): string[] {
  if (!value || typeof value !== 'object') return [];
  if (Array.isArray(value))
    return value.flatMap((item) => valuesOf(item, name));
  return Object.entries(value).flatMap(([key, item]) =>
    key === name && typeof item === 'string' ? [item] : valuesOf(item, name),
  );
}

function tokenValues(value: Yaml): string[] {
  return valuesOf(value, 'CLOUDFLARE_API_TOKEN');
}

function jobSteps(
  doc: { [key: string]: Yaml },
  job: string,
): { [key: string]: Yaml }[] {
  const steps = record(record(doc.jobs)[job]).steps;
  assert.ok(Array.isArray(steps));
  return steps.map((step) => record(step));
}

function checkoutSteps(doc: {
  [key: string]: Yaml;
}): { [key: string]: Yaml }[] {
  return Object.values(record(doc.jobs)).flatMap((job) => {
    const steps = record(job).steps;
    if (!Array.isArray(steps)) return [];
    return steps
      .map((step) => record(step))
      .filter((step) => String(step.uses ?? '').startsWith('actions/checkout'));
  });
}

function contentCheckout(
  doc: { [key: string]: Yaml },
  job: string,
): { [key: string]: Yaml } {
  const checkout = jobSteps(doc, job).find(
    (step) =>
      record(step.with ?? {}).repository === 'SongZihuan/huansite-content',
  );
  assert.ok(checkout, `${job} 没有检出内容仓`);
  return checkout;
}

/** 作业里 run 含 command 的那一步的 env。 */
function stepEnv(
  job: { [key: string]: Yaml },
  command: string,
): { [key: string]: Yaml } {
  const steps = job.steps;
  assert.ok(Array.isArray(steps));
  const step = steps
    .map((item) => record(item))
    .find((item) => String(item.run ?? '').includes(command));
  assert.ok(step, `没有执行 ${command} 的步骤`);
  return record(step.env);
}
