/**
 * 依赖输入：/chat 路由传入的消息、输入框状态、建议问题和错误文案。
 * 目标输出：前台接待员小码头像、消息气泡列表（role="log"）、底部输入框、建议问题、错误提示与一篇只显示标题的精选文章入口。
 * 任务边界：纯展示，不发请求、不持有对话状态。框架文案（输入框名称、按钮名）在 text.ts。
 */
export { ChatAvatar } from './chat-avatar.tsx';
export { ChatComposer } from './chat-composer.tsx';
export { ChatNotice } from './chat-notice.tsx';
export { MessageList } from './message-list.tsx';
export { PostGuide } from './post-guide.tsx';
export { SuggestionList } from './suggestion-list.tsx';
