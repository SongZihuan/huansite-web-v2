/**
 * 依赖输入：#profile（个人档案）、#codehuan（品牌资料）。
 * 目标输出：站名、对外称呼、法定名、角色、所在地、前台接待员、邮箱与 GitHub/X 外链。
 * 任务边界：只映射内容仓生成物里的个人与品牌字段，不读 config/config.json，不渲染界面。
 */
import { codehuan } from './codehuan.ts';
import { profile } from './profile.ts';

export const siteIdentity = {
  name: codehuan.name,
  person: profile.person.nickname,
  legalName: profile.person.legalName,
  role: profile.person.role,
  location: profile.person.location,
  receptionist: codehuan.receptionist.name,
  email: profile.accounts.email.value,
  emailLink: profile.accounts.email.link,
  github: profile.accounts.github.link,
  githubOwner: profile.accounts.github.value,
  x: profile.accounts.x.link,
} as const;
