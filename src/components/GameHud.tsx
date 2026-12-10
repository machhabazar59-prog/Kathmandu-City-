import React, { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Pause,
  Map,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  RotateCw,
  Crosshair,
} from 'lucide-react';
import type { HudSnapshot, WeaponKind } from '../game/types';
import { AIRPORT_BOUNDS, ROAD_SEGMENTS, WORLD_HALF_EXTENT } from '../game/worldData';

export type VirtualAction =
  | 'forward'
  | 'backward'
  | 'left'
  | 'right'
  | 'boost'
  | 'brake'
  | 'ascend'
  | 'descend'
  | 'orbitLeft'
  | 'orbitRight';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  getMinimapState: () => {
    px: number;
    pz: number;
    pyaw: number;
    targetX: number | null;
    targetZ: number | null;
    police: Array<{ x: number; z: number }>;
    coop: Array<{ x: number; z: number; color: string }>;
  };
  onToggleMute: () => void;
  onOpenMissions: () => void;
  onOpenDecision: () => void;
  onPause: () => void;
  onVirtualControl: (action: VirtualAction, pressed: boolean) => void;
  onBoardExit: () => void;
  onHorn: () => void;
  onSelectWeapon: (weapon: WeaponKind) => void;
  onAttack: () => void;
  onReload: () => void;
  onResetCamera: () => void;
}

const WEAPON_SLOTS: Array<{ id: WeaponKind; keyHint: string; label: string }> = [
  { id: 'unarmed', keyHint: '1', label: 'Fist' },
  { id: 'gun', keyHint: '2', label: '9mm' },
  { id: 'knife', keyHint: '3', label: 'Khukuri' },
];

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  getMinimapState,
  onToggleMute,
  onOpenMissions,
  onOpenDecision,
  onPause,
  onVirtualControl,
  onBoardExit,
  onHorn,
  onSelectWeapon,
  onAttack,
  onReload,
  onResetCamera,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const [dismissPortraitTip, setDismissPortraitTip] = useState(false);

  useEffect(() => {
    let raf = 0;
    const drawMap = () => {
      const canvas = minimapRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const st = getMinimapState();

          ctx.fillStyle = '#14110e';
          ctx.fillRect(0, 0, w, h);

          const toMap = (wx: number, wz: number) => ({
            mx: ((wx + WORLD_HALF_EXTENT) / (WORLD_HALF_EXTENT * 2)) * w,
            my: ((wz + WORLD_HALF_EXTENT) / (WORLD_HALF_EXTENT * 2)) * h,
          });

          // Draw Tribhuvan International Airport apron, runway & H helipads
          const apTopLeft = toMap(AIRPORT_BOUNDS.minX, AIRPORT_BOUNDS.minZ);
          const apBotRight = toMap(AIRPORT_BOUNDS.maxX, AIRPORT_BOUNDS.maxZ);
          ctx.fillStyle = '#292520';
          ctx.fillRect(
            apTopLeft.mx,
            apTopLeft.my,
            apBotRight.mx - apTopLeft.mx,
            apBotRight.my - apTopLeft.my,
          );
          const rw1 = toMap(AIRPORT_BOUNDS.runwayX, AIRPORT_BOUNDS.runwayZMin);
          const rw2 = toMap(AIRPORT_BOUNDS.runwayX, AIRPORT_BOUNDS.runwayZMax);
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(rw1.mx, rw1.my);
          ctx.lineTo(rw2.mx, rw2.my);
          ctx.stroke();

          // Draw real Kathmandu avenues
          ctx.strokeStyle = '#3f3830';
          ctx.lineWidth = 5;
          for (const r of ROAD_SEGMENTS) {
            const p1 = toMap(r.x1, r.z1);
            const p2 = toMap(r.x2, r.z2);
            ctx.beginPath();
            ctx.moveTo(p1.mx, p1.my);
            ctx.lineTo(p2.mx, p2.my);
            ctx.stroke();
          }

          // City & Airport Helipad 'H' markers
          ctx.fillStyle = '#38bdf8';
          ctx.font = 'bold 8px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          for (const [hx, hz] of [
            [AIRPORT_BOUNDS.cityHelipadX, AIRPORT_BOUNDS.cityHelipadZ],
            [AIRPORT_BOUNDS.airportHelipadX, AIRPORT_BOUNDS.airportHelipadZ],
          ]) {
            const hp = toMap(hx, hz);
            ctx.fillText('H', hp.mx, hp.my);
          }

          // Active mission drop beacon
          if (st.targetX !== null && st.targetZ !== null) {
            const tp = toMap(st.targetX, st.targetZ);
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.arc(tp.mx, tp.my, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fef3c7';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }

          // Police units
          ctx.fillStyle = '#ef4444';
          for (const pol of st.police) {
            const pp = toMap(pol.x, pol.z);
            ctx.fillRect(pp.mx - 2.5, pp.my - 2.5, 5, 5);
          }

          // Co-op crew mates
          for (const mate of st.coop) {
            const cp = toMap(mate.x, mate.z);
            ctx.fillStyle = mate.color;
            ctx.beginPath();
            ctx.arc(cp.mx, cp.my, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }

          // Self arrow
          const sp = toMap(st.px, st.pz);
          ctx.save();
          ctx.translate(sp.mx, sp.my);
          ctx.rotate(-st.pyaw);
          ctx.fillStyle = '#fef3c7';
          ctx.beginPath();
          ctx.moveTo(0, -6);
          ctx.lineTo(4.5, 5);
          ctx.lineTo(-4.5, 5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }
      raf = requestAnimationFrame(drawMap);
    };
    raf = requestAnimationFrame(drawMap);
    return () => cancelAnimationFrame(raf);
  }, [getMinimapState]);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const vehHpPct = Math.max(0, Math.min(100, (hud.vehicleHp / Math.max(1, hud.vehicleMaxHp)) * 100));
  const onFoot = hud.vehicleKind === 'on_foot';
  const isAircraft = hud.vehicleKind === 'plane' || hud.vehicleKind === 'helicopter';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Low-HP subtle peripheral vignette */}
      {hud.hp <= 30 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px rgba(220, 38, 38, 0.55)',
          }}
        />
      )}

      {/* Portrait Device Tip (non-blocking, auto-hidden in landscape) */}
      {!dismissPortraitTip && (
        <div className="hidden portrait:flex landscape:hidden fixed top-2 left-1/2 -translate-x-1/2 z-30 pointer-events-auto items-center gap-2 bg-[#120f0c]/95 border border-amber-500/45 rounded px-3 py-1.5 text-[11px] text-amber-200 shadow-lg whitespace-nowrap">
          <span>Rotate to Landscape for full GTA view</span>
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setDismissPortraitTip(true)}
            className="text-amber-400 font-bold px-1 cursor-pointer"
            aria-label="Dismiss orientation tip"
          >
            ✕
          </button>
        </div>
      )}

      {/* Center GTA Reticle when aiming 9mm Pistol on foot */}
      {onFoot && hud.activeWeapon === 'gun' && (
        <div
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-85"
          aria-hidden="true"
        >
          <Crosshair className="w-5 h-5 text-amber-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
        </div>
      )}

      {/* TOP-LEFT: Player Vitality, Wanted Stars, Cash & Active Mission */}
      <div className="absolute top-2.5 left-2.5 sm:top-4 sm:left-4 flex flex-col gap-1.5 sm:gap-2 max-w-[215px] sm:max-w-[295px]">
        <div className="bg-[#120f0c]/88 border border-amber-500/25 rounded-lg px-2.5 py-1.5 sm:px-3.5 sm:py-2.5 shadow-lg">
          <div className="flex items-baseline justify-between gap-2 sm:gap-4">
            <span className="text-[10px] sm:text-[11px] font-semibold tracking-wider text-amber-300/90 whitespace-nowrap truncate">
              {hud.districtLabel}
            </span>
            <div className="flex items-center gap-0.5 shrink-0" aria-label={`Wanted level ${hud.wantedLevel} of 5`}>
              {[1, 2, 3, 4, 5].map((star) => (
                <svg
                  key={star}
                  viewBox="0 0 24 24"
                  className="w-3 h-3 sm:w-4 sm:h-4"
                  fill={star <= hud.wantedLevel ? '#ef4444' : 'rgba(255,255,255,0.16)'}
                >
                  <path d="M12 2l2.9 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14l-5-4.87 7.1-1.01z" />
                </svg>
              ))}
            </div>
          </div>

          <div className="mt-1 flex items-baseline justify-between gap-2 sm:gap-4">
            <div className="font-mono-num text-sm sm:text-xl font-bold text-amber-400 leading-none whitespace-nowrap">
              रू {hud.cash.toLocaleString()}
            </div>
            <div className="font-mono-num text-[10px] sm:text-xs text-[#d6cdc0] whitespace-nowrap">
              Respect {hud.respect}
            </div>
          </div>

          {/* Health Bar */}
          <div className="mt-1.5">
            <div className="flex justify-between text-[9px] sm:text-[11px] text-[#d6cdc0] mb-0.5">
              <span>HP</span>
              <span className="font-mono-num">{hud.hp}/{hud.maxHp}</span>
            </div>
            <div className="h-1.5 sm:h-2 bg-[#26201a] rounded-sm overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-transform duration-150 origin-left"
                style={{ transform: `scaleX(${hpPct / 100})` }}
              />
            </div>
          </div>
        </div>

        {/* Compact Active Mission Tracker */}
        {hud.activeMissionDef && hud.activeMission && (
          <div className="bg-[#120f0c]/88 border border-amber-500/25 rounded-lg px-2.5 py-1.5 sm:px-3.5 sm:py-2 shadow-lg pointer-events-auto">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] sm:text-xs font-bold text-amber-400 truncate">
                {hud.activeMissionDef.title}
              </span>
              <span className="font-mono-num text-[10px] sm:text-xs text-[#f5efe6] shrink-0">
                {Math.round(hud.activeMission.timeRemaining)}s
              </span>
            </div>
            <p className="hidden lg:line-clamp-2 mt-1 text-[11px] leading-snug text-[#d6cdc0]">
              {hud.activeMissionDef.briefing}
            </p>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenDecision();
                }}
                className="px-2 py-1 sm:px-3 sm:py-1 text-[10px] sm:text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-[#120f0c] rounded cursor-pointer whitespace-nowrap shrink-0"
              >
                Decision [T]
              </button>
              <span className="hidden sm:inline text-[10px] text-amber-200/80 font-mono-num whitespace-nowrap truncate">
                Co-op {hud.coop.players.length + 1} · {hud.coop.roomId}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* TOP-RIGHT: GTA Weapon Slot HUD + Utility Buttons + Kathmandu Minimap */}
      <div className="absolute top-2.5 right-2.5 sm:top-4 sm:right-4 flex items-start gap-2">
        {/* GTA Weapon Box */}
        <div className="bg-[#120f0c]/90 border border-amber-500/30 rounded-lg p-1.5 sm:p-2 shadow-lg pointer-events-auto flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <span className="text-[9px] sm:text-[10px] font-bold tracking-wider text-amber-400 uppercase">
              ARSENAL
            </span>
            {hud.activeWeapon === 'gun' && (
              <span className="font-mono-num text-[10px] sm:text-[11px] font-bold text-[#f5efe6]">
                {hud.reloading ? 'RELOAD' : `${hud.ammoClip}/${hud.ammoReserve}`}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {WEAPON_SLOTS.map((slot) => {
              const active = hud.activeWeapon === slot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectWeapon(slot.id);
                  }}
                  className={`px-1.5 py-1 sm:px-2 sm:py-1 rounded text-[10px] sm:text-[11px] font-semibold border cursor-pointer whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-amber-500 text-[#120f0c] border-amber-300'
                      : 'bg-[#1d1712] text-[#d6cdc0] border-amber-500/20 hover:bg-[#2a221b]'
                  }`}
                >
                  [{slot.keyHint}] {slot.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Utility Icons + Radar */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center bg-[#120f0c]/90 hover:bg-[#231d17] border border-amber-500/25 rounded text-[#f5efe6] cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Missions and Co-op"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenMissions();
              }}
              className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center bg-[#120f0c]/90 hover:bg-[#231d17] border border-amber-500/25 rounded text-amber-400 cursor-pointer"
            >
              <Map className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause Game"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center bg-[#120f0c]/90 hover:bg-[#231d17] border border-amber-500/25 rounded text-[#f5efe6] cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          <div className="p-1 bg-[#120f0c]/90 border border-amber-500/30 rounded-lg shadow-lg">
            <canvas
              ref={minimapRef}
              width={124}
              height={124}
              className="block rounded w-[84px] h-[84px] sm:w-[116px] sm:h-[116px]"
              aria-label="Kathmandu Valley Radar"
            />
          </div>
        </div>
      </div>

      {/* BOTTOM-LEFT: Directional Pad + Vehicle & Mobility Actions */}
      <div className="absolute bottom-2.5 left-2.5 sm:bottom-4 sm:left-4 pointer-events-auto select-none flex items-end gap-1.5 sm:gap-2">
        <div className="bg-[#120f0c]/88 border border-amber-500/25 rounded-lg p-1 sm:p-1.5 shadow-lg">
          <div className="grid grid-cols-3 gap-1">
            <div />
            <button
              type="button"
              tabIndex={-1}
              aria-label="Move Forward (W or Up Arrow)"
              onPointerDown={(e) => {
                e.preventDefault();
                onVirtualControl('forward', true);
              }}
              onPointerUp={() => onVirtualControl('forward', false)}
              onPointerLeave={() => onVirtualControl('forward', false)}
              onPointerCancel={() => onVirtualControl('forward', false)}
              className="w-8 h-8 sm:w-9 sm:h-9 flex flex-col items-center justify-center rounded bg-[#211b15] hover:bg-amber-500/25 active:bg-amber-500/40 border border-amber-500/30 text-[#f5efe6] cursor-pointer touch-none"
            >
              <ArrowUp className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-[8px] font-bold leading-none text-amber-200/90">W</span>
            </button>
            <div />

            <button
              type="button"
              tabIndex={-1}
              aria-label="Move Left (A or Left Arrow)"
              onPointerDown={(e) => {
                e.preventDefault();
                onVirtualControl('left', true);
              }}
              onPointerUp={() => onVirtualControl('left', false)}
              onPointerLeave={() => onVirtualControl('left', false)}
              onPointerCancel={() => onVirtualControl('left', false)}
              className="w-8 h-8 sm:w-9 sm:h-9 flex flex-col items-center justify-center rounded bg-[#211b15] hover:bg-amber-500/25 active:bg-amber-500/40 border border-amber-500/30 text-[#f5efe6] cursor-pointer touch-none"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-[8px] font-bold leading-none text-amber-200/90">A</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Move Back or Reverse (S or Down Arrow)"
              onPointerDown={(e) => {
                e.preventDefault();
                onVirtualControl('backward', true);
              }}
              onPointerUp={() => onVirtualControl('backward', false)}
              onPointerLeave={() => onVirtualControl('backward', false)}
              onPointerCancel={() => onVirtualControl('backward', false)}
              className="w-8 h-8 sm:w-9 sm:h-9 flex flex-col items-center justify-center rounded bg-[#211b15] hover:bg-amber-500/25 active:bg-amber-500/40 border border-amber-500/30 text-[#f5efe6] cursor-pointer touch-none"
            >
              <ArrowDown className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-[8px] font-bold leading-none text-amber-200/90">S</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Move Right (D or Right Arrow)"
              onPointerDown={(e) => {
                e.preventDefault();
                onVirtualControl('right', true);
              }}
              onPointerUp={() => onVirtualControl('right', false)}
              onPointerLeave={() => onVirtualControl('right', false)}
              onPointerCancel={() => onVirtualControl('right', false)}
              className="w-8 h-8 sm:w-9 sm:h-9 flex flex-col items-center justify-center rounded bg-[#211b15] hover:bg-amber-500/25 active:bg-amber-500/40 border border-amber-500/30 text-[#f5efe6] cursor-pointer touch-none"
            >
              <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-[8px] font-bold leading-none text-amber-200/90">D</span>
            </button>
          </div>
          <div className="hidden sm:block mt-1 text-center text-[9px] tracking-wide text-[#a89f91]">
            WASD / ARROWS
          </div>
        </div>

        <div className="flex flex-col gap-1">
          {isAircraft && (
            <div className="flex gap-1">
              <button
                type="button"
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.preventDefault();
                  onVirtualControl('ascend', true);
                }}
                onPointerUp={() => onVirtualControl('ascend', false)}
                onPointerLeave={() => onVirtualControl('ascend', false)}
                onPointerCancel={() => onVirtualControl('ascend', false)}
                className="px-2 py-1.5 rounded bg-sky-600/90 hover:bg-sky-500 active:bg-sky-400 border border-sky-300/40 text-[10px] sm:text-[11px] font-bold text-white cursor-pointer touch-none whitespace-nowrap"
              >
                Climb [Space]
              </button>
              <button
                type="button"
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.preventDefault();
                  onVirtualControl('descend', true);
                }}
                onPointerUp={() => onVirtualControl('descend', false)}
                onPointerLeave={() => onVirtualControl('descend', false)}
                onPointerCancel={() => onVirtualControl('descend', false)}
                className="px-2 py-1.5 rounded bg-[#120f0c]/90 hover:bg-[#231d17] active:bg-amber-500/30 border border-amber-500/30 text-[10px] sm:text-[11px] font-semibold text-amber-200 cursor-pointer touch-none whitespace-nowrap"
              >
                Descend [X]
              </button>
            </div>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onBoardExit();
            }}
            className="px-2 py-1.5 rounded bg-[#120f0c]/90 hover:bg-[#231d17] border border-amber-500/35 text-[10px] sm:text-[11px] font-semibold text-amber-300 cursor-pointer whitespace-nowrap"
          >
            {onFoot ? 'Board [F]' : 'Exit [F]'}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              onVirtualControl('boost', true);
            }}
            onPointerUp={() => onVirtualControl('boost', false)}
            onPointerLeave={() => onVirtualControl('boost', false)}
            onPointerCancel={() => onVirtualControl('boost', false)}
            className="px-2 py-1.5 rounded bg-[#120f0c]/90 hover:bg-[#231d17] active:bg-amber-500/30 border border-amber-500/25 text-[10px] sm:text-[11px] font-semibold text-[#f5efe6] cursor-pointer touch-none whitespace-nowrap"
          >
            {onFoot ? 'Sprint [Shift]' : 'Nitro [Shift]'}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onHorn();
            }}
            className="hidden sm:block px-2 py-1 rounded bg-[#120f0c]/90 hover:bg-[#231d17] border border-amber-500/20 text-[10px] font-medium text-[#d6cdc0] cursor-pointer whitespace-nowrap"
          >
            Horn [H]
          </button>
        </div>
      </div>

      {/* BOTTOM-CENTER: Contextual Vehicle / Mission Prompt */}
      {hud.nearbyPrompt && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-[#120f0c]/90 border border-amber-500/35 px-3 sm:px-4 py-1 sm:py-1.5 rounded text-[10px] sm:text-xs font-semibold text-amber-200 shadow-lg whitespace-nowrap max-w-[260px] sm:max-w-none truncate">
          {hud.nearbyPrompt}
        </div>
      )}

      {/* BOTTOM-RIGHT: Camera Orbit/Reset + GTA Combat + Speedometer */}
      <div className="absolute bottom-2.5 right-2.5 sm:bottom-4 sm:right-4 flex items-end gap-2">
        {/* Camera Orbit/Reset + Combat Buttons */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5">
          {onFoot && (
            <div className="flex items-center gap-1">
              {hud.activeWeapon === 'gun' && hud.ammoClip < 12 && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onReload();
                  }}
                  className="px-2 py-1.5 rounded bg-[#120f0c]/90 hover:bg-[#231d17] border border-amber-500/35 text-[10px] sm:text-[11px] font-semibold text-amber-200 cursor-pointer whitespace-nowrap"
                >
                  Reload [R]
                </button>
              )}
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onAttack();
                }}
                className="px-3 py-1.5 rounded bg-red-600 hover:bg-red-500 active:bg-red-700 border border-red-400/50 text-[10px] sm:text-xs font-bold tracking-wider text-white cursor-pointer whitespace-nowrap shadow-lg"
              >
                {hud.activeWeapon === 'gun'
                  ? 'FIRE [Click]'
                  : hud.activeWeapon === 'knife'
                    ? 'SLASH [Click]'
                    : 'PUNCH [Click]'}
              </button>
            </div>
          )}

          {/* Compact 360° Look + Reset Camera Bar (no zoom controls) */}
          <div className="bg-[#120f0c]/90 border border-amber-500/25 rounded-lg px-1.5 py-1 flex items-center gap-1 shadow-lg">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Orbit Camera Left (Q)"
              onPointerDown={(e) => {
                e.preventDefault();
                onVirtualControl('orbitLeft', true);
              }}
              onPointerUp={() => onVirtualControl('orbitLeft', false)}
              onPointerLeave={() => onVirtualControl('orbitLeft', false)}
              onPointerCancel={() => onVirtualControl('orbitLeft', false)}
              className="w-7 h-7 flex items-center justify-center rounded bg-[#211b15] hover:bg-amber-500/25 text-amber-300 cursor-pointer touch-none"
              title="Look Left [Q]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Reset Camera (C)"
              onClick={(e) => {
                e.currentTarget.blur();
                onResetCamera();
              }}
              className="px-2 h-7 flex items-center justify-center rounded bg-[#211b15] hover:bg-amber-500/25 text-[10px] font-semibold text-[#f5efe6] cursor-pointer whitespace-nowrap"
              title="Reset Camera [C]"
            >
              Reset
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Orbit Camera Right (E)"
              onPointerDown={(e) => {
                e.preventDefault();
                onVirtualControl('orbitRight', true);
              }}
              onPointerUp={() => onVirtualControl('orbitRight', false)}
              onPointerLeave={() => onVirtualControl('orbitRight', false)}
              onPointerCancel={() => onVirtualControl('orbitRight', false)}
              className="w-7 h-7 flex items-center justify-center rounded bg-[#211b15] hover:bg-amber-500/25 text-amber-300 cursor-pointer touch-none"
              title="Look Right [E]"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Speedometer & Status Card */}
        <div className="bg-[#120f0c]/88 border border-amber-500/25 rounded-lg px-2.5 py-1.5 sm:px-3.5 sm:py-2 min-w-[126px] sm:min-w-[154px] shadow-lg">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-display text-xl sm:text-3xl font-bold text-[#f5efe6] font-mono-num leading-none">
              {hud.speedKmh}
            </span>
            <div className="flex items-baseline gap-1.5">
              {isAircraft && (
                <span className="font-mono-num text-[10px] sm:text-xs font-bold text-sky-300 whitespace-nowrap">
                  ALT {hud.altitudeM}m
                </span>
              )}
              <span className="text-[9px] sm:text-[11px] font-semibold text-amber-400 tracking-wider">
                KM/H
              </span>
            </div>
          </div>
          <div className="mt-0.5 text-[10px] sm:text-xs font-medium text-[#d6cdc0] truncate">
            {hud.vehicleLabel}
          </div>

          <div className="mt-1 sm:mt-1.5 grid grid-cols-2 gap-1.5 sm:gap-2">
            <div>
              <div className="text-[8px] sm:text-[10px] text-[#a89f91] mb-0.5">
                {onFoot ? 'STAMINA' : 'NITRO'}
              </div>
              <div className="h-1.5 bg-[#26201a] rounded-sm overflow-hidden">
                <div
                  className="h-full bg-amber-400 origin-left"
                  style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.nitro / 100))})` }}
                />
              </div>
            </div>
            <div>
              <div className="text-[8px] sm:text-[10px] text-[#a89f91] mb-0.5">ARMOR</div>
              <div className="h-1.5 bg-[#26201a] rounded-sm overflow-hidden">
                <div
                  className="h-full bg-sky-400 origin-left"
                  style={{ transform: `scaleX(${vehHpPct / 100})` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
