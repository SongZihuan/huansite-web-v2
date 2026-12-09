import { StoryCornerMenu } from './story-corner-menu.ts';
import { CameraLockIcon } from './story-icons.ts';
import { text } from './text.ts';

/**
 * 右上角悬浮的圆形小图标组：「已发现」圆形徽章、固定镜头图标按钮与导航菜单按钮。
 * 聊天与项目面板打开时自动隐藏计数与固定镜头，仅保留菜单入口。
 */
export function StoryHud(props: {
  currentPath: string;
  found: number | null;
  total: number;
  showProgress: boolean;
  fixedCamera: boolean;
  showModeToggle: boolean;
  onToggleMode: () => void;
}) {
  const foundLabel =
    props.found !== null
      ? `${text.foundPrefix}${props.found}${text.foundMiddle}${props.total}${text.foundSuffix}`
      : '';

  return (
    <div className="story-hud">
      {props.showProgress && props.found !== null ? (
        <output
          className="story-found"
          aria-label={foundLabel}
          title={foundLabel}
        >
          <span aria-hidden="true">
            {props.found}/{props.total}
          </span>
        </output>
      ) : null}
      {props.showModeToggle ? (
        <button
          type="button"
          className="story-corner-btn story-mode-toggle"
          aria-pressed={props.fixedCamera}
          aria-label={text.fixedCamera}
          title={text.fixedCamera}
          onClick={props.onToggleMode}
        >
          {CameraLockIcon()}
        </button>
      ) : null}
      <StoryCornerMenu currentPath={props.currentPath} />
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
