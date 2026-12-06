/**
 * 依赖输入：业务列表、当前选中索引与切换回调。
 * 目标输出：当前选中业务的左右切换条、工位按钮、简介文案与外链入口。
 * 任务边界：纯界面与键盘交互组件，业务数据来自调用方。
 */
import type { KeyboardEvent } from 'react';
import type { Business } from '#/lib/businesses.ts';
import { text } from './text.ts';

export function OfficeSpotlight(props: {
  businesses: readonly Business[];
  selectedIndex: number;
  onStep: (delta: number) => void;
  onSelect: (index: number) => void;
}) {
  const current = props.businesses[props.selectedIndex] ?? props.businesses[0];
  if (!current) return null;

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      props.onStep(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      props.onStep(1);
    }
  };

  return (
    <section
      className="office-spotlight"
      aria-label={text.switcherLabel}
      onKeyDown={handleKeyDown}
    >
      <div className="office-switcher">
        <button
          type="button"
          className="toy-icon-btn"
          aria-label={text.prevBusiness}
          onClick={() => props.onStep(-1)}
        >
          <span aria-hidden="true">←</span>
        </button>

        <div className="office-current-head" aria-live="polite">
          <span
            className={`office-role-pill office-role-pill--${current.accent}`}
          >
            {current.role}
          </span>
          <h2>{current.name}</h2>
          <p className="office-tagline">{current.tagline}</p>
          <div className="office-dots">
            {props.businesses.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className="office-dot-btn"
                aria-pressed={idx === props.selectedIndex}
                onClick={() => props.onSelect(idx)}
              >
                {item.name}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          className="toy-icon-btn"
          aria-label={text.nextBusiness}
          onClick={() => props.onStep(1)}
        >
          <span aria-hidden="true">→</span>
        </button>
      </div>

      <div className="office-detail-body">
        <p className="office-detail-copy">{current.description}</p>
        <a
          className="toy-cta-link"
          href={current.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span>{text.visitLink}</span>
          <span aria-hidden="true">↗</span>
        </a>
      </div>
    </section>
  );
}
