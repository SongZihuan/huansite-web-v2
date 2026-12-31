import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';

const script = new URL(
  '../.github/scripts/checkout-content-v-tag.sh',
  import.meta.url,
);
const source = readFileSync(script, 'utf8');

describe('checkout-content-v-tag.sh', () => {
  test('切到 tag 的 refs/tags 引用', () => {
    assert.equal(
      source.includes('git checkout --detach "refs/tags/$' + '{CONTENT_TAG}"'),
      true,
    );
  });

  test('把内容仓 tag 写入 Step Summary', () => {
    assert.equal(source.includes('GITHUB_STEP_SUMMARY'), true);
  });

  test('有多个正式 tag 时 HEAD 落在语义版本最新且位于 origin/main 的 tag', () => {
    const workspace = contentRepo({
      tags: [
        ['v0.2.0', 'main'],
        ['v0.10.0', 'main'],
        ['v0.9.0', 'main'],
      ],
    });
    assert.equal(selectedTag(workspace), 'v0.10.0');
  });

  test('默认不选预发布 tag，HEAD 落在最新正式 tag', () => {
    const workspace = contentRepo({
      tags: [
        ['v0.2.0', 'main'],
        ['v0.3.0-rc.1', 'main'],
      ],
    });
    assert.equal(selectedTag(workspace), 'v0.2.0');
  });

  test('INCLUDE_PRERELEASE=1 时选中比正式版更新的预发布 tag', () => {
    const workspace = contentRepo({
      tags: [
        ['v0.2.0', 'main'],
        ['v0.3.0-rc.1', 'main'],
      ],
    });
    assert.equal(
      selectedTag(workspace, { INCLUDE_PRERELEASE: '1' }),
      'v0.3.0-rc.1',
    );
  });

  test('INCLUDE_PRERELEASE=1 时同版本号的正式版高于预发布', () => {
    const workspace = contentRepo({
      tags: [
        ['v0.3.0', 'main'],
        ['v0.3.0-rc.2', 'main'],
      ],
    });
    assert.equal(selectedTag(workspace, { INCLUDE_PRERELEASE: '1' }), 'v0.3.0');
  });

  test('预发布标识符按 SemVer 比较：rc.10 高于 rc.2，rc.2 高于 beta.11', () => {
    const workspace = contentRepo({
      tags: [
        ['v0.3.0-beta.11', 'main'],
        ['v0.3.0-rc.10', 'main'],
        ['v0.3.0-rc.2', 'main'],
      ],
    });
    assert.equal(
      selectedTag(workspace, { INCLUDE_PRERELEASE: '1' }),
      'v0.3.0-rc.10',
    );
  });

  test('REQUESTED_TAG 指定的预发布 tag 被选中，即使有更新的 tag', () => {
    const workspace = contentRepo({
      tags: [
        ['v0.3.0-rc.1', 'main'],
        ['v0.3.0', 'main'],
      ],
    });
    assert.equal(
      selectedTag(workspace, {
        INCLUDE_PRERELEASE: '1',
        REQUESTED_TAG: 'v0.3.0-rc.1',
      }),
      'v0.3.0-rc.1',
    );
  });

  test('未包含预发布时 REQUESTED_TAG 是预发布 tag 则退出码不是 0', () => {
    const workspace = contentRepo({ tags: [['v0.3.0-rc.1', 'main']] });
    const result = runScript(workspace, { REQUESTED_TAG: 'v0.3.0-rc.1' });
    assert.equal(result.status !== 0, true);
  });

  test('REQUESTED_TAG 格式不合法时 stderr 报中文错误', () => {
    const workspace = contentRepo({ tags: [['v0.3.0', 'main']] });
    const result = runScript(workspace, {
      INCLUDE_PRERELEASE: '1',
      REQUESTED_TAG: 'v0.3',
    });
    assert.equal(result.stderr.includes('格式不符合要求'), true);
  });

  test('REQUESTED_TAG 不存在时退出码不是 0', () => {
    const workspace = contentRepo({ tags: [['v0.3.0', 'main']] });
    const result = runScript(workspace, { REQUESTED_TAG: 'v0.9.0' });
    assert.equal(result.status !== 0, true);
  });

  test('REQUESTED_TAG 不在 origin/main 历史上时退出码不是 0', () => {
    const workspace = contentRepo({
      tags: [
        ['v0.1.0', 'main'],
        ['v0.2.0-rc.1', 'side'],
      ],
    });
    const result = runScript(workspace, {
      INCLUDE_PRERELEASE: '1',
      REQUESTED_TAG: 'v0.2.0-rc.1',
    });
    assert.equal(result.status !== 0, true);
  });

  test('只有预发布 tag 且未包含预发布时 stderr 报找不到 tag', () => {
    const workspace = contentRepo({ tags: [['v0.3.0-rc.1', 'main']] });
    const result = runScript(workspace);
    assert.equal(result.stderr.includes('没有找到内容仓符合条件'), true);
  });

  test('没有 v* tag 时退出码不是 0', () => {
    const workspace = contentRepo({ tags: [] });
    assert.equal(runScript(workspace).status !== 0, true);
  });

  test('最新 tag 不在 origin/main 历史上时退出码不是 0', () => {
    const workspace = contentRepo({
      tags: [
        ['v0.1.0', 'main'],
        ['v0.2.0', 'side'],
      ],
    });
    assert.equal(runScript(workspace).status !== 0, true);
  });
});

describe('select-v-tag.mjs', () => {
  test('stdout 只输出选中的最新正式 tag', () => {
    const workspace = contentRepo({
      tags: [
        ['v0.1.0', 'main'],
        ['v0.2.0-rc.1', 'main'],
      ],
    });
    const result = runSelect(workspace, []);
    assert.equal(result.stdout.trim(), 'v0.1.0');
  });

  test('--prerelease 时 stdout 输出最新预发布 tag', () => {
    const workspace = contentRepo({
      tags: [
        ['v0.1.0', 'main'],
        ['v0.2.0-rc.1', 'main'],
      ],
    });
    const result = runSelect(workspace, ['--prerelease']);
    assert.equal(result.stdout.trim(), 'v0.2.0-rc.1');
  });

  test('--label 写进错误信息', () => {
    const workspace = contentRepo({ tags: [] });
    const result = runSelect(workspace, ['--label', '代码仓']);
    assert.equal(result.stderr.includes('没有找到代码仓符合条件'), true);
  });
});

function contentRepo(options: { tags: [string, 'main' | 'side'][] }): string {
  const workspace = mkdtempSync(join(tmpdir(), 'huansite-content-tag-'));
  const content = join(workspace, 'huansite-content');
  mkdirSync(content);
  git(workspace, ['init', '-b', 'main'], content);
  git(workspace, ['config', 'user.email', 'test@example.com'], content);
  git(workspace, ['config', 'user.name', 'test'], content);
  writeFileSync(join(content, 'posts'), '');
  git(workspace, ['add', 'posts'], content);
  git(workspace, ['commit', '-m', 'main'], content);
  git(workspace, ['checkout', '-b', 'side'], content);
  writeFileSync(join(content, 'side'), '');
  git(workspace, ['add', 'side'], content);
  git(workspace, ['commit', '-m', 'side'], content);
  git(workspace, ['checkout', 'main'], content);
  for (const [tag, branch] of options.tags) {
    git(workspace, ['checkout', branch], content);
    writeFileSync(join(content, tag), tag);
    git(workspace, ['add', tag], content);
    git(workspace, ['commit', '-m', tag], content);
    git(workspace, ['tag', tag], content);
  }
  git(workspace, ['checkout', 'main'], content);
  git(
    workspace,
    ['update-ref', 'refs/remotes/origin/main', 'refs/heads/main'],
    content,
  );
  return workspace;
}

const selectScript = new URL(
  '../.github/scripts/select-v-tag.mjs',
  import.meta.url,
);

type Result = { status: number | null; stdout: string; stderr: string };

function run(file: string, args: string[], cwd: string, env: object): Result {
  const result = spawnSync(file, args, {
    cwd,
    env: { ...process.env, NODE_OPTIONS: '', ...env },
    encoding: 'utf8',
  });
  return {
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
  };
}

function runScript(
  workspace: string,
  env: { [key: string]: string } = {},
): Result {
  return run('bash', [script.pathname], workspace, {
    GITHUB_WORKSPACE: workspace,
    GITHUB_ENV: join(workspace, 'github-env'),
    GITHUB_STEP_SUMMARY: join(workspace, 'github-summary'),
    ...env,
  });
}

function runSelect(workspace: string, args: string[]): Result {
  return run(
    'node',
    [
      selectScript.pathname,
      '--dir',
      join(workspace, 'huansite-content'),
      ...args,
    ],
    workspace,
    {},
  );
}

function selectedTag(
  workspace: string,
  env: { [key: string]: string } = {},
): string {
  const result = runScript(workspace, env);
  assert.equal(result.status, 0, result.stderr);
  return headTag(workspace);
}

function headTag(workspace: string): string {
  return git(
    workspace,
    ['describe', '--tags', '--exact-match'],
    join(workspace, 'huansite-content'),
  );
}

function git(workspace: string, args: string[], cwd = workspace): string {
  return execFileSync('git', args, {
    cwd: cwd === workspace ? workspace : cwd,
    encoding: 'utf8',
  }).trim();
}
