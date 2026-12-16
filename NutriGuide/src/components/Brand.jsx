export function BrandMark({ className = '' }) {
  return (
    <span className={`brand-icon ${className}`} aria-hidden="true">
      <svg viewBox="0 0 40 40" fill="none">
        <circle cx="20" cy="20" r="16.25" stroke="currentColor" strokeOpacity=".28" strokeWidth="1.2" />
        <path d="M11.2 24.7c.5-8 6.9-13.4 17.6-14.2-.4 9.2-5 15.3-12.7 16.2" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" />
        <path d="M13.5 28.3c3.2-5 7.5-8.8 12.8-12" stroke="currentColor" strokeLinecap="round" strokeWidth="2.2" />
        <path d="M20.3 20.7c-.3 2.2.1 4.4 1.2 6.4" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5" strokeOpacity=".72" />
      </svg>
    </span>
  );
}

export default function BrandLockup({ caption = true }) {
  return (
    <span className="brand-lockup">
      <BrandMark />
      <span className="brand-copy">
        <span className="brand-name">Neutri<span>lin</span></span>
        {caption && <span className="brand-caption">YOUR DAILY WELLNESS</span>}
      </span>
    </span>
  );
}
