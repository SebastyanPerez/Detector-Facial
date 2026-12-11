interface AtempoLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  subtitle?: string;
}

const SIZE_MAP = {
  sm: { box: 'w-8 h-8 rounded-[10px]', svg: 18, text: 'text-base' },
  md: { box: 'w-9 h-9 rounded-[11px]', svg: 20, text: 'text-lg' },
  lg: { box: 'w-12 h-12 rounded-[14px]', svg: 26, text: 'text-xl' },
};

export function AtempoLogo({ size = 'md', showWordmark = true, subtitle }: AtempoLogoProps) {
  const cfg = SIZE_MAP[size];

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div
        className={`${cfg.box} bg-[var(--primary)] flex items-center justify-center flex-shrink-0`}
        aria-hidden="true"
      >
        <svg width={cfg.svg} height={cfg.svg} viewBox="0 0 24 24" fill="none">
          <circle
            cx="12"
            cy="12"
            r="7.5"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeDasharray="36 11"
            transform="rotate(-55 12 12)"
          />
          <path
            d="M12 7.5V12L15.5 14.2"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="1.25" fill="#FFFFFF" />
        </svg>
      </div>
      {showWordmark && (
        <div className="min-w-0">
          <span className={`font-display font-bold tracking-tight text-[var(--foreground)] block truncate ${cfg.text}`}>
            Atempo
          </span>
          {subtitle && (
            <span className="text-xs text-[var(--foreground-secondary)] block truncate">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
