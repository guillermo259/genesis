import type { GeneratorIconId } from '../game/data';

interface GeneratorIconProps {
  icon: GeneratorIconId;
  color: string;
  className?: string;
}

export function GeneratorIcon({ icon, color, className = 'w-6 h-6' }: GeneratorIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      style={{ color }}
      aria-hidden="true"
      fill="none"
    >
      {icon === 'flame' && (
        <>
          <path
            d="M12 2c1.4 4.2-4.2 6.2-4.2 10.6a4.8 4.8 0 0 0 9.6 0c0-2.4-1.2-3.9-2.2-5.4-.4 1.3-1.2 2.2-2.2 2.7.7-2.8 0-5.4-1-7.9Z"
            fill="currentColor"
            stroke="#04060c"
            strokeWidth="1.2"
          />
          <path
            d="M12 10.8c.5 1.8-1.4 2.5-1.4 4.2a1.7 1.7 0 0 0 3.4 0c0-1.4-.9-2.8-2-4.2Z"
            fill="#fff7d6"
            opacity="0.85"
          />
        </>
      )}
      {icon === 'mirror' && (
        <>
          <path
            d="M12 2 20 12 12 22 4 12Z"
            fill="currentColor"
            stroke="#04060c"
            strokeWidth="1.2"
          />
          <path d="M12 5.5 16.2 12 12 18.5 7.8 12Z" fill="#fff7d6" opacity="0.55" />
          <path d="M12 2v20M4 12h16" stroke="#04060c" strokeWidth="0.9" opacity="0.35" />
        </>
      )}
      {icon === 'factory' && (
        <>
          <path
            d="M3 21V9.5l6 4v-4l6 4V5h4v16Z"
            fill="currentColor"
            stroke="#04060c"
            strokeWidth="1.2"
          />
          <rect x="6" y="15.5" width="2.8" height="2.8" fill="#fef3c7" opacity="0.85" />
          <rect x="11" y="15.5" width="2.8" height="2.8" fill="#fef3c7" opacity="0.85" />
          <rect x="15.8" y="8" width="1.6" height="2.5" fill="#04060c" opacity="0.45" />
        </>
      )}
      {icon === 'drop' && (
        <>
          <path
            d="M12 2.2s7.2 7.8 7.2 12.8a7.2 7.2 0 1 1-14.4 0C4.8 10 12 2.2 12 2.2Z"
            fill="currentColor"
            stroke="#04060c"
            strokeWidth="1.2"
          />
          <path
            d="M9.5 13.8a2.5 2.5 0 0 0 1.4 3.2"
            stroke="#e0f7ff"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </>
      )}
      {icon === 'cloud' && (
        <>
          <path
            d="M6.8 18.5a4.6 4.6 0 0 1-.5-9.1A6.2 6.2 0 0 1 18.4 8.6a4.4 4.4 0 0 1-1 8.7l-10.6 1.2Z"
            fill="currentColor"
            stroke="#04060c"
            strokeWidth="1.2"
          />
          <path
            d="M8.5 10.5a3.5 3.5 0 0 1 6.2-1"
            stroke="#e0f7ff"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.8"
          />
        </>
      )}
      {icon === 'cells' && (
        <>
          <circle cx="8" cy="9.2" r="4.6" fill="currentColor" stroke="#04060c" strokeWidth="1.1" />
          <circle
            cx="16.5"
            cy="15.2"
            r="5"
            fill="currentColor"
            opacity="0.82"
            stroke="#04060c"
            strokeWidth="1.1"
          />
          <circle cx="17" cy="6.6" r="2.7" fill="currentColor" opacity="0.6" />
          <circle cx="7.6" cy="8.8" r="1.5" fill="#ecfdf5" opacity="0.9" />
          <circle cx="16.2" cy="14.8" r="1.7" fill="#ecfdf5" opacity="0.9" />
        </>
      )}
      {icon === 'dome' && (
        <>
          <path
            d="M3 19.5a9 9 0 0 1 18 0Z"
            fill="currentColor"
            stroke="#04060c"
            strokeWidth="1.2"
          />
          <path
            d="M12 10.5v9M6.8 14.2 9 19.5M17.2 14.2 15 19.5"
            stroke="#ecfdf5"
            strokeWidth="1.3"
            opacity="0.7"
          />
          <rect x="2" y="19" width="20" height="2.4" rx="1" fill="currentColor" />
        </>
      )}
      {icon === 'tree' && (
        <>
          <path
            d="M12 2.2 17.5 9h-3.1l4.2 6.2H5.4L9.6 9H6.5Z"
            fill="currentColor"
            stroke="#04060c"
            strokeWidth="1.2"
          />
          <path d="M12 4.6 14.4 8h-4.8Z" fill="#dcfce7" opacity="0.45" />
          <rect x="10.7" y="15.2" width="2.6" height="6.5" rx="0.8" fill="currentColor" />
        </>
      )}
      {icon === 'comet' && (
        <>
          <path
            d="M13 11 3.2 20.8M15.8 12.6 8 20.4M11.6 8.2 3.8 14"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            opacity="0.82"
          />
          <circle cx="16.2" cy="7.8" r="4.6" fill="currentColor" stroke="#04060c" strokeWidth="1.2" />
          <circle cx="15" cy="6.6" r="1.5" fill="#fffbeb" />
        </>
      )}
      {icon === 'wave' && (
        <>
          <path
            d="M2 9.2c3-2.8 6-2.8 10 0s7 2.8 10 0v3.8c-3 2.8-6 2.8-10 0s-7-2.8-10 0Z"
            fill="currentColor"
            stroke="#04060c"
            strokeWidth="1.1"
          />
          <path
            d="M2 16c3-2.6 6-2.6 10 0s7 2.6 10 0v3.4c-3 2.6-6 2.6-10 0s-7-2.6-10 0Z"
            fill="currentColor"
            opacity="0.65"
          />
        </>
      )}
      {icon === 'shield' && (
        <>
          <path
            d="M12 2.2 20 5.3v5.9c0 5-3.4 9.1-8 10.9-4.6-1.8-8-5.9-8-10.9V5.3Z"
            fill="currentColor"
            stroke="#04060c"
            strokeWidth="1.2"
          />
          <path
            d="M12 5.4 17.2 7.5v3.7c0 3.3-2.2 6.2-5.2 7.5-3-1.3-5.2-4.2-5.2-7.5V7.5Z"
            fill="#e0e7ff"
            opacity="0.38"
          />
        </>
      )}
      {icon === 'city' && (
        <>
          <path
            d="M3.5 21.5V9h5.2v12.5ZM9.8 21.5V3.5h6v18ZM17 21.5v-9h3.5v9Z"
            fill="currentColor"
            stroke="#04060c"
            strokeWidth="1.1"
          />
          <rect x="11.6" y="6.6" width="2.2" height="2" fill="#fff7d6" opacity="0.9" />
          <rect x="11.6" y="10.8" width="2.2" height="2" fill="#fff7d6" opacity="0.9" />
          <rect x="5.4" y="12" width="1.8" height="1.8" fill="#fff7d6" opacity="0.85" />
          <rect x="5.4" y="15.8" width="1.8" height="1.8" fill="#fff7d6" opacity="0.85" />
        </>
      )}
    </svg>
  );
}
