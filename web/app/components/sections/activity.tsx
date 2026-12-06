export function ActivityPanel(props: { title: string; summary: string }) {
  return (
    <section aria-labelledby="activity-title">
      <h2 id="activity-title">{props.title}</h2>
      <p>{props.summary}</p>
    </section>
  );
}
