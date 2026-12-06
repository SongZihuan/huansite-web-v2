export function ActivityPanel(props: { title: string; summary: string }) {
  return (
    <section
      className="toy-panel toy-panel--warm"
      aria-labelledby="activity-title"
    >
      <div className="section-head">
        <h2 id="activity-title">{props.title}</h2>
      </div>
      <p>{props.summary}</p>
    </section>
  );
}
