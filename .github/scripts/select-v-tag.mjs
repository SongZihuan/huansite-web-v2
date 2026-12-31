#!/usr/bin/env node
// 在当前（或 --dir 指定的）git 仓库里选出 v* tag，把 tag 名打印到 stdout。
// 默认只接受正式 tag ^vX.Y.Z$；加 --prerelease 才同时接受 ^vX.Y.Z-[0-9A-Za-z.-]+$。
// 按 SemVer 排序取最新（同一版本号正式版高于预发布）。
// 加 --tag 校验并选用指定 tag，不再自动选最新。
// 选出的 tag 必须存在，且指向的提交在 origin/main 历史上。任一条件不满足时
// 向 stderr 输出中文 ::error:: 并以 1 退出。--label 是报错里的仓库名称。
// 本脚本只选 tag，不切换工作区；切换由 checkout-content-v-tag.sh 完成。
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';

const FORMAL = /^v(\d+)\.(\d+)\.(\d+)$/;
const PRERELEASE = /^v(\d+)\.(\d+)\.(\d+)-([0-9A-Za-z.-]+)$/;

const { values } = parseArgs({
  options: {
    dir: { type: 'string', default: '.' },
    label: { type: 'string', default: '代码仓' },
    prerelease: { type: 'boolean', default: false },
    tag: { type: 'string', default: '' },
  },
});

function fail(message) {
  console.error(`::error::${message}`);
  process.exit(1);
}

function git(...args) {
  try {
    return execFileSync('git', args, {
      cwd: values.dir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

function parse(tag) {
  const formal = FORMAL.exec(tag);
  if (formal) return { nums: formal.slice(1, 4).map(BigInt), pre: null };
  if (!values.prerelease) return null;
  const pre = PRERELEASE.exec(tag);
  if (!pre) return null;
  return { nums: pre.slice(1, 4).map(BigInt), pre: pre[4].split('.') };
}

const cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);

function compareIdentifiers(a, b) {
  const aNumeric = /^\d+$/.test(a);
  const bNumeric = /^\d+$/.test(b);
  if (aNumeric && bNumeric) return cmp(BigInt(a), BigInt(b));
  if (aNumeric || bNumeric) return aNumeric ? -1 : 1;
  return cmp(a, b);
}

/** 预发布部分比较：没有预发布部分（正式版）高于有预发布部分。 */
function comparePre(a, b) {
  if (!a || !b) return cmp(a ? 0 : 1, b ? 0 : 1);
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const result = compareIdentifiers(a[i], b[i]);
    if (result !== 0) return result;
  }
  return cmp(a.length, b.length);
}

/** SemVer 比较：正数表示 a 更新。 */
function compare(a, b) {
  for (let i = 0; i < 3; i++) {
    const result = cmp(a.nums[i], b.nums[i]);
    if (result !== 0) return result;
  }
  return comparePre(a.pre, b.pre);
}

const kind = values.prerelease ? '正式或预发布 ' : '正式 ';
let tag = values.tag;
if (tag) {
  if (!parse(tag))
    fail(`${values.label} tag ${tag} 格式不符合要求（需要${kind}vX.Y.Z 版本）`);
} else {
  const tags = (git('tag', '-l', 'v*') ?? '')
    .split('\n')
    .filter((name) => parse(name));
  tags.sort((a, b) => compare(parse(b), parse(a)));
  tag = tags[0];
  if (!tag) fail(`没有找到${values.label}符合条件的${kind}v* tag`);
}

const commit = git(
  'rev-parse',
  '--verify',
  '--quiet',
  `refs/tags/${tag}^{commit}`,
);
if (!commit) fail(`${values.label} tag ${tag} 不存在`);
if (!git('rev-parse', '--verify', '--quiet', 'origin/main')) {
  fail(`${values.label}缺少 origin/main，无法确认 tag 是否在历史上`);
}
if (git('merge-base', '--is-ancestor', commit, 'origin/main') === null) {
  fail(
    `${values.label} tag ${tag} 指向的提交 ${commit} 不在 origin/main 历史上`,
  );
}
console.log(tag);
