/** Multi-channel oscilloscope face — qualitative double-pulse traces, no numeric values. */
export function ScopeScreen() {
  return (
    <div className="scope" aria-label="示波器示意：双脉冲多通道波形">
      <div className="scope-bezel">
        <div className="scope-chrome">
          <span className="scope-brand">Nataliya Scope</span>
          <span className="scope-mode">SINGLE · EDGE</span>
        </div>

        <div className="scope-glass">
          <svg
            className="scope-svg"
            viewBox="0 0 720 420"
            role="img"
            aria-hidden="true"
          >
            <defs>
              <pattern
                id="graticule"
                width="36"
                height="36"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M36 0H0V36"
                  fill="none"
                  stroke="rgba(94,184,217,0.12)"
                  strokeWidth="1"
                />
              </pattern>
              <linearGradient id="glassShine" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="rgba(255,255,255,0.06)" />
                <stop offset="50%" stopColor="rgba(255,255,255,0)" />
                <stop offset="100%" stopColor="rgba(46,155,180,0.08)" />
              </linearGradient>
              <filter id="beamSoft" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="0.6" />
              </filter>
            </defs>

            <rect width="720" height="420" fill="#071521" />
            <rect width="720" height="420" fill="url(#graticule)" />
            {/* Major graticule cross */}
            <path
              d="M0 210 H720 M360 0 V420"
              stroke="rgba(94,184,217,0.22)"
              strokeWidth="1"
            />
            {[72, 144, 216, 288, 360, 432, 504, 576, 648].map((x) => (
              <line
                key={`vx-${x}`}
                x1={x}
                y1="0"
                x2={x}
                y2="420"
                stroke="rgba(94,184,217,0.08)"
              />
            ))}
            {[42, 84, 126, 168, 252, 294, 336, 378].map((y) => (
              <line
                key={`hy-${y}`}
                x1="0"
                y1={y}
                x2="720"
                y2={y}
                stroke="rgba(94,184,217,0.08)"
              />
            ))}

            {/* CH1 Vgs */}
            <path
              className="scope-beam scope-beam--ch1"
              filter="url(#beamSoft)"
              d="M24 126 H96 V54 H168 V126 H280 V54 H420 V126 H696"
              fill="none"
              strokeWidth="2"
              strokeLinejoin="miter"
              strokeLinecap="square"
            />
            {/* CH2 Vds */}
            <path
              className="scope-beam scope-beam--ch2"
              filter="url(#beamSoft)"
              d="M24 168 H96
                 L102 252 L108 244 L114 252 H162
                 L168 168
                 C178 158 188 178 198 168
                 H280
                 L286 252 L292 242 L298 252 H414
                 L420 168
                 C432 156 444 180 456 168
                 H696"
              fill="none"
              strokeWidth="1.85"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {/* CH3 IL: ramp on pulse1, freewheel plateau (slow decay) between pulses,
                continue ramp on pulse2, freewheel again after turn-off — never drops to zero */}
            <path
              className="scope-beam scope-beam--ch3"
              filter="url(#beamSoft)"
              d="M24 350 H96 L168 300 H280 L288 304 H280 L420 240 H520 L696 252"
              fill="none"
              strokeWidth="1.9"
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {/* Cursors */}
            <g className="scope-cursors">
              <line x1="96" y1="18" x2="96" y2="402" className="scope-cursor" />
              <line
                x1="420"
                y1="18"
                x2="420"
                y2="402"
                className="scope-cursor scope-cursor--b"
              />
              <text x="100" y="30" className="scope-cursor-label">
                a
              </text>
              <text x="424" y="30" className="scope-cursor-label">
                b
              </text>
            </g>

            <rect width="720" height="420" fill="url(#glassShine)" />
          </svg>

          <div className="scope-readout" aria-hidden="true">
            <span className="scope-ch scope-ch--1">CH1 栅极驱动</span>
            <span className="scope-ch scope-ch--2">CH2 漏源电压</span>
            <span className="scope-ch scope-ch--3">CH3 电感电流</span>
            <span className="scope-ch scope-ch--meta">光标 a–b</span>
          </div>
        </div>

        <div className="scope-knobs" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
      </div>
    </div>
  )
}
