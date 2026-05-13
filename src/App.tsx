import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Shield, 
  Users, 
  ShoppingBag, 
  Trophy, 
  User, 
  Zap, 
  Mic, 
  Settings, 
  MessageSquare,
  Crosshair,
  Volume2,
  Sword,
  MapPin,
  TrendingUp,
  Clock,
  Skull
} from 'lucide-react';
import { gameClient, GameState } from './services/gameClient';

const MAP_SIZE = 2000;

export default function App() {
  const [view, setView] = useState<'lobby' | 'game' | 'gameover'>('lobby');
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [playerName, setPlayerName] = useState('Vanguard_01');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [input, setInput] = useState({ x: 0, y: 0, angle: 0 });

  useEffect(() => {
    const unsub = gameClient.socket.on("state", (state: GameState) => {
      setGameState(state);
      if (view === 'game' && state.players[gameClient.myId!]?.health <= 0) {
        setView('gameover');
      }
    });

    return () => {
      gameClient.socket.off("state");
    };
  }, [view]);

  const handleDeploy = () => {
    gameClient.join(playerName);
    setView('game');
  };

  const handleBackToLobby = () => {
    setView('lobby');
  };

  // Game loop for rendering
  useEffect(() => {
    if (view !== 'game' || !canvasRef.current || !gameState) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;

    const render = () => {
      const me = gameState.players[gameClient.myId!];
      if (!me) return;

      // Clear
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Camera Offset
      const offsetX = canvas.width / 2 - me.x;
      const offsetY = canvas.height / 2 - me.y;

      // Draw Grid/Map
      ctx.strokeStyle = '#1e293b'; // slate-800
      ctx.lineWidth = 1;
      const gridSize = 100;
      for (let x = 0; x <= MAP_SIZE; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x + offsetX, 0 + offsetY);
        ctx.lineTo(x + offsetX, MAP_SIZE + offsetY);
        ctx.stroke();
      }
      for (let y = 0; y <= MAP_SIZE; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0 + offsetX, y + offsetY);
        ctx.lineTo(MAP_SIZE + offsetX, y + offsetY);
        ctx.stroke();
      }

      // Draw Zone
      ctx.beginPath();
      ctx.arc(gameState.zoneCenterX + offsetX, gameState.zoneCenterY + offsetY, gameState.zoneRadius, 0, Math.PI * 2);
      ctx.strokeStyle = '#ef4444'; // red-500
      ctx.lineWidth = 5;
      ctx.stroke();

      // Outer zone shading
      ctx.fillStyle = 'rgba(239, 68, 68, 0.1)';
      ctx.fill();

      // Draw Bullets
      gameState.bullets.forEach(b => {
        ctx.fillStyle = '#fde047'; // yellow-300
        ctx.beginPath();
        ctx.arc(b.x + offsetX, b.y + offsetY, 3, 0, Math.PI * 2);
        ctx.fill();
        // Bullet trail
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.3)';
        ctx.beginPath();
        ctx.moveTo(b.x + offsetX, b.y + offsetY);
        ctx.lineTo(b.x - b.vx * 2 + offsetX, b.y - b.vy * 2 + offsetY);
        ctx.stroke();
      });

      // Draw Players
      Object.values(gameState.players).forEach(p => {
        if (p.health <= 0) return;

        ctx.save();
        ctx.translate(p.x + offsetX, p.y + offsetY);
        ctx.rotate(p.angle);

        // Body
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        
        // Gun
        ctx.fillStyle = p.id === gameClient.myId ? '#fff' : '#64748b';
        ctx.fillRect(10, -3, 15, 6);

        ctx.restore();

        // Name and Health
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px Inter';
        ctx.textAlign = 'center';
        ctx.fillText(p.name, p.x + offsetX, p.y + offsetY - 25);

        // Health Bar
        ctx.fillStyle = '#475569';
        ctx.fillRect(p.x + offsetX - 20, p.y + offsetY - 20, 40, 4);
        ctx.fillStyle = p.health > 30 ? '#22c55e' : '#ef4444';
        ctx.fillRect(p.x + offsetX - 20, p.y + offsetY - 20, (p.health / 100) * 40, 4);
      });

      animationId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animationId);
  }, [gameState, view]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (view !== 'game') return;
      const angle = Math.atan2(e.clientY - window.innerHeight / 2, e.clientX - window.innerWidth / 2);
      setInput(prev => ({ ...prev, angle }));
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (view !== 'game') return;
      const speed = 5;
      const key = e.key.toLowerCase();
      
      let dx = 0;
      let dy = 0;
      if (key === 'w' || key === 'arrowup') dy = -speed;
      if (key === 's' || key === 'arrowdown') dy = speed;
      if (key === 'a' || key === 'arrowleft') dx = -speed;
      if (key === 'd' || key === 'arrowright') dx = speed;

      if (dx !== 0 || dy !== 0) {
        setInput(prev => {
          const nextX = Math.max(0, Math.min(MAP_SIZE, prev.x + dx));
          const nextY = Math.max(0, Math.min(MAP_SIZE, prev.y + dy));
          gameClient.move(nextX, nextY, prev.angle);
          return { ...prev, x: nextX, y: nextY };
        });
      }
    };

    const handleMouseDown = () => {
      if (view === 'game') gameClient.shoot();
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handleMouseDown);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handleMouseDown);
    };
  }, [view]);

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col font-sans select-none">
      <AnimatePresence mode="wait">
        {view === 'lobby' && (
          <motion.div 
            key="lobby"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex flex-col bg-slate-950 text-slate-100 relative border-8 border-slate-900"
          >
            {/* Top Navigation Bar */}
            <nav className="h-16 flex items-center justify-between px-8 bg-slate-900/80 border-b border-slate-800 backdrop-blur-md z-20">
              <div className="flex items-center space-x-10">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 bg-amber-500 rounded-sm rotate-45 flex items-center justify-center">
                    <div className="w-4 h-4 bg-slate-950"></div>
                  </div>
                  <span className="text-xl font-black tracking-tighter uppercase whitespace-nowrap">Neon Royale</span>
                </div>
                <div className="hidden lg:flex space-x-6 text-sm font-bold uppercase tracking-widest">
                  <span className="text-amber-400 cursor-pointer border-b-2 border-amber-400 pb-1">Play</span>
                  <span className="text-slate-400 hover:text-white cursor-pointer transition-colors">Locker</span>
                  <span className="text-slate-400 hover:text-white cursor-pointer transition-colors">Shop</span>
                  <span className="text-slate-400 hover:text-white cursor-pointer transition-colors">Battle Pass</span>
                </div>
              </div>
              
              <div className="flex items-center space-x-6">
                <div className="hidden sm:flex items-center space-x-4">
                  <div className="text-right">
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-tighter">Credits</p>
                    <p className="text-sm font-mono text-amber-200">14,250</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-tighter">Core Dust</p>
                    <p className="text-sm font-mono text-cyan-400">1,400</p>
                  </div>
                </div>
                <div className="w-10 h-10 rounded-full border-2 border-amber-500 bg-slate-800 p-0.5">
                  <div className="w-full h-full bg-slate-600 rounded-full flex items-center justify-center">
                    <User size={20} className="text-slate-300" />
                  </div>
                </div>
              </div>
            </nav>

            {/* Main Content Area */}
            <main className="flex-1 flex px-8 py-6 space-x-6 relative z-10">
              {/* Left Sidebar: Social */}
              <aside className="w-64 flex flex-col space-y-4">
                <div className="bg-slate-900/60 p-4 border-l-4 border-amber-500">
                  <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                    <Users size={12} /> Squad Members (3/4)
                  </h3>
                  <div className="space-y-3">
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 bg-slate-700 rounded flex items-center justify-center">
                        <User size={16} />
                      </div>
                      <div>
                        <p className="text-xs font-bold">Ghost_Protocol</p>
                        <p className="text-[9px] text-green-400 font-bold uppercase">Ready</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3 opacity-80">
                      <div className="w-8 h-8 bg-slate-700 rounded flex items-center justify-center">
                        <User size={16} />
                      </div>
                      <div>
                        <p className="text-xs font-bold">Apex_Predator</p>
                        <p className="text-[9px] text-amber-500 font-bold uppercase font-mono">Customizing...</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 bg-slate-700 rounded ring-1 ring-amber-500 flex items-center justify-center">
                        <div className="w-full h-full bg-amber-500/20 flex items-center justify-center">
                           <User size={16} className="text-amber-500" />
                        </div>
                      </div>
                      <div>
                        <p className="text-xs font-bold text-amber-400">You (Leader)</p>
                        <p className="text-[9px] text-green-400 font-bold uppercase">Ready</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-slate-900/40 p-4 border-l-4 border-slate-700">
                  <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                    <Mic size={12} /> Voice Channel
                  </h3>
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)] animate-pulse"></div>
                    <span className="text-[11px] font-mono text-slate-300">AWS-US-EAST-1 // ACTIVE</span>
                  </div>
                </div>
              </aside>

              {/* Center Lobby Space */}
              <div className="flex-1 flex flex-col justify-end items-center pb-20">
                <div className="mb-8">
                  <input 
                    type="text" 
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    className="bg-black/40 border border-slate-800 text-amber-500 font-bold px-4 py-2 rounded text-center outline-none focus:border-amber-500 transition-colors"
                    placeholder="Enter Username"
                  />
                </div>
                <div className="bg-black/40 backdrop-blur-sm p-6 rounded-lg border border-slate-800 text-center">
                  <h2 className="text-5xl font-black uppercase tracking-tighter italic lg:text-7xl">Neon Protocol</h2>
                  <p className="text-amber-500 text-sm font-bold tracking-[0.3em] uppercase mt-2">Battle Royale: Season One</p>
                </div>
              </div>

              {/* Right Sidebar */}
              <aside className="w-72 flex flex-col space-y-4">
                <div className="bg-slate-900/60 p-5 rounded border border-slate-800">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
                      <Trophy size={14} className="text-amber-500" /> Ranked
                    </h3>
                    <span className="text-[10px] text-amber-500 font-mono">DIAMOND III</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mb-2">
                    <div className="w-[72%] h-full bg-gradient-to-r from-amber-600 to-amber-300 shadow-[0_0_8px_rgba(245,158,11,0.5)]"></div>
                  </div>
                  <div className="flex justify-between text-[9px] font-mono text-slate-500 uppercase">
                    <span>3,400 RP</span>
                    <span>Next: Elite</span>
                  </div>
                </div>

                <div className="bg-slate-900/60 p-5 rounded border border-slate-800 flex-1">
                  <h3 className="text-xs font-bold uppercase tracking-widest mb-3 flex items-center gap-2">
                    <Zap size={14} className="text-cyan-400" /> Events
                  </h3>
                  <div className="space-y-4 overflow-y-auto max-h-[300px]">
                    <div className="group cursor-pointer">
                      <div className="w-full h-24 bg-slate-800 mb-2 rounded overflow-hidden relative group-hover:ring-1 ring-amber-500 transition-all">
                        <div className="absolute inset-0 bg-gradient-to-tr from-cyan-900/40 to-transparent"></div>
                        <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1614064548237-096f735f344f?q=80&w=2070&auto=format&fit=crop')] bg-cover opacity-30"></div>
                        <p className="absolute bottom-2 left-2 text-[10px] font-black uppercase bg-cyan-500 px-1.5 py-0.5">Double XP</p>
                      </div>
                      <p className="text-[11px] font-bold">The Neon Uprising</p>
                      <p className="text-[9px] text-slate-400">Ends in 4d 12h</p>
                    </div>
                  </div>
                </div>
              </aside>
            </main>

            {/* Bottom Action Bar */}
            <footer className="h-32 bg-slate-900/90 border-t border-slate-800 px-8 flex items-center justify-between z-20">
              <div className="flex items-center space-x-6">
                <div className="flex flex-col">
                  <p className="text-[10px] font-bold text-slate-500 uppercase mb-1 tracking-widest">Selected Mode</p>
                  <div className="bg-slate-800 hover:bg-slate-700 px-4 py-3 border-l-2 border-amber-500 cursor-pointer transition-colors group">
                    <p className="text-lg font-black uppercase tracking-tight flex items-center gap-2">
                      Solo - Neon City <TrendingUp size={16} className="text-amber-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </p>
                    <p className="text-[10px] text-slate-400 uppercase font-mono">50 Players // Dynamic Zone</p>
                  </div>
                </div>
                <div className="h-12 w-[1px] bg-slate-700"></div>
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase mb-1 tracking-widest">Latency</p>
                  <p className="text-sm font-mono text-green-400">AWS-AUTO (24ms)</p>
                </div>
              </div>

              <button 
                onClick={handleDeploy}
                className="group relative h-20 w-80 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-3xl uppercase tracking-tighter transform skew-x-[-12deg] transition-all hover:scale-105 active:scale-95"
              >
                <div className="absolute inset-0 bg-white/20 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                <span className="inline-block skew-x-[12deg] flex items-center justify-center gap-2">
                  Deploy Now <Crosshair size={28} />
                </span>
              </button>

              <div className="hidden md:flex flex-col items-end">
                <p className="text-[10px] font-mono text-slate-500 mb-1 uppercase tracking-tighter">v1.0.4-LATEST</p>
                <div className="flex space-x-4">
                  <div className="text-right">
                    <p className="text-xs font-bold">1,402</p>
                    <p className="text-[9px] text-slate-500 uppercase">In Match</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold">~0.4s</p>
                    <p className="text-[9px] text-slate-500 uppercase">Queue</p>
                  </div>
                </div>
              </div>
            </footer>

            {/* Visual Accents */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500/5 blur-[120px] pointer-events-none"></div>
            <div className="absolute bottom-1/4 left-1/4 w-[500px] h-full bg-gradient-to-t from-amber-500/10 to-transparent clip-path-polygon opacity-20 pointer-events-none"></div>
            <div className="absolute bottom-0 left-0 w-96 h-96 bg-cyan-500/5 blur-[120px] pointer-events-none"></div>
          </motion.div>
        )}

        {view === 'game' && (
          <motion.div 
            key="game"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 bg-slate-950 relative"
          >
            <canvas 
              ref={canvasRef} 
              width={window.innerWidth} 
              height={window.innerHeight}
              className="w-full h-full cursor-crosshair"
            />
            
            {/* HUD Overlay */}
            <div className="absolute inset-0 pointer-events-none p-8 font-mono">
              {/* Health Box */}
              <div className="absolute bottom-8 left-8 w-64 bg-black/60 border border-slate-800 p-4">
                <div className="flex justify-between items-end mb-2">
                  <div className="flex items-center gap-2">
                    <Shield size={18} className="text-cyan-400" />
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Health Status</span>
                  </div>
                  <span className="text-2xl font-black">{Math.ceil(gameState?.players[gameClient.myId!]?.health || 0)}</span>
                </div>
                <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                  <motion.div 
                    initial={false}
                    animate={{ width: `${gameState?.players[gameClient.myId!]?.health || 0}%` }}
                    className={`h-full ${ (gameState?.players[gameClient.myId!]?.health || 0) > 30 ? 'bg-cyan-400' : 'bg-red-500'} shadow-[0_0_8px_rgba(34,211,238,0.5)]`}
                  />
                </div>
              </div>

              {/* Stats Box */}
              <div className="absolute top-8 right-8 flex gap-4">
                <div className="bg-black/60 border border-slate-800 px-4 py-2 flex items-center gap-3">
                  <Skull size={18} className="text-amber-500" />
                  <div>
                    <p className="text-[9px] text-slate-500 uppercase">Eliminations</p>
                    <p className="text-xl font-bold">{gameState?.players[gameClient.myId!]?.kills || 0}</p>
                  </div>
                </div>
                <div className="bg-black/60 border border-slate-800 px-4 py-2 flex items-center gap-3">
                  <Users size={18} className="text-slate-400" />
                  <div>
                    <p className="text-[9px] text-slate-500 uppercase">Remaining</p>
                    <p className="text-xl font-bold">{Object.keys(gameState?.players || {}).length}</p>
                  </div>
                </div>
              </div>

              {/* Zone Warning */}
              {gameState && gameState.zoneRadius < MAP_SIZE / 2 && (
                <div className="absolute top-24 left-1/2 -translate-x-1/2 text-center">
                  <div className="bg-red-500/10 border border-red-500/30 px-6 py-2 backdrop-blur-sm">
                    <p className="text-red-500 text-xs font-black uppercase tracking-[0.4em] flex items-center gap-2">
                      <Zap size={14} /> Zone Shrinking <Zap size={14} />
                    </p>
                  </div>
                </div>
              )}

              {/* Controls Hint */}
              <div className="absolute bottom-8 right-8 text-right text-[10px] text-slate-500 uppercase tracking-widest space-y-1">
                <p>Move: WASD / Arrows</p>
                <p>Shoot: Left Click</p>
                <p>Aim: Mouse</p>
              </div>

              {/* Kill Feed (Simplistic mockup) */}
              <div className="absolute top-8 left-8 space-y-2 opacity-60">
                <div className="flex items-center gap-2 bg-black/40 px-3 py-1 border-l-2 border-slate-700">
                  <span className="text-[10px] text-slate-300">SERVER: MATCH START</span>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {view === 'gameover' && (
          <motion.div 
            key="gameover"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex flex-col items-center justify-center bg-slate-950 text-slate-100 p-8"
          >
            <div className="w-full max-w-md bg-slate-900 border border-slate-800 p-10 text-center relative overflow-hidden">
               <div className="absolute top-0 left-0 w-full h-1 bg-red-500"></div>
               <Skull size={64} className="mx-auto mb-6 text-red-500" />
               <h2 className="text-5xl font-black uppercase tracking-tighter mb-2 italic">Eliminated</h2>
               <p className="text-slate-400 text-sm mb-8 uppercase tracking-widest">Better luck next time, operative.</p>
               
               <div className="grid grid-cols-2 gap-4 mb-8">
                  <div className="bg-slate-800 p-4 rounded border border-slate-700">
                    <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">Total Kills</p>
                    <p className="text-2xl font-black text-amber-500">{gameState?.players[gameClient.myId!]?.kills || 0}</p>
                  </div>
                  <div className="bg-slate-800 p-4 rounded border border-slate-700">
                    <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">Experience</p>
                    <p className="text-2xl font-black text-cyan-400">+120</p>
                  </div>
               </div>

               <button 
                 onClick={handleBackToLobby}
                 className="w-full py-4 bg-slate-100 text-slate-950 font-black uppercase tracking-widest hover:bg-white transition-all transform hover:scale-105"
               >
                 Return to Lobby
               </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
