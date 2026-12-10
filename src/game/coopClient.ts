import type { CoopSessionState, RemotePlayerSync, VehicleKind } from './types';

export type CoopListener = (state: CoopSessionState) => void;

export class CoopClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private closedManually = false;
  private listener: CoopListener;
  private state: CoopSessionState;
  private callsign = 'Runner';

  constructor(selfId: string, roomId: string, callsign: string, listener: CoopListener) {
    this.listener = listener;
    this.callsign = callsign;
    this.state = {
      roomId: roomId.toUpperCase() || 'VALLEY-01',
      connected: false,
      selfId,
      players: [],
      activeCoopMissionId: null,
      coopCheckpointsCleared: 0,
      coopTargetCheckpoints: 2,
      lastEventMessage: null,
    };
  }

  public connect(roomId?: string, callsign?: string) {
    if (roomId) this.state.roomId = roomId.trim().toUpperCase() || 'VALLEY-01';
    if (callsign) this.callsign = callsign.trim() || 'Runner';
    this.closedManually = false;
    this.openSocket();
  }

  private openSocket() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.state.connected = true;
      ws.send(
        JSON.stringify({
          type: 'join',
          roomId: this.state.roomId,
          playerId: this.state.selfId,
          callsign: this.callsign,
        }),
      );
      this.emit();
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data as string);
        if (msg.type === 'room:init') {
          const incoming = (msg.players || []) as RemotePlayerSync[];
          this.state.players = incoming.filter((p) => p.id !== this.state.selfId);
          this.state.activeCoopMissionId = msg.activeCoopMissionId ?? null;
          this.state.coopCheckpointsCleared = msg.coopCheckpointsCleared ?? 0;
          this.state.coopTargetCheckpoints = msg.coopTargetCheckpoints ?? 2;
          this.emit();
        } else if (msg.type === 'player:joined' && msg.player) {
          const p = msg.player as RemotePlayerSync;
          if (p.id !== this.state.selfId) {
            const exists = this.state.players.some((item) => item.id === p.id);
            if (!exists) {
              this.state.players = [...this.state.players, p];
              this.state.lastEventMessage = `${p.callsign} entered ${this.state.roomId}`;
              this.emit();
            }
          }
        } else if (msg.type === 'player:moved' && msg.player) {
          const p = msg.player as RemotePlayerSync;
          if (p.id !== this.state.selfId) {
            const idx = this.state.players.findIndex((item) => item.id === p.id);
            if (idx >= 0) {
              const next = [...this.state.players];
              next[idx] = p;
              this.state.players = next;
            } else {
              this.state.players = [...this.state.players, p];
            }
          }
        } else if (msg.type === 'player:left' && msg.playerId) {
          this.state.players = this.state.players.filter((p) => p.id !== msg.playerId);
          this.emit();
        } else if (msg.type === 'coop:mission_update') {
          this.state.activeCoopMissionId = msg.activeCoopMissionId ?? null;
          this.state.coopCheckpointsCleared = msg.coopCheckpointsCleared ?? 0;
          this.state.coopTargetCheckpoints = msg.coopTargetCheckpoints ?? 2;
          if (msg.eventMessage) this.state.lastEventMessage = msg.eventMessage;
          this.emit();
        } else if (msg.type === 'coop:event' && msg.eventMessage) {
          this.state.lastEventMessage = msg.eventMessage;
          this.emit();
        }
      } catch {
        // Ignore parse errors
      }
    };

    ws.onclose = () => {
      this.state.connected = false;
      this.emit();
      if (!this.closedManually) {
        this.reconnectTimer = window.setTimeout(() => this.openSocket(), 2500);
      }
    };
  }

  public sendPlayerSync(
    x: number,
    y: number,
    z: number,
    yaw: number,
    vehicleKind: VehicleKind | 'on_foot',
    hp: number,
    wantedLevel: number,
  ) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'player:sync',
          x: Number(x.toFixed(2)),
          y: Number(y.toFixed(2)),
          z: Number(z.toFixed(2)),
          yaw: Number(yaw.toFixed(3)),
          vehicleKind,
          hp: Math.round(hp),
          wantedLevel,
        }),
      );
    }
  }

  public startCoopMission(missionId: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'coop:start_mission', missionId }));
    }
  }

  public reportCoopCheckpoint(missionId: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'coop:checkpoint', missionId }));
    }
  }

  public broadcastDecision(summaryText: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'coop:decision', summaryText }));
    }
  }

  public getState(): CoopSessionState {
    return this.state;
  }

  private emit() {
    this.listener({ ...this.state, players: [...this.state.players] });
  }

  public dispose() {
    this.closedManually = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
