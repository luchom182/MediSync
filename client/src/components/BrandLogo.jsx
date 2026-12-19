import React from 'react';

export const BrandLogo = ({ size = 34, showWordmark = true, subtitle = '' }) => (
  <div className="brand-lockup">
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <rect width="64" height="64" rx="18" fill="var(--brand)" />
      <rect x="13" y="17" width="38" height="34" rx="9" stroke="#F7F5F0" strokeWidth="3.2" />
      <path d="M23 12V20M41 12V20" stroke="#F7F5F0" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M32 27V41M25 34H39" stroke="#E5B687" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
    {showWordmark && (
      <div className="brand-text">
        <span className="brand-name">MediSync</span>
        {subtitle && <span className="brand-subtitle">{subtitle}</span>}
      </div>
    )}
  </div>
);
