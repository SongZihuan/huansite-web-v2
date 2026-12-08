/**
 * 前台接待员小码头像：深色玻璃终端里的一枚信号光点。busy 时光点脉动、波形滚动。
 * 颜色全部来自 app.css 的类名。纯装饰，对读屏隐藏。
 */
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
        <rect
          className="chat-avatar-frame"
          x="10"
          y="10"
          width="100"
          height="100"
          rx="6"
        />
        <path
          className="chat-avatar-grid"
          d="M10 40H110M10 80H110M40 10V110M80 10V110"
        />
        <path
          className="chat-avatar-wave"
          d="M22 74 L36 74 L44 58 L52 88 L60 50 L68 82 L76 66 L84 74 L98 74"
        />
        <circle className="chat-avatar-core" cx="60" cy="40" r="7" />
        <circle className="chat-avatar-halo" cx="60" cy="40" r="15" />
        <path
          className="chat-avatar-corner"
          d="M10 26V10H26M94 10H110V26M110 94V110H94M26 110H10V94"
        />
      </svg>
    </div>
  );
}
