import { io, Socket } from "socket.io-client";

export enum GameStateStatus {
  LOBBY = 'LOBBY',
  PLAYING = 'PLAYING',
  GAMEOVER = 'GAMEOVER'
}

export interface Player {
  id: string;
  name: string;
  x: number;
  y: number;
  angle: number;
  health: number;
  kills: number;
  color: string;
}

export interface Bullet {
  id: string;
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface GameState {
  players: Record<string, Player>;
  bullets: Bullet[];
  zoneRadius: number;
  zoneCenterX: number;
  zoneCenterY: number;
}

class GameClient {
  public socket: Socket;
  public myId: string | null = null;
  public mapSize: number = 2000;
  public state: GameState | null = null;

  constructor() {
    this.socket = io(window.location.origin);
    
    this.socket.on("connect", () => {
      console.log("Connected to server");
    });

    this.socket.on("init", (data: { id: string; mapSize: number }) => {
      this.myId = data.id;
      this.mapSize = data.mapSize;
    });

    this.socket.on("state", (state: GameState) => {
      this.state = state;
    });
  }

  join(name: string) {
    this.socket.emit("join", name);
  }

  move(x: number, y: number, angle: number) {
    this.socket.emit("move", { x, y, angle });
  }

  shoot() {
    this.socket.emit("shoot");
  }
}

export const gameClient = new GameClient();
