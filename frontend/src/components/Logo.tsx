/** Full Avelora logo: navy on light surfaces, mist on navy bands. */
export function Logo({ className, tone = 'navy' }: { className?: string; tone?: 'navy' | 'mist' }) {
  return (
    <img className={className} src={tone === 'mist' ? '/logo-full-mist.svg' : '/logo-full-navy.svg'} alt="Avelora" />
  );
}
