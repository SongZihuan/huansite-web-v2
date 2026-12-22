import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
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
  test('按语义版本取最新 v* tag', () => {
    assert.equal(
      source.includes("git tag -l 'v*' --sort=-v:refname | head -n1"),
      true,
    );
  });

  test('确认 tag 在 origin/main 历史上', () => {
    assert.equal(source.includes('merge-base --is-ancestor'), true);
  });

  test('切到 tag 的 refs/tags 引用', () => {
    assert.equal(
      source.includes('git checkout --detach "refs/tags/$' + '{CONTENT_TAG}"'),
      true,
    );
  });

  test('找不到 v* tag 时报错', () => {
    assert.equal(source.includes('没有找到内容仓 v* tag'), true);
  });

  test('找不到 v* tag 时以非 0 退出', () => {
    assert.equal(source.includes('exit 1'), true);
  });

  test('把内容仓 tag 写入 Step Summary', () => {
    assert.equal(source.includes('GITHUB_STEP_SUMMARY'), true);
  });

  test('有多个 v* tag 时 HEAD 落在语义版本最新且位于 origin/main 的 tag', () => {
    const workspace = contentRepo({
      tags: [
        ['v0.1.0', 'main'],
        ['v0.2.0', 'main'],
      ],
    });
    runScript(workspace);
    assert.equal(
      git(
        workspace,
        ['describe', '--tags', '--exact-match'],
        join(workspace, 'huansite-content'),
      ),
      'v0.2.0',
    );
  });

  test('没有 v* tag 时退出码不是 0', () => {
    const workspace = contentRepo({ tags: [] });
    assert.equal(runScript(workspace).status !== 0, true);
  });

  test('最新 v* tag 不在 origin/main 历史上时退出码不是 0', () => {
    const workspace = contentRepo({
      tags: [
        ['v0.1.0', 'main'],
        ['v0.2.0', 'side'],
      ],
    });
    assert.equal(runScript(workspace).status !== 0, true);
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

function runScript(workspace: string): { status: number | null } {
  try {
    execFileSync('bash', [script.pathname], {
      cwd: workspace,
      env: {
        ...process.env,
        GITHUB_WORKSPACE: workspace,
        GITHUB_ENV: join(workspace, 'github-env'),
        GITHUB_STEP_SUMMARY: join(workspace, 'github-summary'),
      },
      stdio: 'pipe',
    });
    return { status: 0 };
  } catch (error) {
    const status =
      error && typeof error === 'object' && 'status' in error
        ? Number(error.status)
        : 1;
    return { status };
  }
}

function git(workspace: string, args: string[], cwd = workspace): string {
  return execFileSync('git', args, {
    cwd: cwd === workspace ? workspace : cwd,
    encoding: 'utf8',
  }).trim();
}
