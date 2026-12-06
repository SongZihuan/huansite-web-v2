/** 玩具机器人头像。busy 时天线灯闪、眼睛看向一侧。纯装饰，对读屏隐藏。 */
export function ChatAvatar(props: { busy: boolean; compact: boolean }) {
  const classes = [
    'chat-avatar',
    props.compact ? 'chat-avatar--compact' : '',
    props.busy ? 'chat-avatar--busy' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={classes} aria-hidden="true">
      <svg viewBox="0 0 120 120" role="presentation" focusable="false">
        <g className="chat-avatar-bob">
          <line
            x1="60"
            y1="26"
            x2="60"
            y2="12"
            stroke="#1c2434"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle className="chat-avatar-light" cx="60" cy="10" r="7" />
          <rect x="12" y="50" width="12" height="26" rx="6" fill="#c81e1e" />
          <rect x="96" y="50" width="12" height="26" rx="6" fill="#c81e1e" />
          <rect
            x="20"
            y="26"
            width="80"
            height="74"
            rx="26"
            fill="#facc15"
            stroke="#b7742e"
            strokeWidth="3"
          />
          <rect x="30" y="40" width="60" height="36" rx="16" fill="#1d4ed8" />
          <g className="chat-avatar-eyes">
            <circle cx="47" cy="58" r="8" fill="#ffffff" />
            <circle cx="73" cy="58" r="8" fill="#ffffff" />
            <circle
              className="chat-avatar-pupil"
              cx="48"
              cy="59"
              r="3.5"
              fill="#1c2434"
            />
            <circle
              className="chat-avatar-pupil"
              cx="74"
              cy="59"
              r="3.5"
              fill="#1c2434"
            />
          </g>
          <path
            d="M48 86 Q60 94 72 86"
            fill="none"
            stroke="#713f12"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="34" cy="86" r="5" fill="#fca5a5" />
          <circle cx="86" cy="86" r="5" fill="#fca5a5" />
          <rect
            x="26"
            y="30"
            width="22"
            height="8"
            rx="4"
            fill="#fff8eb"
            opacity="0.7"
          />
        </g>
      </svg>
    </div>
  );
}
