(() => {
  "use strict";
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const scoreEl = document.getElementById("score");
  const bestEl = document.getElementById("best");
  const shieldsEl = document.getElementById("shields");
  const stateEl = document.getElementById("state");
  const overlay = document.getElementById("overlay");
  const titleEl = document.getElementById("overlay-title");
  const copyEl = document.getElementById("overlay-copy");
  const startBtn = document.getElementById("start");
  if (!ctx) return;

  const W = canvas.width, H = canvas.height;
  const BEST_KEY = "neonDriftBest";
  let best = 0;
  try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch (_) {}
  let running = false, paused = false, score = 0, shields = 3, frame = 0;
  let player, obstacles = [], orbs = [], particles = [];
  let keys = Object.create(null), lastTime = 0, spawnTimer = 0, orbTimer = 0;
  let animationId = 0, pointerActive = false;

  bestEl.textContent = format(best);
  function format(n) { return String(Math.floor(n)).padStart(6, "0"); }
  function updateHud() {
    scoreEl.textContent = format(score);
    shieldsEl.textContent = shields ? Array(shields).fill("◆").join(" ") : "—";
  }
  function reset() {
    score = 0; shields = 3; frame = 0; spawnTimer = 400; orbTimer = 1100;
    player = { x: W / 2, y: H - 78, w: 25, h: 32, speed: 6.3, invuln: 0 };
    obstacles = []; orbs = []; particles = [];
    updateHud();
  }
  function start() {
    cancelAnimationFrame(animationId);
    reset(); running = true; paused = false;
    overlay.classList.add("hidden"); stateEl.textContent = "RUNNING";
    lastTime = performance.now(); animationId = requestAnimationFrame(loop);
  }
  function finish() {
    running = false; paused = false; stateEl.textContent = "RUN ENDED";
    const finalScore = Math.floor(score);
    if (finalScore > best) {
      best = finalScore;
      try { localStorage.setItem(BEST_KEY, String(best)); } catch (_) {}
      bestEl.textContent = format(best);
    }
    titleEl.innerHTML = "GRID<br>BREACHED";
    copyEl.textContent = "You scored " + finalScore.toLocaleString() + ". Ready for another run?";
    startBtn.innerHTML = 'TRY AGAIN <span>↗</span>';
    overlay.classList.remove("hidden");
  }
  function togglePause() {
    if (!running) return;
    paused = !paused;
    stateEl.textContent = paused ? "PAUSED" : "RUNNING";
    if (paused) {
      titleEl.textContent = "PAUSED";
      copyEl.textContent = "The grid is frozen. Resume when ready.";
      startBtn.textContent = "RESUME";
      overlay.classList.remove("hidden");
    } else {
      overlay.classList.add("hidden");
      lastTime = performance.now();
      animationId = requestAnimationFrame(loop);
    }
  }
  startBtn.addEventListener("click", () => {
    if (running && paused) { togglePause(); return; }
    titleEl.innerHTML = "ENTER THE<br>GRID";
    startBtn.innerHTML = 'START RUN <span>↗</span>';
    start();
  });
  window.addEventListener("keydown", e => {
    const key = e.key.toLowerCase();
    if (["arrowleft","arrowright"," ","arrowup","arrowdown"].includes(key)) e.preventDefault();
    keys[key] = true;
    if (e.code === "Space" && running && !e.repeat) togglePause();
    if (!running && e.key === "Enter") startBtn.click();
  });
  window.addEventListener("keyup", e => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener("blur", () => { keys = Object.create(null); });

  function setPointerPosition(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    player.x = Math.max(25, Math.min(W - 25, (event.clientX - rect.left) * scaleX));
  }
  canvas.addEventListener("pointerdown", e => {
    if (!running || paused) return;
    pointerActive = true; canvas.setPointerCapture?.(e.pointerId); setPointerPosition(e);
  });
  canvas.addEventListener("pointermove", e => { if (pointerActive && running && !paused) setPointerPosition(e); });
  canvas.addEventListener("pointerup", () => { pointerActive = false; });
  canvas.addEventListener("pointercancel", () => { pointerActive = false; });

  function spawnObstacle() {
    const width = 55 + Math.random() * 85;
    const x = width / 2 + 12 + Math.random() * (W - width - 24);
    obstacles.push({ x, y: -35, w: width, h: 20 + Math.random() * 16, speed: 3.2 + Math.min(score / 850, 4) });
  }
  function spawnOrb() { orbs.push({ x: 35 + Math.random() * (W - 70), y: -20, r: 9, speed: 3.4 }); }
  function burst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) particles.push({ x, y, vx: (Math.random() - .5) * 5, vy: (Math.random() - .5) * 5, life: 25 + Math.random() * 15, color });
  }
  function hit(a, b) {
    return a.x - a.w / 2 < b.x + b.w / 2 && a.x + a.w / 2 > b.x - b.w / 2 &&
      a.y - a.h / 2 < b.y + b.h / 2 && a.y + a.h / 2 > b.y - b.h / 2;
  }
  function update(dt) {
    frame++;
    score += dt * .012;
    const left = keys.arrowleft || keys.a;
    const right = keys.arrowright || keys.d;
    if (left) player.x -= player.speed * dt / 16.67;
    if (right) player.x += player.speed * dt / 16.67;
    player.x = Math.max(25, Math.min(W - 25, player.x));
    if (player.invuln > 0) player.invuln -= dt;

    spawnTimer -= dt; orbTimer -= dt;
    if (spawnTimer <= 0) { spawnObstacle(); spawnTimer = Math.max(360, 850 - score * 1.7) * (.75 + Math.random() * .5); }
    if (orbTimer <= 0) { spawnOrb(); orbTimer = 1700 + Math.random() * 900; }

    obstacles.forEach(o => { o.y += o.speed * dt / 16.67; });
    orbs.forEach(o => { o.y += o.speed * dt / 16.67; });
    obstacles = obstacles.filter(o => o.y < H + 60);
    orbs = orbs.filter(o => o.y < H + 30);

    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      if (hit(player, o)) {
        obstacles.splice(i, 1);
        if (player.invuln <= 0) {
          shields--; player.invuln = 1250; burst(player.x, player.y, "#ff3d81", 22); updateHud();
          if (shields <= 0) { finish(); return; }
        }
      }
    }
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      if (Math.hypot(player.x - o.x, player.y - o.y) < 26) {
        orbs.splice(i, 1); score += 125; burst(o.x, o.y, "#4cf4ff", 15);
      }
    }
    particles.forEach(p => { p.x += p.vx; p.y += p.vy; p.life--; });
    particles = particles.filter(p => p.life > 0);
    updateHud();
  }
  function drawGrid() {
    ctx.fillStyle = "#070b17"; ctx.fillRect(0, 0, W, H);
    const horizon = 105;
    ctx.strokeStyle = "rgba(76,244,255,.12)"; ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 50) {
      ctx.beginPath(); ctx.moveTo(W / 2 + (x - W / 2) * .18, horizon); ctx.lineTo(x, H); ctx.stroke();
    }
    const offset = (frame * 2.3) % 35;
    for (let y = horizon; y < H; y += 35) {
      const yy = y + offset;
      ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(W, yy); ctx.stroke();
    }
    const glow = ctx.createRadialGradient(W / 2, H, 10, W / 2, H, 430);
    glow.addColorStop(0, "rgba(34,112,160,.14)"); glow.addColorStop(1, "rgba(7,11,23,0)");
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  }
  function draw() {
    drawGrid();
    obstacles.forEach(o => {
      ctx.save(); ctx.shadowBlur = 18; ctx.shadowColor = "#ff3d81";
      ctx.fillStyle = "#ff3d81"; ctx.fillRect(o.x - o.w / 2, o.y - o.h / 2, o.w, o.h);
      ctx.fillStyle = "#ffd0e0"; ctx.fillRect(o.x - o.w / 2 + 5, o.y - o.h / 2 + 4, o.w - 10, 2);
      ctx.restore();
    });
    orbs.forEach(o => {
      ctx.save(); ctx.shadowBlur = 22; ctx.shadowColor = "#4cf4ff"; ctx.fillStyle = "#4cf4ff";
      ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#d9ffff"; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    });
    particles.forEach(p => {
      ctx.globalAlpha = Math.max(0, p.life / 40); ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, 3, 3);
    });
    ctx.globalAlpha = 1;
    if (player && (player.invuln <= 0 || Math.floor(frame / 5) % 2 === 0)) {
      ctx.save(); ctx.translate(player.x, player.y); ctx.shadowBlur = 22; ctx.shadowColor = "#4cf4ff";
      ctx.fillStyle = "#4cf4ff"; ctx.beginPath(); ctx.moveTo(0, -23); ctx.lineTo(16, 17); ctx.lineTo(0, 10); ctx.lineTo(-16, 17); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#f3ffff"; ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(5, 8); ctx.lineTo(-5, 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ff3d81"; ctx.fillRect(-5, 17, 3, 8); ctx.fillRect(2, 17, 3, 8); ctx.restore();
    }
    ctx.fillStyle = "rgba(255,255,255,.28)"; ctx.font = "10px Orbitron"; ctx.fillText("SECTOR 07", 18, 25);
  }
  function loop(now) {
    if (!running || paused) return;
    const dt = Math.min(32, now - lastTime); lastTime = now;
    update(dt); draw();
    if (running) animationId = requestAnimationFrame(loop);
  }
  reset(); draw();
})();