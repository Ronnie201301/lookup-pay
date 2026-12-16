/**
 * LookUp Zimbabwe — SVG logo component.
 * A location-pin with a magnifying-glass lens — represents
 * "discover local businesses".
 *
 * Props:
 *   size    {number}  height in px (default 36)
 *   variant 'dark'|'light'|'gold'  (default 'dark')
 *   showText {boolean} show "LookUp" wordmark beside icon (default true)
 */
export default function LookUpLogo({ size = 36, variant = 'dark', showText = true, className = '' }) {
  const colors = {
    dark:  { icon: '#101010', pin: '#D6A83D', text: '#101010' },
    light: { icon: '#FFFFFF', pin: '#D6A83D', text: '#FFFFFF' },
    gold:  { icon: '#D6A83D', pin: '#101010', text: '#D6A83D' },
  }[variant] || { icon: '#101010', pin: '#D6A83D', text: '#101010' };

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {/* SVG Icon — location pin with magnifying glass */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ flexShrink: 0 }}
      >
        {/* Outer pin shape */}
        <path
          d="M24 4C16.268 4 10 10.268 10 18C10 26.5 20 38.5 23.1 42.3C23.5 42.8 24.5 42.8 24.9 42.3C28 38.5 38 26.5 38 18C38 10.268 31.732 4 24 4Z"
          fill={colors.pin}
          opacity="0.95"
        />
        {/* White circle inside pin */}
        <circle cx="24" cy="18" r="8" fill="white" />
        {/* Magnifying glass circle */}
        <circle
          cx="22.5"
          cy="16.5"
          r="4"
          stroke={colors.icon}
          strokeWidth="2"
          fill="none"
        />
        {/* Magnifying glass handle */}
        <line
          x1="25.5"
          y1="19.5"
          x2="28"
          y2="22"
          stroke={colors.icon}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>

      {/* Wordmark */}
      {showText && (
        <span
          style={{
            fontFamily: '"Manrope", "Inter", system-ui, sans-serif',
            fontWeight: 800,
            fontSize: size * 0.56,
            letterSpacing: '-0.03em',
            color: colors.text,
            lineHeight: 1,
          }}
        >
          Look<span style={{ color: colors.pin }}>Up</span>
        </span>
      )}
    </div>
  );
}
