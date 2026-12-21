/**
 * 依赖输入：@huansite/config/privacy（config/privacy.json 的隐私政策全文）。
 * 目标输出：隐私政策标题、更新日期与各节文案。
 * 任务边界：只读取站点级合规声明，不插入联系邮箱，不渲染界面。
 */
import data from '@huansite/config/privacy' with { type: 'json' };

export const privacy = data;
