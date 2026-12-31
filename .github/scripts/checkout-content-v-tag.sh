#!/usr/bin/env bash
# 在已检出的内容仓目录中，切到 origin/main 历史上选定的 v* tag。
# 选择逻辑在同目录的 select-v-tag.mjs：默认只选正式 tag；
# 环境变量 INCLUDE_PRERELEASE=1 时同时接受预发布 tag（预览用，生产不得设置）。
# REQUESTED_TAG 非空时改用该 tag，不自动选最新。
# 找不到 tag、tag 不存在，或不在 origin/main 历史上时失败。
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
content_dir="${GITHUB_WORKSPACE:-.}/huansite-content"
cd "$content_dir"

select_args=(--label 内容仓)
if [ "${INCLUDE_PRERELEASE:-}" = '1' ]; then
  select_args+=(--prerelease)
fi
if [ -n "${REQUESTED_TAG:-}" ]; then
  select_args+=(--tag "$REQUESTED_TAG")
fi

CONTENT_TAG="$(node "$script_dir/select-v-tag.mjs" "${select_args[@]}")"
commit="$(git rev-parse "${CONTENT_TAG}^{commit}")"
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
