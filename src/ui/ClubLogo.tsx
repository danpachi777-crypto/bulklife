/** Original condensed block lettering. The counters and scratches are transparent. */
export function ClubLogo() {
  return (
    <svg
      className="club-wordmark"
      viewBox="0 0 360 85"
      role="img"
      aria-label="BULK LIFE"
    >
      <defs>
        <mask id="club-ink">
          <rect width="360" height="85" fill="white" />
          <g stroke="black" opacity=".65" strokeWidth=".85">
            <path d="m8 65 20-6m-16 9 16-5m21-46 11-4m-4 37 18-6m31 8 13-3m16-40 7-2m25 50 15-4m13-28 12-3m24-16 14-4m-1 40 18-7m24-21 11-4m24 16 16-5m-5 28 13-3" />
          </g>
        </mask>
      </defs>
      <g
        transform="translate(18 5) skewX(-12)"
        mask="url(#club-ink)"
        fill="white"
        fillRule="evenodd"
      >
        <path d="M0 0h32q14 0 14 12v9q0 8-9 10 9 2 9 12v9q0 14-14 14H0zm16 12v14h9q5 0 5-5v-5q0-4-5-4zm0 26v15h9q5 0 5-5v-5q0-5-5-5z" />
        <path d="M50 0h16v49q0 5 5 5h4q5 0 5-5V0h16v50q0 16-17 16H67q-17 0-17-16zM102 0h17v52h22v14h-39zM146 0h17v24l16-24h19l-21 30 11 36h-18l-7-25v25h-17z" />
        <g fill="#c6ff00">
          <path d="M209 0h17v52h22v14h-39zM253 0h17v66h-17zM276 0h38v14h-21v13h19v14h-19v25h-17zM319 0h39v14h-22v11h19v14h-19v13h22v14h-39z" />
        </g>
      </g>
      <path fill="#c6ff00" d="m211 74 147-2-65 13 29-9z" />
    </svg>
  );
}
