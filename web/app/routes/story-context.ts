/**
 * 单页体验布局路由交给子路由的共享状态：跨面板保留的对话，以及关闭面板时的去向。
 */
import { useOutletContext } from 'react-router';
import type { ChatSession } from './chat-session.ts';

export type StoryOutletContext = {
  readonly chat: ChatSession;
  /** 切到体验内的另一个地址；与当前地址相同时什么都不做。 */
  readonly go: (path: string) => void;
};

export function useStoryContext(): StoryOutletContext {
  return useOutletContext<StoryOutletContext>();
}
