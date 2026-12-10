import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { resolveDecisionAnswers, type RawDecisionAnswers } from './src/game/missions';
import type { DecisionRequestPayload, RemotePlayerSync } from './src/game/types';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

function getDecisionsClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface RoomPlayer extends RemotePlayerSync {
  ws: WebSocket;
}

interface RoomState {
  roomId: string;
  players: Map<string, RoomPlayer>;
  activeCoopMissionId: string | null;
  coopCheckpointsCleared: number;
  coopTargetCheckpoints: number;
}

const PLAYER_COLORS = ['#f59e0b', '#10b981', '#38bdf8', '#f43f5e', '#a855f7', '#fb923c'];
const rooms = new Map<string, RoomState>();

function getOrCreateRoom(roomId: string): RoomState {
  const normalized = roomId.trim().toUpperCase().slice(0, 20) || 'VALLEY-01';
  let room = rooms.get(normalized);
  if (!room) {
    room = {
      roomId: normalized,
      players: new Map(),
      activeCoopMissionId: null,
      coopCheckpointsCleared: 0,
      coopTargetCheckpoints: 2,
    };
    rooms.set(normalized, room);
  }
  return room;
}

function serializePlayers(room: RoomState): RemotePlayerSync[] {
  const list: RemotePlayerSync[] = [];
  for (const p of room.players.values()) {
    list.push({
      id: p.id,
      callsign: p.callsign,
      x: p.x,
      y: p.y ?? 0,
      z: p.z,
      yaw: p.yaw,
      vehicleKind: p.vehicleKind,
      hp: p.hp,
      wantedLevel: p.wantedLevel,
      colorHex: p.colorHex,
      updatedAt: p.updatedAt,
    });
  }
  return list;
}

function broadcastToRoom(room: RoomState, payload: unknown, excludeId?: string) {
  const raw = JSON.stringify(payload);
  for (const player of room.players.values()) {
    if (excludeId && player.id === excludeId) continue;
    if (player.ws.readyState === WebSocket.OPEN) {
      player.ws.send(raw);
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    const hasKey = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY',
    );
    res.json({
      ok: true,
      decisionsConfigured: hasKey,
      activeRooms: rooms.size,
    });
  });

  app.post('/api/decide', async (req, res) => {
    const decisionsAi = getDecisionsClient();
    if (!decisionsAi) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured. Add your Gemini API key in AI Studio Secrets to evaluate live syndicate decisions.',
      });
      return;
    }

    const body = req.body as Partial<DecisionRequestPayload> | undefined;
    if (!body || !body.missionId || !body.playerChoiceLabel) {
      res.status(400).json({ error: 'Missing required missionId or playerChoiceLabel.' });
      return;
    }

    const contextPayload = {
      mission_id: String(body.missionId).slice(0, 64),
      mission_title: String(body.missionTitle || '').slice(0, 120),
      faction: String(body.faction || 'thamel_dragons').slice(0, 40),
      district: String(body.district || 'ratna_park').slice(0, 40),
      wanted_stars: Number(body.wantedLevel ?? 0),
      vehicle_kind: String(body.vehicleKind || 'on_foot').slice(0, 32),
      vehicle_hp_percent: Number(body.vehicleHpPercent ?? 100),
      faction_reputation: body.factionRep ?? {},
      coop_crew_size: Number(body.coopPlayersCount ?? 1),
    };

    const playerAction = {
      selected_tactic: String(body.playerChoiceLabel).slice(0, 200),
      custom_negotiation_note: String(body.playerCustomTactic || '').slice(0, 280),
    };

    try {
      const result = await decisionsAi.decisions.create({
        model: 'gemini-decision-1',
        input: [
          {
            type: 'text',
            text: `Kathmandu Valley Syndicate encounter state: ${JSON.stringify(contextPayload)}\n`,
          },
          {
            type: 'text',
            text: `Player tactical move: ${JSON.stringify(playerAction)}`,
          },
        ],
        questions: {
          risk_escalation: {
            type: 'noul',
            instructions:
              'Given wanted_stars, faction_reputation, and the player tactical move, does this move escalate conflict into a Valley Police patrol alert or rival gang ambush?',
            criteria: {
              true_description:
                'Aggressive force, bluffing with low reputation, high wanted stars (>=2), or hostile threats that provoke sirens or ambush.',
              false_description:
                'Measured diplomacy, clean stealth extraction, fair revenue sharing, or de-escalating maneuvers with low heat.',
            },
          },
          story_branch: {
            type: 'choice',
            instructions:
              'Which Kathmandu dynamic storyline branch fits the player tactical move and encounter context best?',
            criteria: {
              bribe_accepted:
                'Paying a cut, offering festival permits, or bribing checkpoints/lieutenants to clear the road peacefully.',
              turf_war:
                'Ramming through barriers, seizing cargo by force, intimidating rivals, or provoking open street combat.',
              secret_alliance:
                'Brokering a truce, revenue pact, or exclusive syndicate protection across valley districts.',
              clean_escape:
                'Outrunning patrols cleanly, using decoy tips, or slipping away through side alleys without a firefight.',
            },
          },
          syndicate_respect: {
            type: 'score',
            instructions:
              'Rate the strategic sharpness and street credibility of this tactical move for the Kathmandu gang syndicates.',
            criteria: [
              'Amateur blunder: reckless, unconvincing, or weakens faction standing.',
              'Risky improvisation: works only with luck, average payout and heat.',
              'Calculated street move: exploits vehicle, crew, or leverage smartly.',
              'Master syndicate play: commands high respect, strong leverage, and top payout.',
            ],
          },
        },
      });

      if (!result.answers) {
        res.status(400).json({
          error: 'Decision evaluation returned no answers due to safety or prompt filters.',
          promptFeedback: result.prompt_feedback ?? null,
        });
        return;
      }

      const outcome = resolveDecisionAnswers(result.answers as unknown as RawDecisionAnswers);
      res.json({ outcome });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Decision evaluation failed';
      const status =
        typeof (err as { status?: number })?.status === 'number'
          ? (err as { status: number }).status
          : 502;
      res.status(status >= 400 && status < 600 ? status : 502).json({ error: message });
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let joinedRoom: RoomState | null = null;
    let joinedPlayerId: string | null = null;

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString()) as {
          type: string;
          roomId?: string;
          playerId?: string;
          callsign?: string;
          x?: number;
          y?: number;
          z?: number;
          yaw?: number;
          vehicleKind?: RemotePlayerSync['vehicleKind'];
          hp?: number;
          wantedLevel?: number;
          missionId?: string;
          summaryText?: string;
        };

        if (msg.type === 'join' && msg.playerId) {
          const room = getOrCreateRoom(msg.roomId || 'VALLEY-01');
          joinedRoom = room;
          joinedPlayerId = msg.playerId;

          const existing = room.players.get(msg.playerId);
          const colorHex =
            existing?.colorHex ?? PLAYER_COLORS[room.players.size % PLAYER_COLORS.length];

          const record: RoomPlayer = {
            id: msg.playerId,
            callsign: (msg.callsign || 'Runner').slice(0, 18),
            x: Number(msg.x ?? 0),
            y: Number(msg.y ?? 0),
            z: Number(msg.z ?? 14),
            yaw: Number(msg.yaw ?? 0),
            vehicleKind: msg.vehicleKind ?? 'on_foot',
            hp: Number(msg.hp ?? 100),
            wantedLevel: Number(msg.wantedLevel ?? 0),
            colorHex,
            updatedAt: Date.now(),
            ws,
          };

          room.players.set(msg.playerId, record);

          ws.send(
            JSON.stringify({
              type: 'room:init',
              roomId: room.roomId,
              players: serializePlayers(room),
              activeCoopMissionId: room.activeCoopMissionId,
              coopCheckpointsCleared: room.coopCheckpointsCleared,
              coopTargetCheckpoints: room.coopTargetCheckpoints,
            }),
          );

          broadcastToRoom(
            room,
            {
              type: 'player:joined',
              player: serializePlayers(room).find((p) => p.id === msg.playerId),
            },
            msg.playerId,
          );
          return;
        }

        if (!joinedRoom || !joinedPlayerId) return;
        const self = joinedRoom.players.get(joinedPlayerId);
        if (!self) return;

        if (msg.type === 'player:sync') {
          self.x = Number(msg.x ?? self.x);
          self.y = Number(msg.y ?? self.y ?? 0);
          self.z = Number(msg.z ?? self.z);
          self.yaw = Number(msg.yaw ?? self.yaw);
          self.vehicleKind = msg.vehicleKind ?? self.vehicleKind;
          self.hp = Number(msg.hp ?? self.hp);
          self.wantedLevel = Number(msg.wantedLevel ?? self.wantedLevel);
          self.updatedAt = Date.now();

          broadcastToRoom(
            joinedRoom,
            {
              type: 'player:moved',
              player: {
                id: self.id,
                callsign: self.callsign,
                x: self.x,
                y: self.y ?? 0,
                z: self.z,
                yaw: self.yaw,
                vehicleKind: self.vehicleKind,
                hp: self.hp,
                wantedLevel: self.wantedLevel,
                colorHex: self.colorHex,
                updatedAt: self.updatedAt,
              },
            },
            joinedPlayerId,
          );
        } else if (msg.type === 'coop:start_mission' && msg.missionId) {
          joinedRoom.activeCoopMissionId = msg.missionId;
          joinedRoom.coopCheckpointsCleared = 0;
          joinedRoom.coopTargetCheckpoints = 2;
          broadcastToRoom(joinedRoom, {
            type: 'coop:mission_update',
            activeCoopMissionId: joinedRoom.activeCoopMissionId,
            coopCheckpointsCleared: joinedRoom.coopCheckpointsCleared,
            coopTargetCheckpoints: joinedRoom.coopTargetCheckpoints,
            eventMessage: `${self.callsign} launched co-op valley run!`,
          });
        } else if (msg.type === 'coop:checkpoint' && msg.missionId) {
          if (joinedRoom.activeCoopMissionId === msg.missionId) {
            joinedRoom.coopCheckpointsCleared = Math.min(
              joinedRoom.coopTargetCheckpoints,
              joinedRoom.coopCheckpointsCleared + 1,
            );
            broadcastToRoom(joinedRoom, {
              type: 'coop:mission_update',
              activeCoopMissionId: joinedRoom.activeCoopMissionId,
              coopCheckpointsCleared: joinedRoom.coopCheckpointsCleared,
              coopTargetCheckpoints: joinedRoom.coopTargetCheckpoints,
              eventMessage: `${self.callsign} secured valley drop (${joinedRoom.coopCheckpointsCleared}/${joinedRoom.coopTargetCheckpoints})!`,
            });
          }
        } else if (msg.type === 'coop:decision' && msg.summaryText) {
          broadcastToRoom(
            joinedRoom,
            {
              type: 'coop:event',
              eventMessage: `${self.callsign}: ${String(msg.summaryText).slice(0, 140)}`,
            },
            joinedPlayerId,
          );
        }
      } catch {
        // Ignore malformed websocket frame
      }
    });

    ws.on('close', () => {
      if (joinedRoom && joinedPlayerId) {
        joinedRoom.players.delete(joinedPlayerId);
        broadcastToRoom(joinedRoom, {
          type: 'player:left',
          playerId: joinedPlayerId,
        });
        if (joinedRoom.players.size === 0) {
          rooms.delete(joinedRoom.roomId);
        }
      }
    });
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Kathmandu City server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
