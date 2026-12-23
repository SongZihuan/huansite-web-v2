/**
 * 依赖输入：@huansite/config/privacy（config/privacy.json 的中文隐私政策全文）、
 *   privacy-en.ts 的英文隐私政策全文。
 * 目标输出：中文隐私政策常量，以及按 locale 返回对应语言全文的 privacyFor。
 * 任务边界：只提供站点级合规声明，不插入联系邮箱，不渲染界面。
 */
import data from '@huansite/config/privacy' with { type: 'json' };
import type { Locale } from './locale.ts';
import { privacyEn } from './privacy-en.ts';

export const privacy = data;

/** 按页面语言返回隐私政策全文；英文与中文事实保持一致。 */
export function privacyFor(locale: Locale): typeof privacy {
  return locale === 'en' ? privacyEn : privacy;
}
