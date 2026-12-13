interface BotLogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

export function BotLogo({ size = 28, showWordmark = true, className = '' }: BotLogoProps) {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none shrink-0 ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="9" className="fill-sky-500" />
        <path
          d="M8.5 11.5C8.5 9.84315 9.84315 8.5 11.5 8.5H20.5C22.1569 8.5 23.5 9.84315 23.5 11.5V17.5C23.5 19.1569 22.1569 20.5 20.5 20.5H14.5L10.2 23.8C9.65 24.22 8.85 23.83 8.85 23.14V20.2C8.62 19.81 8.5 19.36 8.5 18.88V11.5Z"
          stroke="white"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="13" cy="14.5" r="1.25" fill="white" />
        <circle cx="16" cy="14.5" r="1.25" fill="white" />
        <circle cx="19" cy="14.5" r="1.25" fill="white" />
      </svg>
      {showWordmark && (
        <span className="font-display text-base font-bold tracking-tight text-neutral-950 dark:text-white whitespace-nowrap">
          CHAT
        </span>
      )}
    </div>
  );
}
