import { text } from './text.ts';

/**
 * 右上角的淡色状态条：「已发现 N/M」与固定镜头开关。
 * showModeToggle 为 false 时（深夜工位）只显示计数。
 */
export function StoryHud(props: {
  found: number;
  total: number;
  fixedCamera: boolean;
  showModeToggle: boolean;
  onToggleMode: () => void;
}) {
  return (
    <div className="story-hud">
      <p className="story-found">
        {text.found} {props.found}/{props.total}
      </p>
      {props.showModeToggle ? (
        <button
          type="button"
          className="story-mode-toggle"
          aria-pressed={props.fixedCamera}
          onClick={props.onToggleMode}
        >
          {text.fixedCamera}
        </button>
      ) : null}
    </div>
  );
}

/** 彩蛋轻提示。容器常驻，内容变化时由读屏播报。 */
export function StoryToast(props: { message: string | null }) {
  return (
    <p className="story-toast" role="status">
      {props.message ? (
        <span className="story-toast-inner">{props.message}</span>
      ) : null}
    </p>
  );
}
