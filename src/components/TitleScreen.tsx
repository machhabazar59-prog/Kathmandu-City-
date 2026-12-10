import React from 'react';

interface TitleScreenProps {
  callsign: string;
  roomId: string;
  onCallsignChange: (v: string) => void;
  onRoomIdChange: (v: string) => void;
  onStart: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  callsign,
  roomId,
  onCallsignChange,
  onRoomIdChange,
  onStart,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-8 lg:p-12 pointer-events-none">
      {/* Measured contrast scrim so title stays crisp over live 3D Kathmandu */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'linear-gradient(105deg, rgba(14,11,8,0.84) 0%, rgba(14,11,8,0.46) 48%, rgba(14,11,8,0.14) 100%)',
        }}
      />

      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 sm:gap-8 my-auto pointer-events-auto">
        {/* Bespoke Kathmandu Valley Crest & Title Lockup SVG */}
        <div className="max-w-lg">
          <svg
            viewBox="0 0 600 138"
            className="w-full max-w-[460px] lg:max-w-[540px] h-auto"
            role="img"
            aria-label="Kathmandu City: Valley Syndicate"
          >
            {/* Himalayan & Pagoda Crest */}
            <g transform="translate(0, 10)">
              <polygon
                points="12,52 38,14 58,34 80,10 106,52"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <polygon points="34,52 59,20 84,52" fill="#dc2626" opacity="0.9" />
              <line x1="10" y1="54" x2="108" y2="54" stroke="#f5efe6" strokeWidth="2" />
              <circle cx="59" cy="14" r="3" fill="#fbbf24" />
            </g>

            {/* Condensed Display Lockup */}
            <text
              x="124"
              y="44"
              fill="#f5efe6"
              fontFamily="Antonio, sans-serif"
              fontWeight="700"
              fontSize="44"
              letterSpacing="2"
            >
              KATHMANDU CITY
            </text>
            <text
              x="126"
              y="68"
              fill="#f59e0b"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="700"
              fontSize="13.5"
              letterSpacing="2.5"
            >
              VALLEY SYNDICATE · CO-OP OPEN WORLD
            </text>
            <line x1="126" y1="80" x2="545" y2="80" stroke="rgba(245,158,11,0.4)" strokeWidth="1.5" />
            <text
              x="126"
              y="102"
              fill="#d6cdc0"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="500"
              fontSize="13.5"
            >
              Auto Rickshaws · Bikes · Sajha Buses · Tribhuvan Airport · Planes &amp; Choppers
            </text>
          </svg>
        </div>

        {/* Clean Co-op Squad Setup + Primary Start CTA */}
        <div className="w-full max-w-[330px] sm:max-w-sm space-y-2.5 bg-[#120f0c]/90 border border-amber-500/25 rounded-lg p-4 sm:p-5 shadow-2xl shrink-0">
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="block text-[11px] font-semibold text-amber-200/80 mb-1">
                Runner Callsign
              </span>
              <input
                type="text"
                maxLength={18}
                value={callsign}
                onChange={(e) => onCallsignChange(e.target.value)}
                placeholder="Kathmandu Runner"
                className="w-full px-2.5 py-1.5 text-sm bg-[#1d1813] border border-amber-500/30 rounded text-[#f5efe6] focus:outline-none focus:border-amber-400"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-semibold text-amber-200/80 mb-1">
                Co-op Valley Room
              </span>
              <input
                type="text"
                maxLength={16}
                value={roomId}
                onChange={(e) => onRoomIdChange(e.target.value.toUpperCase())}
                placeholder="VALLEY-01"
                className="w-full px-2.5 py-1.5 text-sm font-mono-num bg-[#1d1813] border border-amber-500/30 rounded text-[#f5efe6] focus:outline-none focus:border-amber-400"
              />
            </label>
          </div>

          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="w-full py-2.5 sm:py-3 px-5 bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-[#120f0c] font-display text-lg sm:text-xl tracking-wider rounded transition-colors cursor-pointer"
          >
            ENTER KATHMANDU VALLEY
          </button>
        </div>
      </div>

      {/* Single flat borderless control-hint line */}
      <div className="relative z-10 text-[11px] sm:text-xs text-[#e7dfd3]/85 hud-text-shadow truncate">
        WASD Move · Drag/Q·E Look · 1-3 Fist/9mm/Khukuri · F Board Vehicle/Plane/Chopper · Space/X Climb/Descend · T Decision · Esc Pause
      </div>
    </div>
  );
};
