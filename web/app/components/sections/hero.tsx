export function Hero(props: { title: string; summary: string }) {
  return (
    <section aria-labelledby="hero-title">
      <h1 id="hero-title">{props.title}</h1>
      <p>{props.summary}</p>
    </section>
  );
}
