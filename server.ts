import express from "express";
import path from "path";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import { nanoid } from "nanoid";

const PORT = 3000;

// Game State Constants
const MAP_SIZE = 2000;
const TICK_RATE = 20; // 20 times per second
const MAX_PLAYERS = 50; // Optimized for the environment

interface Player {
  id: string;
  name: string;
  x: number;
  y: number;
  angle: number;
  health: number;
  kills: number;
  color: string;
}

interface Bullet {
  id: string;
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface GameState {
  players: Record<string, Player>;
  bullets: Bullet[];
  zoneRadius: number;
  zoneCenterX: number;
  zoneCenterY: number;
}

const gameState: GameState = {
  players: {},
  bullets: [],
  zoneRadius: MAP_SIZE,
  zoneCenterX: MAP_SIZE / 2,
  zoneCenterY: MAP_SIZE / 2,
};

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Socket.io Logic
  io.on("connection", (socket) => {
    console.log(`User connected: ${socket.id}`);

    socket.on("join", (name: string) => {
      const player: Player = {
        id: socket.id,
        name: name || `Player_${socket.id.slice(0, 4)}`,
        x: Math.random() * MAP_SIZE,
        y: Math.random() * MAP_SIZE,
        angle: 0,
        health: 100,
        kills: 0,
        color: `hsl(${Math.random() * 360}, 70%, 60%)`,
      };
      gameState.players[socket.id] = player;
      socket.emit("init", { id: socket.id, mapSize: MAP_SIZE });
    });

    socket.on("move", (input: { x: number; y: number; angle: number }) => {
      const player = gameState.players[socket.id];
      if (player && player.health > 0) {
        player.x = Math.max(0, Math.min(MAP_SIZE, input.x));
        player.y = Math.max(0, Math.min(MAP_SIZE, input.y));
        player.angle = input.angle;
      }
    });

    socket.on("shoot", () => {
      const player = gameState.players[socket.id];
      if (player && player.health > 0) {
        const speed = 10;
        gameState.bullets.push({
          id: nanoid(),
          ownerId: socket.id,
          x: player.x + Math.cos(player.angle) * 20,
          y: player.y + Math.sin(player.angle) * 20,
          vx: Math.cos(player.angle) * speed,
          vy: Math.sin(player.angle) * speed,
        });
      }
    });

    socket.on("disconnect", () => {
      delete gameState.players[socket.id];
      console.log(`User disconnected: ${socket.id}`);
    });
  });

  // Game Loop
  setInterval(() => {
    // Update Bullets
    for (let i = gameState.bullets.length - 1; i >= 0; i--) {
      const b = gameState.bullets[i];
      b.x += b.vx;
      b.y += b.vy;

      // Check hits
      let hit = false;
      for (const id in gameState.players) {
        const p = gameState.players[id];
        if (id !== b.ownerId && p.health > 0) {
          const dist = Math.hypot(p.x - b.x, p.y - b.y);
          if (dist < 15) {
            p.health -= 10;
            hit = true;
            if (p.health <= 0) {
              const killer = gameState.players[b.ownerId];
              if (killer) killer.kills++;
              // Player died logic can be added here
            }
            break;
          }
        }
      }

      // Remove bullet if hit or out of bounds
      if (hit || b.x < 0 || b.x > MAP_SIZE || b.y < 0 || b.y > MAP_SIZE) {
        gameState.bullets.splice(i, 1);
      }
    }

    // Shrink Zone
    if (gameState.zoneRadius > 100) {
      gameState.zoneRadius -= 0.1;
    }

    // Check Zone Damage
    for (const id in gameState.players) {
      const p = gameState.players[id];
      if (p.health > 0) {
        const distToCenter = Math.hypot(p.x - gameState.zoneCenterX, p.y - gameState.zoneCenterY);
        if (distToCenter > gameState.zoneRadius) {
          p.health -= 0.1; // Zone damage
        }
      }
    }

    io.emit("state", gameState);
  }, 1000 / TICK_RATE);

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
