interface KennyLogoProps {
  className?: string;
  animate?: boolean;
  'aria-hidden'?: boolean;
}

export function KennyLogo({
  className = 'w-9 h-9',
  animate = true,
  'aria-hidden': ariaHidden = true,
}: KennyLogoProps) {
  const eyeClass = animate ? 'kenny-logo-eye' : undefined;

  return (
    <svg
      viewBox="0 0 40 39"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden={ariaHidden}
    >
      {/* Head */}
      <path
        d="M30.6 10.2826H9C4.02944 10.2826 0 14.4872 0 19.6739V29.0652C0 34.2519 4.02944 38.4565 9 38.4565H30.6C35.5706 38.4565 39.6 34.2519 39.6 29.0652V19.6739C39.6 14.4872 35.5706 10.2826 30.6 10.2826Z"
        fill="#0B2401"
        fillOpacity="0.86"
      />
      {/* Antenna stem */}
      <path
        d="M20.55 10.3452L20.55 1"
        strokeWidth="1.87758"
        strokeLinecap="round"
        stroke="#0B2401"
      />
      {/* Left eye (blinking group) */}
      <g className={eyeClass}>
        <path
          d="M11.7335 26.5435C14.2648 26.5435 16.3168 24.3049 16.3168 21.5435C16.3168 18.782 14.2648 16.5435 11.7335 16.5435C9.20217 16.5435 7.15015 18.782 7.15015 21.5435C7.15015 24.3049 9.20217 26.5435 11.7335 26.5435Z"
          fill="white"
          fillOpacity="0.86"
        />
        <path
          d="M13.3357 24.3077C14.5508 24.3077 15.5357 23.2332 15.5357 21.9077C15.5357 20.5822 14.5508 19.5077 13.3357 19.5077C12.1207 19.5077 11.1357 20.5822 11.1357 21.9077C11.1357 23.2332 12.1207 24.3077 13.3357 24.3077Z"
          fill="#0B2401"
        />
      </g>
      {/* Right eye (blinking group) */}
      <g className={eyeClass}>
        <path
          d="M27.6834 26.5435C30.2147 26.5435 32.2668 24.3049 32.2668 21.5435C32.2668 18.782 30.2147 16.5435 27.6834 16.5435C25.1521 16.5435 23.1001 18.782 23.1001 21.5435C23.1001 24.3049 25.1521 26.5435 27.6834 26.5435Z"
          fill="white"
          fillOpacity="0.86"
        />
        <path
          d="M25.5989 24.3077C26.814 24.3077 27.7989 23.2332 27.7989 21.9077C27.7989 20.5822 26.814 19.5077 25.5989 19.5077C24.3839 19.5077 23.3989 20.5822 23.3989 21.9077C23.3989 23.2332 24.3839 24.3077 25.5989 24.3077Z"
          fill="#0B2401"
        />
      </g>
      {/* Smile */}
      <path
        d="M14.3 30.1086C18.3685 33.6593 22.437 33.6593 26.5055 30.1086"
        strokeWidth="1.35186"
        strokeLinecap="round"
        stroke="white"
        strokeOpacity="0.86"
      />
      {/* Antenna tip */}
      <path
        d="M20.05 8C21.983 8 23.55 6.20914 23.55 4C23.55 1.79086 21.983 0 20.05 0C18.1171 0 16.55 1.79086 16.55 4C16.55 6.20914 18.1171 8 20.05 8Z"
        fill="#0B2401"
      />
    </svg>
  );
}
