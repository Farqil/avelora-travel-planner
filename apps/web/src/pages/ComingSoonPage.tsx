/** Placeholder for pages built in a later phase. */
export function ComingSoonPage({ title, phase }: { title: string; phase: string }) {
  return (
    <>
      <header className="page-header">
        <p className="eyebrow">{phase}</p>
        <h1>{title}</h1>
        <hr className="rule" />
      </header>
      <section className="card card-open">
        <p>This page is built in {phase}.</p>
      </section>
    </>
  );
}
