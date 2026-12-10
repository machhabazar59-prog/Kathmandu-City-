import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { MissionDecisionModal } from './components/MissionDecisionModal';
import { PauseOutcomeModal } from './components/PauseOutcomeModal';
import { TitleScreen } from './components/TitleScreen';
import { KathmanduEngine } from './game/KathmanduEngine';
import { soundFx } from './game/audio';
import { MISSIONS } from './game/missions';
import type { DecisionOutcome, HudSnapshot, WeaponKind } from './game/types';

function makeInitialHud(roomId: string): HudSnapshot {
  return {
    phase: 'title',
    outcomeReason: null,
    hp: 100,
    maxHp: 100,
    cash: 2500,
    respect: 15,
    wantedLevel: 0,
    district: 'ratna_park',
    districtLabel: 'Ratna Park Central',
    speedKmh: 0,
    altitudeM: 0,
    nitro: 100,
    vehicleKind: 'on_foot',
    vehicleLabel: 'On Foot',
    vehicleHp: 100,
    vehicleMaxHp: 100,
    activeWeapon: 'gun',
    ammoClip: 12,
    ammoReserve: 72,
    reloading: false,
    nearbyPrompt: null,
    activeMission: null,
    activeMissionDef: MISSIONS[0],
    factionRep: { thamel_dragons: 10, patan_artisans: 10, bagmati_runners: 10 },
    storyLog: [],
    score: 0,
    missionsCompleted: 0,
    elapsedSec: 0,
    coop: {
      roomId,
      connected: false,
      selfId: '',
      players: [],
      activeCoopMissionId: null,
      coopCheckpointsCleared: 0,
      coopTargetCheckpoints: 2,
      lastEventMessage: null,
    },
  };
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<KathmanduEngine | null>(null);

  const [callsign, setCallsign] = useState('Kathmandu Runner');
  const [roomId, setRoomId] = useState('VALLEY-01');
  const [hud, setHud] = useState<HudSnapshot>(() => makeInitialHud('VALLEY-01'));
  const [muted, setMuted] = useState(false);
  const [dispatchTab, setDispatchTab] = useState<'decision' | 'missions' | null>(null);

  const startGameplay = useCallback(() => {
    const active = document.activeElement as HTMLElement | null;
    if (active && typeof active.blur === 'function') {
      active.blur();
    }
    try {
      const orient = screen.orientation as ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
      };
      void orient?.lock?.('landscape')?.catch(() => {});
    } catch {
      // Orientation lock not supported on desktop/iframe browsers
    }
    if (!engineRef.current) return;
    engineRef.current.joinCoopRoom(roomId, callsign);
    engineRef.current.setPhase('playing');
  }, [callsign, roomId]);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const selfId = `runner_${Math.random().toString(36).slice(2, 9)}`;
    const engine = new KathmanduEngine(
      container,
      selfId,
      'VALLEY-01',
      'Kathmandu Runner',
      (snap) => setHud(snap),
      () => setDispatchTab('decision'),
    );
    engineRef.current = engine;

    // Support ?autostart=1 for instant entry into Kathmandu Valley
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const spawn = params.get('spawn');
      if (spawn === 'helipad') {
        engine.debugTeleport(25.5, -10.5, 0);
      } else if (spawn === 'airport') {
        engine.debugTeleport(111, 44.5, 0);
      }
      engine.setPhase('playing');
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Global Keyboard Shortcuts for Title Start, Pause, Mute, & Dispatch
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

      if (hud.phase === 'title') {
        if (!inInput && (e.code === 'Enter' || e.code === 'Space')) {
          e.preventDefault();
          startGameplay();
        }
        return;
      }

      if (inInput) return;

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (dispatchTab) {
          setDispatchTab(null);
          return;
        }
        if (hud.phase === 'playing') {
          engineRef.current?.setPhase('paused');
        } else if (hud.phase === 'paused') {
          engineRef.current?.setPhase('playing');
        }
      } else if (e.code === 'KeyM' && hud.phase === 'playing') {
        setMuted(soundFx.toggleMute());
      } else if (e.code === 'KeyN' && hud.phase === 'playing') {
        setDispatchTab((prev) => (prev === 'missions' ? null : 'missions'));
      } else if (e.code === 'KeyT' && hud.phase === 'playing') {
        setDispatchTab((prev) => (prev === 'decision' ? null : 'decision'));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.phase, dispatchTab, startGameplay]);

  const getMinimapState = useCallback(() => {
    if (!engineRef.current) {
      return { px: 0, pz: 0, pyaw: 0, targetX: null, targetZ: null, police: [], coop: [] };
    }
    return engineRef.current.getMinimapState();
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted(soundFx.toggleMute());
  }, []);

  const handleApplyDecision = useCallback((outcome: DecisionOutcome) => {
    engineRef.current?.applyGeminiDecisionOutcome(outcome);
  }, []);

  const handleVirtualControl = useCallback(
    (
      action:
        | 'forward'
        | 'backward'
        | 'left'
        | 'right'
        | 'boost'
        | 'brake'
        | 'ascend'
        | 'descend'
        | 'orbitLeft'
        | 'orbitRight',
      pressed: boolean,
    ) => {
      engineRef.current?.setVirtualControl(action, pressed);
    },
    [],
  );

  const handleBoardExit = useCallback(() => {
    engineRef.current?.triggerInteract();
  }, []);

  const handleHorn = useCallback(() => {
    engineRef.current?.triggerHorn();
  }, []);

  const handleSelectWeapon = useCallback((weapon: WeaponKind) => {
    engineRef.current?.selectWeapon(weapon);
  }, []);

  const handleAttack = useCallback(() => {
    engineRef.current?.triggerAttack();
  }, []);

  const handleReload = useCallback(() => {
    engineRef.current?.triggerReload();
  }, []);

  const handleResetCamera = useCallback(() => {
    engineRef.current?.resetCameraOrbit();
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0e0c0a]">
      {/* Isolated WebGL canvas mount — never re-rendered by HUD state */}
      <div
        ref={canvasMountRef}
        data-testid="kathmandu-canvas-container"
        className="absolute inset-0 w-full h-full"
      />

      {hud.phase === 'title' && (
        <TitleScreen
          callsign={callsign}
          roomId={roomId}
          onCallsignChange={setCallsign}
          onRoomIdChange={setRoomId}
          onStart={startGameplay}
        />
      )}

      {hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          muted={muted}
          getMinimapState={getMinimapState}
          onToggleMute={handleToggleMute}
          onOpenMissions={() => setDispatchTab('missions')}
          onOpenDecision={() => setDispatchTab('decision')}
          onPause={() => engineRef.current?.setPhase('paused')}
          onVirtualControl={handleVirtualControl}
          onBoardExit={handleBoardExit}
          onHorn={handleHorn}
          onSelectWeapon={handleSelectWeapon}
          onAttack={handleAttack}
          onReload={handleReload}
          onResetCamera={handleResetCamera}
        />
      )}

      {hud.phase === 'playing' && dispatchTab && (
        <MissionDecisionModal
          hud={hud}
          initialTab={dispatchTab}
          onClose={() => setDispatchTab(null)}
          onStartMission={(id) => engineRef.current?.startMission(id)}
          onApplyDecision={handleApplyDecision}
          onJoinRoom={(r, c) => {
            setRoomId(r);
            engineRef.current?.joinCoopRoom(r, c || callsign);
          }}
        />
      )}

      {(hud.phase === 'paused' || hud.phase === 'gameover') && (
        <PauseOutcomeModal
          hud={hud}
          onResume={() => engineRef.current?.setPhase('playing')}
          onRestart={() => {
            setDispatchTab(null);
            engineRef.current?.resetWorldState(callsign);
            engineRef.current?.setPhase('playing');
          }}
          onExitToTitle={() => {
            setDispatchTab(null);
            engineRef.current?.resetWorldState(callsign);
            engineRef.current?.setPhase('title');
          }}
        />
      )}
    </main>
  );
}
