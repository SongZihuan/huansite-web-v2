import { useState } from 'react';

/**
 * 咖啡机彩蛋：每按一次接一杯，杯子注满，换一句记账的话。
 * 杯数只在本次浏览里计，不存储、不发请求。减少动态时没有注入动画。
 */
export function CoffeeMachine(props: {
  pourLabel: string;
  lines: readonly string[];
  countLabel: (cups: number) => string;
  /** 接了一杯之后调用，参数是累计杯数。 */
  onPour?: (cups: number) => void;
}) {
  const [cups, setCups] = useState(0);
  const line =
    cups > 0 ? props.lines[(cups - 1) % props.lines.length] : props.lines[0];
  return (
    <div className="story-coffee">
      <div
        key={cups}
        className={cups > 0 ? 'story-cup story-cup--pour' : 'story-cup'}
        aria-hidden="true"
      >
        <span className="story-cup-steam" />
        <span className="story-cup-fill" />
        <span className="story-cup-handle" />
      </div>
      <p className="story-coffee-line" aria-live="polite">
        {line}
      </p>
      <div className="story-coffee-actions">
        <button
          type="button"
          className="story-btn story-btn--amber"
          onClick={() => {
            props.onPour?.(cups + 1);
            setCups((n) => n + 1);
          }}
        >
          {props.pourLabel}
        </button>
        {cups > 0 ? (
          <span className="story-coffee-count">{props.countLabel(cups)}</span>
        ) : null}
      </div>
    </div>
  );
}
