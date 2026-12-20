/**
 * 依赖输入：#profile（个人档案）、#codehuan（品牌资料）。
 * 目标输出：站名、对外称呼、法定名、邮箱与 GitHub/X 外链。
 * 任务边界：只映射内容仓生成物里的个人与品牌字段，不读 web/config.json，不渲染界面。
 */
import { codehuan } from './codehuan.ts';
import { profile } from './profile.ts';

export const siteIdentity = {
  name: codehuan.name,
  person: profile.person.nickname,
  legalName: profile.person.legalName,
  email: profile.accounts.email.value,
  emailLink: profile.accounts.email.link,
  github: profile.accounts.github.link,
  githubOwner: profile.accounts.github.value,
  x: profile.accounts.x.link,
} as const;
