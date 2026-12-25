export function BrandMark({ className = '' }) {
  return (
    <span className={`brand-icon ${className}`} aria-hidden="true">
      <svg viewBox="0 0 40 40" fill="none">
        <circle cx="20" cy="20" r="16.5" stroke="currentColor" strokeOpacity=".3" strokeWidth="1.1" />
        <circle cx="20" cy="20" r="12.5" stroke="currentColor" strokeOpacity=".2" strokeWidth=".9" />
        <path d="M12.7 27.4V16l10.7 11.4V16" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.35" />
        <path d="M21.6 14.4c2.1-3.7 5.4-5.4 9.6-5.1-.3 4.3-2.2 7.2-6.2 8.1-1-1.2-2-2.1-3.4-3Z" fill="currentColor" fillOpacity=".95" />
        <path d="M24.3 15.4c1.6-1.5 3.5-2.7 5.6-3.5" stroke="#0b130d" strokeLinecap="round" strokeOpacity=".72" strokeWidth="1" />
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
