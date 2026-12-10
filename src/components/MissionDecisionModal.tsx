import React, { useState } from 'react';
import { X, ShieldAlert, Users, Compass } from 'lucide-react';
import { FACTION_LABELS, MISSIONS, STORY_BRANCH_LABELS } from '../game/missions';
import type { DecisionOutcome, FactionId, HudSnapshot } from '../game/types';

interface MissionDecisionModalProps {
  hud: HudSnapshot;
  initialTab: 'decision' | 'missions';
  onClose: () => void;
  onStartMission: (missionId: string) => void;
  onApplyDecision: (outcome: DecisionOutcome) => void;
  onJoinRoom: (roomId: string, callsign: string) => void;
}

export const MissionDecisionModal: React.FC<MissionDecisionModalProps> = ({
  hud,
  initialTab,
  onClose,
  onStartMission,
  onApplyDecision,
  onJoinRoom,
}) => {
  const [tab, setTab] = useState<'decision' | 'missions'>(initialTab);
  const mission = hud.activeMissionDef ?? MISSIONS[0];
  const [selectedOptionId, setSelectedOptionId] = useState<string>(
    mission.tacticalOptions[0].id,
  );
  const [customNote, setCustomNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastOutcome, setLastOutcome] = useState<DecisionOutcome | null>(null);
  const [roomInput, setRoomInput] = useState(hud.coop.roomId);

  const selectedOption =
    mission.tacticalOptions.find((o) => o.id === selectedOptionId) ??
    mission.tacticalOptions[0];

  const handleEvaluateDecision = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/decide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          missionId: mission.id,
          missionTitle: mission.title,
          faction: mission.faction,
          district: mission.district,
          playerChoiceLabel: selectedOption.label,
          playerCustomTactic: customNote.trim(),
          wantedLevel: hud.wantedLevel,
          vehicleKind: hud.vehicleKind,
          vehicleHpPercent: Math.round((hud.vehicleHp / Math.max(1, hud.vehicleMaxHp)) * 100),
          factionRep: hud.factionRep,
          coopPlayersCount: hud.coop.players.length + 1,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorMsg(data.error || `Decision service returned ${resp.status}`);
        return;
      }
      setLastOutcome(data.outcome as DecisionOutcome);
      onApplyDecision(data.outcome as DecisionOutcome);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error calling /api/decide');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Kathmandu Syndicate Dispatch"
        className="w-full max-w-2xl bg-[#15120e] border border-amber-500/35 rounded-xl shadow-2xl overflow-hidden text-[#f5efe6]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-amber-500/20 bg-[#1b1611]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('decision')}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                tab === 'decision'
                  ? 'bg-amber-500 text-[#120f0c]'
                  : 'text-[#d6cdc0] hover:text-white bg-[#241e18]'
              }`}
            >
              Gang Decision System
            </button>
            <button
              type="button"
              onClick={() => setTab('missions')}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                tab === 'missions'
                  ? 'bg-amber-500 text-[#120f0c]'
                  : 'text-[#d6cdc0] hover:text-white bg-[#241e18]'
              }`}
            >
              Valley Missions &amp; Co-op
            </button>
          </div>
          <button
            type="button"
            aria-label="Close Syndicate Dispatch"
            onClick={onClose}
            className="p-1.5 rounded text-[#d6cdc0] hover:text-white hover:bg-[#2a231c] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 max-h-[78vh] overflow-y-auto space-y-5">
          {tab === 'decision' ? (
            <>
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-amber-400 font-semibold">
                  <span>{FACTION_LABELS[mission.faction]}</span>
                  <span>{mission.title}</span>
                </div>
                <p className="mt-1.5 text-sm text-[#e7dfd3] leading-relaxed">
                  {mission.dilemmaPrompt}
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-amber-200/80">
                  Choose Your Syndicate Stance
                </div>
                {mission.tacticalOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedOptionId(opt.id)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-sm transition-colors cursor-pointer ${
                      selectedOptionId === opt.id
                        ? 'bg-amber-500/15 border-amber-400 text-white'
                        : 'bg-[#1d1813] border-white/10 text-[#d6cdc0] hover:border-amber-500/40'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <label className="block">
                <span className="block text-xs font-semibold text-amber-200/80 mb-1.5">
                  Optional Street Negotiation / Custom Move
                </span>
                <input
                  type="text"
                  maxLength={180}
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="e.g. Offer free Sajha Bus passage for their cargo if patrols back off"
                  className="w-full px-3 py-2 text-sm bg-[#1d1813] border border-white/15 rounded-lg text-[#f5efe6] focus:outline-none focus:border-amber-400"
                />
              </label>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3 rounded-lg bg-red-950/70 border border-red-500/40 text-xs text-red-200"
                >
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {lastOutcome && (
                <div className="p-4 rounded-lg bg-[#1c1712] border border-amber-500/35 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-400">
                      {STORY_BRANCH_LABELS[lastOutcome.storyBranch.branch]}
                    </span>
                    <span className="font-mono-num text-xs text-emerald-400">
                      Payout x{lastOutcome.payoutMultiplier} · +रू {lastOutcome.bonusCash}
                    </span>
                  </div>
                  <p className="text-xs text-[#e7dfd3]">{lastOutcome.summaryText}</p>
                  <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                    <div className="bg-[#120f0c] p-2 rounded border border-white/10">
                      <div className="text-[10px] text-[#a89f91]">Ambush Risk</div>
                      <div className="font-mono-num font-bold text-red-400">
                        {Math.round(lastOutcome.riskEscalation.probability * 100)}%
                      </div>
                    </div>
                    <div className="bg-[#120f0c] p-2 rounded border border-white/10">
                      <div className="text-[10px] text-[#a89f91]">Branch Confidence</div>
                      <div className="font-mono-num font-bold text-amber-300">
                        {Math.round(lastOutcome.storyBranch.confidence * 100)}%
                      </div>
                    </div>
                    <div className="bg-[#120f0c] p-2 rounded border border-white/10">
                      <div className="text-[10px] text-[#a89f91]">Respect Score</div>
                      <div className="font-mono-num font-bold text-emerald-400">
                        {lastOutcome.syndicateRespect.score.toFixed(1)} / 3.0
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-[#d6cdc0] hover:text-white cursor-pointer"
                >
                  Back to Street
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleEvaluateDecision}
                  className="px-5 py-2.5 text-sm font-bold bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-[#120f0c] rounded-lg cursor-pointer"
                >
                  {loading ? 'Evaluating Syndicate Play...' : 'Commit Syndicate Decision'}
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Co-op Room Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-[#1c1712] border border-white/10">
                <div className="flex items-center gap-2 text-xs">
                  <Users className="w-4 h-4 text-amber-400" />
                  <span className="font-semibold">
                    {hud.coop.connected ? 'Connected' : 'Reconnecting'} · {hud.coop.players.length + 1} in {hud.coop.roomId}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={roomInput}
                    onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                    aria-label="Co-op Room Code"
                    className="w-28 px-2.5 py-1 text-xs font-mono-num bg-[#120f0c] border border-white/15 rounded text-white"
                  />
                  <button
                    type="button"
                    onClick={() => onJoinRoom(roomInput, 'Runner')}
                    className="px-3 py-1 text-xs font-semibold bg-amber-500 text-[#120f0c] rounded cursor-pointer"
                  >
                    Switch Room
                  </button>
                </div>
              </div>

              {/* Faction Standings */}
              <div className="grid grid-cols-3 gap-2.5">
                {(Object.keys(FACTION_LABELS) as FactionId[]).map((fid) => (
                  <div key={fid} className="p-2.5 rounded-lg bg-[#1c1712] border border-white/10">
                    <div className="text-[11px] text-[#a89f91]">{FACTION_LABELS[fid]}</div>
                    <div className="font-mono-num text-base font-bold text-amber-400">
                      Rep {hud.factionRep[fid]}
                    </div>
                  </div>
                ))}
              </div>

              {/* Mission List */}
              <div className="space-y-2.5">
                {MISSIONS.map((m) => {
                  const isCurrent = hud.activeMissionDef?.id === m.id;
                  return (
                    <div
                      key={m.id}
                      className={`p-3.5 rounded-lg border ${
                        isCurrent
                          ? 'bg-amber-500/10 border-amber-400/60'
                          : 'bg-[#1c1712] border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Compass className="w-4 h-4 text-amber-400" />
                          <span className="text-sm font-bold text-white">{m.title}</span>
                          <span className="text-[11px] text-amber-300/90">
                            · {m.mode === 'coop' ? 'Co-op Valley' : 'Solo'}
                          </span>
                        </div>
                        <span className="font-mono-num text-xs text-emerald-400">
                          +रू {m.rewardCash}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#d6cdc0]">{m.briefing}</p>
                      <div className="mt-2.5 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            onStartMission(m.id);
                            onClose();
                          }}
                          className="px-3.5 py-1.5 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#120f0c] rounded cursor-pointer"
                        >
                          {isCurrent ? 'Restart Mission' : 'Accept Contract'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Dynamic Storyline Log */}
              {hud.storyLog.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="text-xs font-semibold text-amber-200/80">
                    Valley Storyline Chronicle
                  </div>
                  {hud.storyLog.slice(0, 4).map((entry) => (
                    <div
                      key={entry.id}
                      className="text-xs px-3 py-2 rounded bg-[#120f0c] border border-white/10"
                    >
                      <div className="font-semibold text-amber-300">{entry.title}</div>
                      <div className="text-[#cfc5b7] mt-0.5">{entry.detail}</div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
