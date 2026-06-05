import './VoxaLogo.css'

export default function VoxaLogo({ size = 'md', showText = true, onClick }) {
  const sizes = { sm: 30, md: 38, lg: 50, xl: 72 }
  const px = sizes[size] || sizes.md

  return (
    <div className={`voxa-logo voxa-logo--${size}`} onClick={onClick}>
      <div className="voxa-logo__icon">
        <svg width={px} height={px} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="lgBg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
              <stop stopColor="#7c3aed" />
              <stop offset="1" stopColor="#1d4ed8" />
            </linearGradient>
            <linearGradient id="lgShine" x1="0" y1="0" x2="0" y2="48" gradientUnits="userSpaceOnUse">
              <stop stopColor="white" stopOpacity="0.18" />
              <stop offset="1" stopColor="white" stopOpacity="0" />
            </linearGradient>
          </defs>
          {/* App icon background */}
          <rect x="1" y="1" width="46" height="46" rx="14" fill="url(#lgBg)" />
          {/* Shine overlay */}
          <rect x="1" y="1" width="46" height="23" rx="14" fill="url(#lgShine)" />
          {/* V mark in white */}
          <path
            d="M13 14 L24 32 L35 14"
            stroke="white"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Dot accent */}
          <circle cx="24" cy="36.5" r="2.4" fill="white" fillOpacity="0.7" />
        </svg>
      </div>
      {showText && (
        <span className="voxa-logo__text">
          Voxa<span className="voxa-logo__news">News</span>
        </span>
      )}
    </div>
  )
}
