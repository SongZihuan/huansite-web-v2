#!/usr/bin/env bash
# 在已检出的内容仓目录中，切到 origin/main 历史上最新的 v* tag。
# 找不到 tag、tag 不存在，或不在 origin/main 历史上时失败。
set -euo pipefail

content_dir="${GITHUB_WORKSPACE:-.}/huansite-content"
cd "$content_dir"

CONTENT_TAG="$(git tag -l 'v*' --sort=-v:refname | head -n1)"
if [ -z "$CONTENT_TAG" ]; then
  echo '::error::没有找到内容仓 v* tag'
  exit 1
fi
if ! git rev-parse --verify --quiet "refs/tags/${CONTENT_TAG}" >/dev/null; then
  echo "::error::内容仓 tag ${CONTENT_TAG} 不存在"
  exit 1
fi
commit="$(git rev-parse "${CONTENT_TAG}^{commit}")"
if ! git rev-parse --verify --quiet origin/main >/dev/null; then
  echo '::error::内容仓缺少 origin/main，无法确认 tag 是否在历史上'
  exit 1
fi
if ! git merge-base --is-ancestor "$commit" origin/main; then
  echo "::error::内容仓 tag ${CONTENT_TAG} 指向的提交 ${commit} 不在 origin/main 历史上"
  exit 1
fi
git checkout --detach "refs/tags/${CONTENT_TAG}"
echo "内容仓 tag ${CONTENT_TAG} 指向 ${commit}，在 origin/main 历史上"
if [ -n "${GITHUB_ENV:-}" ]; then
  echo "CONTENT_TAG=${CONTENT_TAG}" >> "$GITHUB_ENV"
fi
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  {
    echo '## 内容仓'
    echo ''
    echo "- tag：\`${CONTENT_TAG}\`"
    echo "- 提交：\`${commit}\`"
  } >> "$GITHUB_STEP_SUMMARY"
fi
