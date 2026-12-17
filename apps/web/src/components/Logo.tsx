/** Full Avelora logo: navy on light backgrounds, mist on dark ones. */
export function Logo({ className, tone = 'auto' }: { className?: string; tone?: 'auto' | 'light' }) {
  if (tone === 'light') {
    return <img className={className} src="/logo-full-mist.svg" alt="Avelora" />;
  }
  return (
    <>
      <img className={`${className ?? ''} logo-light`} src="/logo-full-navy.svg" alt="Avelora" />
      <img className={`${className ?? ''} logo-dark`} src="/logo-full-mist.svg" alt="Avelora" />
    </>
  );
}
