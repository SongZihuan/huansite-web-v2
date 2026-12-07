/** 委托信正文：空行分段，段内换行保留。原文由调用方传入，不做任何改写。 */
export function LetterBody(props: { body: string }) {
  return (
    <div className="story-letter">
      {props.body.split('\n\n').map((paragraph) => (
        <p key={paragraph}>
          {paragraph.split('\n').map((line, index) => (
            <span key={line}>
              {index > 0 ? <br /> : null}
              {line}
            </span>
          ))}
        </p>
      ))}
    </div>
  );
}
