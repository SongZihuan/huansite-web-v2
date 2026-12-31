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
  test('工作流是 daily-refresh、main-preview、preview、release 和 test', () => {
    assert.deepEqual(names().sort(), [
      'daily-refresh.yml',
      'main-preview.yml',
      'preview.yml',
      'release.yml',
      'test.yml',
    ]);
  });

  test('test.yml 只在 PR 上直接触发并可被复用，跑检查和构建产物审计，不执行 wrangler deploy', () => {
    const doc = workflow('test.yml');
    const on = record(doc.on);
    assert.deepEqual(Object.keys(on).sort(), ['pull_request', 'workflow_call']);
    assert.deepEqual(record(on.pull_request).branches, ['main']);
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
    const deployStep = jobSteps(doc, 'deploy').find((step) =>
      String(step.run ?? '').includes('wrangler deploy'),
    );
    assert.ok(deployStep);
    assert.equal(
      record(deployStep.env).GITHUB_TOKEN,
      '$' + '{{ secrets.GITHUB_TOKEN }}',
    );
  });

  test('main-preview.yml 在推送到 main 或 workflow_dispatch 时触发', () => {
    const doc = workflow('main-preview.yml');
    const on = record(doc.on);
    assert.deepEqual(Object.keys(on).sort(), ['push', 'workflow_dispatch']);
    const push = record(on.push);
    assert.deepEqual(push.branches, ['main']);
    assert.equal('tags' in push, false);
  });

  test('main-preview.yml 只在 main 上跑检查和上传', () => {
    const jobs = record(workflow('main-preview.yml').jobs);
    assert.equal(record(jobs.test).if, "github.ref == 'refs/heads/main'");
    assert.equal(record(jobs.upload).if, "github.ref == 'refs/heads/main'");
  });

  test('main-preview.yml 的代码检出不写死 ref', () => {
    const checkout = jobSteps(workflow('main-preview.yml'), 'upload').find(
      (step) =>
        String(step.uses ?? '').startsWith('actions/checkout') &&
        !record(step.with ?? {}).repository,
    );
    assert.ok(checkout);
    assert.equal('ref' in record(checkout.with), false);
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

  test('部署生产的 daily-refresh.yml 与 release.yml 不设 SITE_URL、SITE_NOINDEX', () => {
    for (const name of ['daily-refresh.yml', 'release.yml']) {
      const source = read(name);
      assert.equal(/SITE_URL|SITE_NOINDEX/.test(source), false, name);
    }
  });

  test('工作流不执行 wrangler rollback', () => {
    for (const name of names()) {
      assert.equal(read(name).includes('wrangler rollback'), false, name);
    }
  });

  test('除 release.yml 的生产库迁移外，工作流不出现 D1；都不出现 Turnstile', () => {
    for (const name of names()) {
      const source = read(name).toLowerCase();
      assert.equal(source.includes('turnstile'), false, name);
      if (name === 'release.yml' || name === 'daily-refresh.yml') continue;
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
    ['daily-refresh.yml', 'test'],
    ['daily-refresh.yml', 'deploy'],
  ] as const;

  const taggedContentJobs = [
    ['main-preview.yml', 'upload'],
    ['preview.yml', 'deploy'],
    ['release.yml', 'deploy'],
    ['daily-refresh.yml', 'test'],
    ['daily-refresh.yml', 'deploy'],
  ] as const;

  test('构建作业用 ssh-key 检出 SongZihuan/huansite-content', () => {
    for (const [file, job] of contentJobs) {
      const checkout = contentCheckout(workflow(file), job);
      assert.equal(
        record(checkout.with).repository,
        'SongZihuan/huansite-content',
        `${file} ${job}`,
      );
    }
  });

  test('test.yml 的内容仓检出 ref 是 main', () => {
    const checkout = contentCheckout(workflow('test.yml'), 'test');
    assert.equal(record(checkout.with).ref, 'main');
  });

  test('main-preview.yml 的 summary 写出内容仓 tag 与短提交', () => {
    const source = read('main-preview.yml');
    assert.equal(source.includes('CONTENT_SHA'), true);
    assert.equal(source.includes('CONTENT_TAG'), true);
  });

  test('main-preview.yml 的 workflow_dispatch 有可选输入 content-tag', () => {
    const dispatch = record(
      record(workflow('main-preview.yml').on).workflow_dispatch,
    );
    const input = record(record(dispatch.inputs)['content-tag']);
    assert.equal(input.required, false);
  });

  test('main-preview.yml 经 env 传入 content-tag，并允许预发布', () => {
    const doc = workflow('main-preview.yml');
    const run = contentTagCheckoutRun(doc, 'upload');
    assert.equal(run.includes('inputs.'), false);
    const env = stepEnv(
      record(record(doc.jobs).upload),
      'checkout-content-v-tag.sh',
    );
    assert.equal(env.REQUESTED_TAG, '$' + '{{ inputs.content-tag }}');
    assert.equal(env.INCLUDE_PRERELEASE, '1');
  });

  test('preview.yml 保持内容仓取最新 v* tag（含预发布）', () => {
    const env = stepEnv(
      record(record(workflow('preview.yml').jobs).deploy),
      'checkout-content-v-tag.sh',
    );
    assert.equal(env.INCLUDE_PRERELEASE, '1');
  });

  test('生产工作流不允许预发布 tag', () => {
    for (const name of ['release.yml', 'daily-refresh.yml']) {
      assert.equal(read(name).includes('INCLUDE_PRERELEASE'), false, name);
      assert.equal(read(name).includes('--prerelease'), false, name);
    }
  });

  test('release.yml 遇到非正式版本 tag 时跳过测试与部署', () => {
    const jobs = record(workflow('release.yml').jobs);
    assert.equal(
      record(jobs.test).if,
      "needs.on-main.outputs.production == 'true'",
    );
    assert.equal(record(jobs.deploy).needs, 'test');
    assert.equal(read('release.yml').includes('不是正式版本'), true);
  });

  test('预览与生产工作流的内容仓检出不写死 ref', () => {
    for (const [file, job] of taggedContentJobs) {
      const checkout = contentCheckout(workflow(file), job);
      assert.equal('ref' in record(checkout.with), false, `${file} ${job}`);
    }
  });

  test('预览与生产工作流检出内容仓时 fetch-depth 为 0', () => {
    for (const [file, job] of taggedContentJobs) {
      const checkout = contentCheckout(workflow(file), job);
      assert.equal(record(checkout.with)['fetch-depth'], 0, `${file} ${job}`);
    }
  });

  test('预览与生产工作流检出内容仓时 fetch-tags 为 true', () => {
    for (const [file, job] of taggedContentJobs) {
      const checkout = contentCheckout(workflow(file), job);
      assert.equal(record(checkout.with)['fetch-tags'], true, `${file} ${job}`);
    }
  });

  test('预览与生产工作流调用 checkout-content-v-tag.sh 切到内容仓 tag', () => {
    for (const [file, job] of taggedContentJobs) {
      const run = contentTagCheckoutRun(workflow(file), job);
      assert.equal(
        run.includes('checkout-content-v-tag.sh'),
        true,
        `${file} ${job}`,
      );
    }
  });

  test('daily-refresh.yml 从本次工作流提交检出切 tag 脚本', () => {
    for (const job of ['test', 'deploy']) {
      const checkout = jobSteps(workflow('daily-refresh.yml'), job).find(
        (step) => record(step.with ?? {}).path === 'workflow-scripts',
      );
      assert.ok(checkout, job);
    }
  });

  test('daily-refresh.yml 取出脚本后删除嵌套的 workflow-scripts', () => {
    for (const job of ['test', 'deploy']) {
      const extract = jobSteps(workflow('daily-refresh.yml'), job).find(
        (step) => String(step.run ?? '').includes('rm -rf workflow-scripts'),
      );
      assert.ok(extract, job);
    }
  });

  test('内容仓检出的 ssh-key 来自 secrets.CONTENT_DEPLOY_KEY', () => {
    for (const [file, job] of contentJobs) {
      const checkout = contentCheckout(workflow(file), job);
      assert.equal(
        record(checkout.with)['ssh-key'],
        '$' + '{{ secrets.CONTENT_DEPLOY_KEY }}',
        `${file} ${job}`,
      );
    }
  });

  test('内容仓检出到工作区 huansite-content', () => {
    for (const [file, job] of contentJobs) {
      const checkout = contentCheckout(workflow(file), job);
      assert.equal(
        record(checkout.with).path,
        'huansite-content',
        `${file} ${job}`,
      );
    }
  });

  test('预览与发布缺少 CONTENT_DEPLOY_KEY 时以非 0 退出', () => {
    for (const [file, job] of contentJobs.filter(
      ([file]) => file !== 'test.yml',
    )) {
      const steps = jobSteps(workflow(file), job);
      const check = steps.find((step) =>
        String(step.run ?? '').includes('缺少 CONTENT_DEPLOY_KEY'),
      );
      assert.equal(
        String(check?.run ?? '').includes('exit 1'),
        true,
        `${file} ${job}`,
      );
    }
  });

  test('预览与发布的内容仓检出步骤不因缺少密钥而跳过', () => {
    for (const [file, job] of contentJobs.filter(
      ([file]) => file !== 'test.yml',
    )) {
      const checkout = contentCheckout(workflow(file), job);
      assert.equal(
        String(checkout.if ?? '').includes('CONTENT_DEPLOY_KEY'),
        false,
        `${file} ${job}`,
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
        `${file} ${job}`,
      );
    }
  });

  test('test.yml 没有密钥时回退到仓内示例内容', () => {
    const steps = jobSteps(workflow('test.yml'), 'test');
    const source = steps.find((step) => step.id === 'content');
    assert.ok(source);
    assert.equal(
      record(source.env).HAS_CONTENT_DEPLOY_KEY,
      '$' + "{{ secrets.CONTENT_DEPLOY_KEY != '' }}",
    );
    const run = String(source.run ?? '');
    assert.equal(run.includes('source=sample'), true);
    assert.equal(run.includes('source=repo'), true);
    assert.equal(run.includes('exit 1'), false);

    const checkout = contentCheckout(workflow('test.yml'), 'test');
    assert.equal(checkout.if, "steps.content.outputs.source == 'repo'");

    const setDir = steps.find((step) =>
      String(step.run ?? '').includes('HUANSITE_CONTENT_DIR='),
    );
    assert.equal(
      record(setDir?.env).CONTENT_SOURCE,
      '$' + '{{ steps.content.outputs.source }}',
    );
    assert.equal(
      String(setDir?.run ?? '').includes('tests/fixtures/sample-content'),
      true,
    );
  });

  test('main-preview.yml 调用 test.yml 时继承 secrets', () => {
    const testJob = record(record(workflow('main-preview.yml').jobs).test);
    assert.equal(testJob.secrets, 'inherit');
  });

  test('release.yml 调用 test.yml 时继承 secrets', () => {
    const testJob = record(record(workflow('release.yml').jobs).test);
    assert.equal(testJob.secrets, 'inherit');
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

describe('生产 environment', () => {
  test('生产部署与生产库迁移作业使用 production environment', () => {
    assert.equal(
      record(record(workflow('release.yml').jobs).deploy).environment,
      'production',
    );
  });

  test('测试与预览作业不使用 environment', () => {
    for (const [file, job] of [
      ['test.yml', 'test'],
      ['preview.yml', 'deploy'],
      ['main-preview.yml', 'upload'],
      ['release.yml', 'test'],
    ] as const) {
      assert.equal(
        record(record(workflow(file).jobs)[job]).environment,
        undefined,
        file,
      );
    }
  });
});

describe('concurrency 与超时', () => {
  test('test.yml 只在 PR 触发时按 PR 号分组并取消旧运行', () => {
    const concurrency = record(workflow('test.yml').concurrency);
    assert.equal(
      concurrency.group,
      "test-${{ github.event_name == 'pull_request' && format('pr-{0}', github.event.pull_request.number) || github.run_id }}",
    );
    assert.equal(
      concurrency['cancel-in-progress'],
      "${{ github.event_name == 'pull_request' }}",
    );
  });

  test('test.yml 的检查作业 15 分钟超时，且不按路径跳过', () => {
    const doc = workflow('test.yml');
    assert.equal(record(record(doc.jobs).test)['timeout-minutes'], 15);
    const on = record(doc.on);
    assert.equal('paths-ignore' in record(on.pull_request), false);
    assert.equal('paths' in record(on.pull_request), false);
  });

  test('release.yml 使用 release-production 组且不取消进行中的运行', () => {
    const concurrency = record(workflow('release.yml').concurrency);
    assert.equal(concurrency.group, 'release-production');
    assert.equal(concurrency['cancel-in-progress'], false);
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

function contentTagCheckoutRun(
  doc: { [key: string]: Yaml },
  job: string,
): string {
  const step = jobSteps(doc, job).find((item) =>
    String(item.run ?? '').includes('checkout-content-v-tag.sh'),
  );
  assert.ok(step, `${job} 没有切到内容仓 tag`);
  return String(step.run ?? '');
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

describe('每日刷新生产', () => {
  test('daily-refresh.yml 每天定时或手动触发，检出最新 v* tag 并部署生产', () => {
    const doc = workflow('daily-refresh.yml');
    const on = record(doc.on);
    assert.deepEqual(Object.keys(on).sort(), ['schedule', 'workflow_dispatch']);
    assert.deepEqual(on.schedule, [{ cron: '17 20 * * *' }]);
    const latest = jobSteps(doc, 'latest-tag')
      .map((step) => String(step.run ?? ''))
      .join('\n');
    assert.equal(latest.includes('select-v-tag.mjs'), true);
    for (const job of ['test', 'deploy']) {
      const checkout = jobSteps(doc, job).find(
        (step) =>
          String(step.uses ?? '').startsWith('actions/checkout@') &&
          !record(step.with).repository,
      );
      assert.ok(checkout, job);
      assert.equal(
        record(checkout.with).ref,
        'refs/tags/$' + '{{ needs.latest-tag.outputs.tag }}',
        job,
      );
    }
    assert.equal(record(record(doc.jobs).deploy).environment, 'production');
    const steps = jobSteps(doc, 'deploy');
    const migration = steps.findIndex((step) =>
      String(step.run ?? '').includes('wrangler d1 migrations apply'),
    );
    const deployAt = steps.findIndex((step) =>
      String(step.run ?? '').includes('wrangler deploy'),
    );
    assert.equal(migration >= 0 && migration < deployAt, true);
    const deployStep = steps[deployAt];
    assert.ok(deployStep);
    assert.equal(
      record(deployStep.env).GITHUB_TOKEN,
      '$' + '{{ secrets.GITHUB_TOKEN }}',
    );
  });

  test('daily-refresh.yml 与 release.yml 共用 release-production 组且不取消进行中的运行', () => {
    const concurrency = record(workflow('daily-refresh.yml').concurrency);
    assert.equal(concurrency.group, 'release-production');
    assert.equal(concurrency['cancel-in-progress'], false);
  });
});
