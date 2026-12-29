(() => {
  "use strict";

  const STORAGE_KEY = "balloon_lift_challenge_records_v1";
  const PIXELS_PER_METER = 18;
  const MAX_HEARTS = 3;
  const MAX_FUEL = 100;
  const FLOOR_HEIGHT = 48;

  function getWallWidth() {
    return viewW < 640 ? 14 : 24;
  }

  // DOM references
  const stage = document.getElementById("stage");
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const hud = document.getElementById("hud");
  const hudAlt = document.getElementById("hudAlt");
  const hudScore = document.getElementById("hudScore");
  const hudBest = document.getElementById("hudBest");
  const fuelFill = document.getElementById("fuelFill");
  const fuelPct = document.getElementById("fuelPct");
  const hudHearts = document.getElementById("hudHearts");
  const muteBtn = document.getElementById("muteBtn");
  const muteIcon = document.getElementById("muteIcon");
  const pauseBtn = document.getElementById("pauseBtn");
  const pauseIcon = document.getElementById("pauseIcon");

  const comboBadge = document.getElementById("comboBadge");
  const milestoneBanner = document.getElementById("milestoneBanner");
  const windIndicator = document.getElementById("windIndicator");
  const windArrow = document.getElementById("windArrow");
  const windText = document.getElementById("windText");

  const touchControls = document.getElementById("touchControls");
  const btnLeft = document.getElementById("btnLeft");
  const btnRight = document.getElementById("btnRight");
  const btnLift = document.getElementById("btnLift");

  const startOverlay = document.getElementById("startOverlay");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const gameOverOverlay = document.getElementById("gameOverOverlay");

  const startBtn = document.getElementById("startBtn");
  const startBestLine = document.getElementById("startBestLine");
  const resumeBtn = document.getElementById("resumeBtn");
  const restartFromPauseBtn = document.getElementById("restartFromPauseBtn");
  const retryBtn = document.getElementById("retryBtn");

  const endReasonBadge = document.getElementById("endReasonBadge");
  const endTitle = document.getElementById("endTitle");
  const finalAlt = document.getElementById("finalAlt");
  const finalScore = document.getElementById("finalScore");
  const finalBestAlt = document.getElementById("finalBestAlt");
  const finalBestScore = document.getElementById("finalBestScore");
  const newRecordBanner = document.getElementById("newRecordBanner");

  // ---------- Sound FX (Web Audio API, zero external assets) ----------
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.burnerGain = null;
      this.burnerFilter = null;
      this.burnerActive = false;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.setupBurnerNoise();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    setupBurnerNoise() {
      const length = this.ctx.sampleRate * 1.2;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 340;
      filter.Q.value = 0.9;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.0001;

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start();

      this.burnerFilter = filter;
      this.burnerGain = gain;
      this.lastBurnerGain = 0.0001;
    }

    setBurner(active) {
      if (!this.ctx || !this.burnerGain) return;
      const now = this.ctx.currentTime;
      const target = active && !this.muted ? 0.09 : 0.0001;
      if (target !== this.lastBurnerGain) {
        this.burnerGain.gain.cancelScheduledValues(now);
        this.burnerGain.gain.setTargetAtTime(target, now, 0.055);
        this.burnerFilter.frequency.setTargetAtTime(active ? 420 : 240, now, 0.08);
        this.burnerActive = active;
        this.lastBurnerGain = target;
      }
    }

    tone(freq, endFreq, duration, type = "sine", volume = 0.12, delay = 0) {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    coin(combo) {
      const pitch = Math.min(1.65, 1 + (combo - 1) * 0.08);
      this.tone(587 * pitch, 880 * pitch, 0.12, "triangle", 0.11);
      this.tone(880 * pitch, 1175 * pitch, 0.14, "sine", 0.08, 0.055);
    }

    fuel() {
      this.tone(360, 520, 0.12, "sine", 0.1);
      this.tone(540, 760, 0.16, "triangle", 0.09, 0.07);
    }

    boost() {
      this.tone(280, 620, 0.24, "sine", 0.1);
      this.tone(420, 880, 0.28, "triangle", 0.08, 0.06);
    }

    milestone() {
      this.tone(523.25, 523.25, 0.14, "triangle", 0.11, 0);
      this.tone(659.25, 659.25, 0.14, "triangle", 0.11, 0.1);
      this.tone(783.99, 783.99, 0.22, "triangle", 0.12, 0.2);
      this.tone(1046.5, 1046.5, 0.34, "sine", 0.11, 0.3);
    }

    hit() {
      this.tone(190, 62, 0.26, "sawtooth", 0.13);
      this.tone(110, 48, 0.22, "square", 0.08, 0.03);
    }

    pop() {
      this.tone(260, 45, 0.36, "sawtooth", 0.15);
      this.tone(520, 120, 0.18, "triangle", 0.1, 0.04);
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.muted) this.setBurner(false);
      return this.muted;
    }
  }

  const sfx = new SoundFX();

  // ---------- Persistence ----------
  function loadRecords() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { bestAlt: 0, bestScore: 0 };
      const parsed = JSON.parse(raw);
      return {
        bestAlt: Math.max(0, Number(parsed.bestAlt) || 0),
        bestScore: Math.max(0, Number(parsed.bestScore) || 0),
      };
    } catch {
      return { bestAlt: 0, bestScore: 0 };
    }
  }

  function saveRecords(bestAlt, bestScore) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ bestAlt, bestScore }));
    } catch {
      // Ignore storage quota errors
    }
  }

  let records = loadRecords();

  // ---------- Viewport & Sizing ----------
  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    const rect = stage.getBoundingClientRect();
    viewW = Math.max(320, Math.round(rect.width));
    viewH = Math.max(420, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    canvas.style.width = `${viewW}px`;
    canvas.style.height = `${viewH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (balloon && balloon.radius) {
      const wallW = getWallWidth();
      balloon.x = clamp(
        balloon.x || viewW / 2,
        wallW + balloon.radius + 2,
        viewW - wallW - balloon.radius - 2
      );
    }
  }

  window.addEventListener("resize", resize);

  // ---------- Color helpers for dynamic sky ----------
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function lerpColor(c1, c2, t) {
    const r = Math.round(lerp(c1[0], c2[0], t));
    const g = Math.round(lerp(c1[1], c2[1], t));
    const b = Math.round(lerp(c1[2], c2[2], t));
    return `rgb(${r}, ${g}, ${b})`;
  }

  // Sky palettes keyed by altitude (meters)
  const SKY_STOPS = [
    { alt: 0,   top: [44, 146, 255], mid: [108, 208, 255], bot: [255, 240, 198] }, // Vibrant sunny horizon
    { alt: 140, top: [36, 108, 224], mid: [96, 182, 248],  bot: [198, 238, 255] }, // High azure
    { alt: 300, top: [88, 76, 184],  mid: [224, 118, 174], bot: [255, 204, 132] }, // Golden dusk
    { alt: 480, top: [32, 40, 104],  mid: [78, 78, 158],   bot: [176, 128, 178] }, // Twilight
    { alt: 680, top: [11, 18, 42],   mid: [22, 36, 78],    bot: [46, 68, 118] },   // Stratosphere
  ];

  function getSkyColors(alt) {
    let i = 0;
    while (i < SKY_STOPS.length - 1 && alt > SKY_STOPS[i + 1].alt) i++;
    const a = SKY_STOPS[i];
    const b = SKY_STOPS[Math.min(i + 1, SKY_STOPS.length - 1)];
    const span = Math.max(1, b.alt - a.alt);
    const t = clamp((alt - a.alt) / span, 0, 1);
    return {
      top: lerpColor(a.top, b.top, t),
      mid: lerpColor(a.mid, b.mid, t),
      bot: lerpColor(a.bot, b.bot, t),
      nightAlpha: clamp((alt - 260) / 260, 0, 1),
    };
  }

  // ---------- Game State ----------
  const MODE = {
    START: "start",
    PLAYING: "playing",
    PAUSED: "paused",
    GAMEOVER: "gameover",
  };

  let mode = MODE.START;
  let lastTime = 0;
  let elapsed = 0;
  let shakeTime = 0;
  let shakeMag = 0;

  let score = 0;
  let alt = 0;
  let maxAlt = 0;
  let prevBestAlt = records.bestAlt;
  let passedRecordLine = false;
  let nextMilestone = 100;
  let milestoneTimer = 0;

  let combo = 0;
  let comboTimer = 0;

  let wind = 0; // px/s^2 horizontal push
  let windTarget = 0;
  let windTimer = 6;

  // Camera worldY at bottom of screen is 0 at ground
  // World coordinate system: ground surface is worldY = 0; going UP decreases worldY
  let cameraY = 0; // worldY corresponding to top edge of screen

  const balloon = {
    x: 0,
    y: -140, // worldY
    vx: 0,
    vy: 0,
    radius: 30,
    tilt: 0,
    squash: 0,
    fuel: MAX_FUEL,
    hearts: MAX_HEARTS,
    invuln: 0,
    firing: false,
    boostTimer: 0,
    hasLaunched: false,
  };

  // World entities
  let clouds = [];
  let stars = [];
  let coins = [];
  let fuels = [];
  let updrafts = [];
  let hazards = []; // crows, pins, storms
  let particles = [];
  let popups = [];
  let windStreaks = [];

  let highestCoinY = -200;
  let highestFuelY = -220;
  let highestHazardY = -420;
  let highestUpdraftY = -480;
  let highestCloudY = 0;

  // Input state
  const keys = {
    left: false,
    right: false,
    lift: false,
  };

  const pointer = {
    active: false,
    id: null,
    x: 0,
  };

  const touchBtns = {
    left: false,
    right: false,
    lift: false,
  };

  // ---------- Entity Creation ----------
  function initBackdrop() {
    stars = [];
    for (let i = 0; i < 110; i++) {
      stars.push({
        nx: Math.random(),
        ny: Math.random() * 0.88,
        r: Math.random() * 1.9 + 0.6,
        twinkle: Math.random() * Math.PI * 2,
        speed: Math.random() * 2.1 + 0.7,
      });
    }

    windStreaks = [];
    for (let i = 0; i < 24; i++) {
      windStreaks.push({
        x: Math.random() * viewW,
        y: Math.random() * viewH,
        len: 28 + Math.random() * 52,
        alpha: 0.14 + Math.random() * 0.25,
        speed: 0.7 + Math.random() * 0.7,
      });
    }

    clouds = [];
    highestCloudY = 80;
    while (highestCloudY > -viewH - 400) {
      spawnCloud(highestCloudY - (110 + Math.random() * 140));
    }
  }

  function spawnCloud(worldY) {
    const scale = 0.65 + Math.random() * 1.05;
    clouds.push({
      x: Math.random() * (viewW + 240) - 120,
      y: worldY,
      scale,
      speed: (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 18),
      alpha: 0.42 + Math.random() * 0.36,
      puffs: 3 + Math.floor(Math.random() * 3),
    });
    highestCloudY = Math.min(highestCloudY, worldY);
  }

  function spawnCoinArc(baseY) {
    const patterns = ["line", "arc", "zig"];
    const pat = patterns[Math.floor(Math.random() * patterns.length)];
    const count = 3 + Math.floor(Math.random() * 3);
    const wallW = getWallWidth();
    const margin = Math.max(wallW + 46, viewW * 0.14);
    const centerX = margin + Math.random() * Math.max(60, viewW - margin * 2);
    const arcDir = Math.random() < 0.5 ? 1 : -1;

    for (let i = 0; i < count; i++) {
      let cx = centerX;
      let cy = baseY - i * 44;
      if (pat === "arc") {
        cx += Math.sin((i / (count - 1)) * Math.PI) * 72 * arcDir;
      } else if (pat === "zig") {
        cx += (i % 2 === 0 ? -1 : 1) * 38;
      }
      cx = clamp(cx, wallW + 26, viewW - wallW - 26);
      coins.push({
        x: cx,
        y: cy,
        r: 13,
        bob: Math.random() * Math.PI * 2,
        collected: false,
      });
    }
    highestCoinY = baseY - count * 44;
  }

  function spawnFuel(worldY) {
    const wallW = getWallWidth();
    const margin = Math.max(wallW + 40, viewW * 0.12);
    const x = margin + Math.random() * Math.max(60, viewW - margin * 2);
    fuels.push({
      x,
      y: worldY,
      r: 17,
      bob: Math.random() * Math.PI * 2,
      collected: false,
    });
    highestFuelY = worldY;
  }

  function spawnUpdraft(worldY) {
    const wallW = getWallWidth();
    const margin = Math.max(wallW + 70, viewW * 0.16);
    const x = margin + Math.random() * Math.max(60, viewW - margin * 2);
    updrafts.push({
      x,
      y: worldY,
      w: 94,
      h: 28,
      phase: Math.random() * Math.PI * 2,
      triggered: false,
    });
    highestUpdraftY = worldY;
  }

  function spawnHazard(worldY) {
    const currentAlt = Math.max(0, -worldY / PIXELS_PER_METER);
    const roll = Math.random();
    let type = "pin";
    if (currentAlt > 40 && roll < 0.38) {
      type = "crow";
    } else if (currentAlt > 85 && roll < 0.68) {
      type = "storm";
    } else {
      type = "pin";
    }

    const wallW = getWallWidth();
    const margin = Math.max(wallW + 48, 68);
    const x = margin + Math.random() * Math.max(60, viewW - margin * 2);

    if (type === "pin") {
      hazards.push({
        type: "pin",
        x,
        y: worldY,
        r: 19,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() < 0.5 ? -1 : 1) * (1.1 + Math.random() * 1.4),
        driftAmp: currentAlt > 90 ? 45 + Math.random() * 65 : 0,
        driftSpeed: 0.9 + Math.random() * 0.8,
        originX: x,
        phase: Math.random() * Math.PI * 2,
        hit: false,
      });
    } else if (type === "crow") {
      const dir = Math.random() < 0.5 ? 1 : -1;
      const speed = 95 + Math.min(130, currentAlt * 0.25) + Math.random() * 45;
      hazards.push({
        type: "crow",
        x: dir === 1 ? -40 : viewW + 40,
        y: worldY,
        vx: dir * speed,
        r: 17,
        wing: Math.random() * Math.PI * 2,
        hit: false,
      });
    } else if (type === "storm") {
      hazards.push({
        type: "storm",
        x,
        y: worldY,
        w: 112,
        h: 48,
        r: 36,
        zapTimer: Math.random() * 2.5,
        zapping: false,
        warn: false,
        hit: false,
      });
    }

    highestHazardY = worldY;
  }

  function populateAhead() {
    const targetTop = cameraY - 520;

    while (highestCloudY > targetTop - 200) {
      spawnCloud(highestCloudY - (120 + Math.random() * 150));
    }

    while (highestCoinY > targetTop) {
      const gap = 220 + Math.random() * 160;
      spawnCoinArc(highestCoinY - gap);
    }

    while (highestFuelY > targetTop) {
      // Generous early spacing; slightly tighter challenge later while staying fair
      const altFactor = Math.min(120, alt * 0.18);
      const gap = 285 + Math.random() * 120 + altFactor;
      spawnFuel(highestFuelY - gap);
    }

    while (highestUpdraftY > targetTop) {
      const gap = 520 + Math.random() * 280;
      spawnUpdraft(highestUpdraftY - gap);
    }

    while (highestHazardY > targetTop) {
      const currAlt = Math.max(0, -highestHazardY / PIXELS_PER_METER);
      const minGap = Math.max(115, 250 - currAlt * 0.28);
      const gap = minGap + Math.random() * 95;
      spawnHazard(highestHazardY - gap);
    }
  }

  // ---------- Particles & Floating Text ----------
  function addParticle(x, y, vx, vy, r, color, life, gravity = 0) {
    particles.push({ x, y, vx, vy, r, color, life, maxLife: life, gravity });
  }

  function addPopup(x, y, text, color = "#ffffff", size = 18) {
    popups.push({ x, y, text, color, size, life: 0.9, maxLife: 0.9 });
  }

  function spawnBurst(x, y, color, count = 12, speed = 170) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const sp = speed * (0.45 + Math.random() * 0.75);
      addParticle(
        x,
        y,
        Math.cos(a) * sp,
        Math.sin(a) * sp,
        3 + Math.random() * 3.5,
        color,
        0.45 + Math.random() * 0.3,
        160
      );
    }
  }

  function triggerShake(magnitude, duration) {
    shakeMag = Math.max(shakeMag, magnitude);
    shakeTime = Math.max(shakeTime, duration);
  }

  // ---------- Reset & Flow ----------
  function resetWorld() {
    score = 0;
    alt = 0;
    maxAlt = 0;
    prevBestAlt = records.bestAlt;
    passedRecordLine = false;
    nextMilestone = 100;
    milestoneTimer = 0;
    combo = 0;
    comboTimer = 0;
    wind = 0;
    windTarget = 0;
    windTimer = 7;

    balloon.x = viewW / 2;
    balloon.y = -112;
    balloon.vx = 0;
    balloon.vy = 0;
    balloon.tilt = 0;
    balloon.squash = 0;
    balloon.fuel = MAX_FUEL;
    balloon.hearts = MAX_HEARTS;
    balloon.invuln = 0;
    balloon.firing = false;
    balloon.boostTimer = 0;
    balloon.hasLaunched = false;

    cameraY = -viewH + 64;

    coins = [];
    fuels = [];
    updrafts = [];
    hazards = [];
    particles = [];
    popups = [];

    highestCoinY = -220;
    highestFuelY = -360;
    highestUpdraftY = -520;
    highestHazardY = -430;

    initBackdrop();
    populateAhead();
    updateHUD();
    updateStartBest();
  }

  function updateStartBest() {
    startBestLine.innerHTML = `Best Altitude: <strong>${records.bestAlt}m</strong> &nbsp;•&nbsp; Best Score: <strong>${records.bestScore}</strong>`;
  }

  function startGame() {
    sfx.unlock();
    resetWorld();
    mode = MODE.PLAYING;
    startOverlay.hidden = true;
    pauseOverlay.hidden = true;
    gameOverOverlay.hidden = true;
    hud.hidden = false;
    windIndicator.hidden = false;
    touchControls.hidden = false;
    milestoneBanner.hidden = true;
    comboBadge.hidden = true;
  }

  function togglePause() {
    if (mode === MODE.PLAYING) {
      mode = MODE.PAUSED;
      sfx.setBurner(false);
      pauseOverlay.hidden = false;
      pauseIcon.textContent = "▶";
    } else if (mode === MODE.PAUSED) {
      mode = MODE.PLAYING;
      pauseOverlay.hidden = true;
      pauseIcon.textContent = "⏸";
      lastTime = performance.now();
    }
  }

  function endGame(reason) {
    mode = MODE.GAMEOVER;
    sfx.setBurner(false);
    sfx.pop();
    triggerShake(10, 0.35);

    const isNewAlt = maxAlt > records.bestAlt;
    if (maxAlt > records.bestAlt) records.bestAlt = maxAlt;
    if (score > records.bestScore) records.bestScore = score;
    saveRecords(records.bestAlt, records.bestScore);

    hud.hidden = true;
    windIndicator.hidden = true;
    touchControls.hidden = true;
    comboBadge.hidden = true;
    pauseOverlay.hidden = true;

    const reasonMap = {
      popped: { badge: "BALLOON POPPED", title: "Too Many Hazards!" },
      fuel: { badge: "OUT OF FUEL", title: "Burner Ran Dry!" },
      grounded: { badge: "GROUNDED", title: "Soft Landing" },
    };
    const info = reasonMap[reason] || reasonMap.grounded;
    endReasonBadge.textContent = info.badge;
    endTitle.textContent = info.title;

    finalAlt.textContent = `${maxAlt}m`;
    finalScore.textContent = `${score}`;
    finalBestAlt.textContent = `${records.bestAlt}m`;
    finalBestScore.textContent = `${records.bestScore}`;
    newRecordBanner.hidden = !isNewAlt || maxAlt <= 0;

    updateStartBest();
    gameOverOverlay.hidden = false;
  }

  function showMilestone(text) {
    milestoneBanner.textContent = text;
    milestoneBanner.hidden = true;
    void milestoneBanner.offsetWidth;
    milestoneBanner.hidden = false;
    milestoneTimer = 1.65;
  }

  function damageBalloon(sourceX, sourceY) {
    if (balloon.invuln > 0) return;
    balloon.hearts -= 1;
    balloon.invuln = 1.55;
    combo = 0;
    comboTimer = 0;

    // Knockback away from hazard
    const dx = balloon.x - sourceX;
    const dy = balloon.y - sourceY;
    const dist = Math.hypot(dx, dy) || 1;
    balloon.vx += (dx / dist) * 210;
    balloon.vy = Math.min(balloon.vy, -80) + (dy / dist) * 90;
    balloon.squash = 0.25;

    triggerShake(9, 0.28);
    spawnBurst(balloon.x, balloon.y, "#ff6b4a", 16, 220);
    spawnBurst(balloon.x, balloon.y, "#ffffff", 8, 160);
    addPopup(balloon.x, balloon.y - 40, "-1 SHIELD", "#ff4d4f", 18);

    if (balloon.hearts <= 0) {
      endGame("popped");
    } else {
      sfx.hit();
    }
    updateHUD();
  }

  // ---------- HUD ----------
  function updateHUD() {
    hudAlt.textContent = `${maxAlt}m`;
    hudScore.textContent = `${score}`;
    hudBest.textContent = `${Math.max(records.bestAlt, maxAlt)}m`;

    const pct = clamp(Math.round((balloon.fuel / MAX_FUEL) * 100), 0, 100);
    fuelFill.style.width = `${pct}%`;
    fuelFill.classList.toggle("low", pct <= 25);
    fuelPct.textContent = `${pct}%`;

    const heartsEls = hudHearts.querySelectorAll(".heart");
    heartsEls.forEach((el, idx) => {
      el.classList.toggle("lost", idx >= balloon.hearts);
    });

    if (combo >= 2 && comboTimer > 0) {
      comboBadge.textContent = `x${combo} COMBO`;
      comboBadge.hidden = false;
    } else {
      comboBadge.hidden = true;
    }

    const strength = Math.abs(wind);
    if (strength < 12) {
      windText.textContent = "CALM";
      windArrow.style.transform = "scale(0.85)";
      windArrow.style.opacity = "0.4";
    } else {
      const gustLabel = strength > 90 ? "GUST" : "BREEZE";
      windText.textContent = `${gustLabel} ${Math.round(strength / 10)}`;
      windArrow.style.opacity = "1";
      windArrow.style.transform = wind > 0 ? "rotate(0deg)" : "rotate(180deg)";
    }
  }

  // ---------- Input Handling ----------
  window.addEventListener("keydown", (e) => {
    const code = e.code;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
      e.preventDefault();
    }

    if (mode === MODE.START && (code === "Space" || code === "Enter")) {
      startGame();
      return;
    }
    if (mode === MODE.GAMEOVER && (code === "Space" || code === "Enter")) {
      startGame();
      return;
    }
    if (code === "KeyP" || code === "Escape") {
      if (mode === MODE.PLAYING || mode === MODE.PAUSED) {
        togglePause();
      }
      return;
    }

    if (code === "ArrowLeft" || code === "KeyA") keys.left = true;
    if (code === "ArrowRight" || code === "KeyD") keys.right = true;
    if (code === "Space" || code === "ArrowUp" || code === "KeyW") {
      keys.lift = true;
      sfx.unlock();
    }
  });

  window.addEventListener("keyup", (e) => {
    const code = e.code;
    if (code === "ArrowLeft" || code === "KeyA") keys.left = false;
    if (code === "ArrowRight" || code === "KeyD") keys.right = false;
    if (code === "Space" || code === "ArrowUp" || code === "KeyW") keys.lift = false;
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (mode !== MODE.PLAYING) return;
    sfx.unlock();
    pointer.active = true;
    pointer.id = e.pointerId;
    pointer.x = e.clientX;
    canvas.setPointerCapture?.(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (pointer.active && e.pointerId === pointer.id) {
      pointer.x = e.clientX;
    }
  });

  function releasePointer(e) {
    if (pointer.active && (e.pointerId === pointer.id || e.pointerId === undefined)) {
      pointer.active = false;
      pointer.id = null;
    }
  }
  canvas.addEventListener("pointerup", releasePointer);
  canvas.addEventListener("pointercancel", releasePointer);
  canvas.addEventListener("pointerleave", releasePointer);

  // Touch control buttons
  function bindTouchButton(el, prop) {
    const down = (e) => {
      e.preventDefault();
      sfx.unlock();
      touchBtns[prop] = true;
      el.classList.add("active");
    };
    const up = (e) => {
      e.preventDefault();
      touchBtns[prop] = false;
      el.classList.remove("active");
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", up);
  }
  bindTouchButton(btnLeft, "left");
  bindTouchButton(btnRight, "right");
  bindTouchButton(btnLift, "lift");

  // UI Buttons
  startBtn.addEventListener("click", startGame);
  retryBtn.addEventListener("click", startGame);
  resumeBtn.addEventListener("click", togglePause);
  restartFromPauseBtn.addEventListener("click", startGame);
  pauseBtn.addEventListener("click", togglePause);
  muteBtn.addEventListener("click", () => {
    sfx.unlock();
    const muted = sfx.toggleMute();
    muteIcon.textContent = muted ? "🔇" : "🔊";
  });

  // Pause automatically if tab loses focus while playing
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && mode === MODE.PLAYING) {
      togglePause();
    }
  });

  // ---------- Update Loop ----------
  function update(dt) {
    elapsed += dt;

    // Screen shake decay
    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
      if (shakeTime === 0) shakeMag = 0;
    }

    // Idle animation on start / gameover
    if (mode === MODE.START) {
      balloon.x = viewW / 2 + Math.sin(elapsed * 0.7) * 14;
      balloon.y = -132 + Math.sin(elapsed * 1.9) * 11;
      balloon.tilt = Math.sin(elapsed * 1.2) * 0.05;
      balloon.firing = Math.sin(elapsed * 2.5) > 0.45;
      if (balloon.firing && Math.random() < 0.45) {
        addParticle(
          balloon.x + (Math.random() - 0.5) * 8,
          balloon.y + 38,
          (Math.random() - 0.5) * 28,
          45 + Math.random() * 55,
          4 + Math.random() * 3,
          Math.random() < 0.5 ? "#ffb703" : "#fb8500",
          0.26
        );
      }
      cameraY = -viewH + 64;
      updateClouds(dt);
      updateParticles(dt);
      return;
    }

    if (mode !== MODE.PLAYING) {
      updateClouds(dt);
      updateParticles(dt);
      return;
    }

    // Milestone toast hide timer
    if (milestoneTimer > 0) {
      milestoneTimer -= dt;
      if (milestoneTimer <= 0) milestoneBanner.hidden = true;
    }

    // Combo decay
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 0;
    }

    if (balloon.invuln > 0) balloon.invuln = Math.max(0, balloon.invuln - dt);
    if (balloon.boostTimer > 0) balloon.boostTimer = Math.max(0, balloon.boostTimer - dt);
    balloon.squash *= Math.pow(0.001, dt);

    // Wind shifts gradually at higher altitudes
    windTimer -= dt;
    if (windTimer <= 0) {
      if (alt < 25) {
        windTarget = 0;
      } else {
        const maxWind = Math.min(135, 30 + alt * 0.22);
        windTarget = (Math.random() * 2 - 1) * maxWind;
      }
      windTimer = 5.5 + Math.random() * 5;
    }
    wind = lerp(wind, windTarget, Math.min(1, dt * 0.65));

    // Read controls
    let steer = 0;
    if (keys.left || touchBtns.left) steer -= 1;
    if (keys.right || touchBtns.right) steer += 1;

    if (pointer.active && steer === 0) {
      const diff = pointer.x - balloon.x;
      if (Math.abs(diff) > 10) {
        steer = clamp(diff / 90, -1, 1);
      }
    }

    const wantsLift = keys.lift || touchBtns.lift || pointer.active;
    const canFire = wantsLift && balloon.fuel > 0;
    balloon.firing = canFire;
    sfx.setBurner(canFire);

    // Vertical physics
    const gravity = 250; // px/s^2 downward
    const liftThrust = 580; // px/s^2 upward
    const boostThrust = balloon.boostTimer > 0 ? 520 : 0;

    if (canFire) {
      balloon.vy -= (liftThrust - gravity) * dt;
      balloon.fuel = Math.max(0, balloon.fuel - 16.5 * dt);
      balloon.squash = Math.max(balloon.squash, 0.06);
      if (Math.random() < 0.85) {
        addParticle(
          balloon.x + (Math.random() - 0.5) * 10,
          balloon.y + 39,
          balloon.vx * 0.15 + (Math.random() - 0.5) * 44,
          75 + Math.random() * 90,
          4.5 + Math.random() * 4.5,
          Math.random() < 0.45 ? "#ffe066" : "#ff6b35",
          0.26 + Math.random() * 0.18
        );
      }
    } else {
      balloon.vy += gravity * dt;
      // Tiny passive regeneration slows harsh starvation while drifting down
      if (balloon.fuel < MAX_FUEL && balloon.hasLaunched) {
        balloon.fuel = Math.min(MAX_FUEL, balloon.fuel + 1.1 * dt);
      }
    }

    if (boostThrust > 0) {
      balloon.vy -= boostThrust * dt;
      if (Math.random() < 0.7) {
        addParticle(
          balloon.x + (Math.random() - 0.5) * 42,
          balloon.y + 42,
          (Math.random() - 0.5) * 30,
          120 + Math.random() * 80,
          3.5 + Math.random() * 3,
          "#90e0ef",
          0.35
        );
      }
    }

    // Clamp vertical speeds & air drag
    balloon.vy *= Math.pow(0.55, dt);
    balloon.vy = clamp(balloon.vy, -340, 290);

    // Horizontal physics
    const steerAccel = 720;
    balloon.vx += steer * steerAccel * dt;
    balloon.vx += wind * dt;
    balloon.vx *= Math.pow(0.08, dt);
    balloon.vx = clamp(balloon.vx, -360, 360);

    balloon.x += balloon.vx * dt;
    balloon.y += balloon.vy * dt;

    // Gentle side walls bounce (matched exactly to rendered arena walls)
    const wallW = getWallWidth();
    const leftBound = wallW + balloon.radius + 2;
    const rightBound = viewW - wallW - balloon.radius - 2;
    if (balloon.x < leftBound) {
      balloon.x = leftBound;
      if (balloon.vx < -45) spawnBurst(wallW + 2, balloon.y, "#ffffff", 5, 85);
      balloon.vx = Math.abs(balloon.vx) * 0.48;
    } else if (balloon.x > rightBound) {
      balloon.x = rightBound;
      if (balloon.vx > 45) spawnBurst(viewW - wallW - 2, balloon.y, "#ffffff", 5, 85);
      balloon.vx = -Math.abs(balloon.vx) * 0.48;
    }

    // Tilt smoothly with horizontal velocity
    balloon.tilt = lerp(balloon.tilt, clamp(balloon.vx / 480, -0.24, 0.24), Math.min(1, dt * 8));

    // Ground collision (basket bottom rests flush on wooden launch pad at worldY = -18)
    const groundBalloonY = -82;
    if (balloon.y > groundBalloonY) {
      balloon.y = groundBalloonY;
      if (balloon.vy > 0) balloon.vy = 0;

      if (balloon.hasLaunched && maxAlt >= 12) {
        endGame(balloon.fuel <= 0.5 ? "fuel" : "grounded");
        return;
      }
    }

    // Track altitude & score
    alt = Math.max(0, Math.round((-balloon.y - 82) / PIXELS_PER_METER));
    if (alt >= 5) balloon.hasLaunched = true;

    if (alt > maxAlt) {
      const gained = alt - maxAlt;
      maxAlt = alt;
      score += gained;
    }

    // Check personal record line crossing
    if (!passedRecordLine && prevBestAlt >= 15 && maxAlt > prevBestAlt) {
      passedRecordLine = true;
      showMilestone(`NEW RECORD ${maxAlt}m!`);
      sfx.milestone();
      spawnBurst(balloon.x, balloon.y, "#ffd166", 20, 230);
    }

    // Altitude milestones every 100m
    if (maxAlt >= nextMilestone) {
      showMilestone(`${nextMilestone}m REACHED!`);
      score += 100;
      sfx.milestone();
      spawnBurst(balloon.x, balloon.y - 10, "#ffe28a", 18, 220);
      nextMilestone += 100;
    }

    // Smooth camera follows balloon upward (and tracks downward safely back to ground)
    const desiredCamY = Math.min(-viewH + 64, balloon.y - viewH * 0.52);
    cameraY = lerp(cameraY, desiredCamY, Math.min(1, dt * 5.2));

    // Fall off bottom if camera already climbed high and player ran dry
    if (balloon.y - cameraY > viewH + 70 && balloon.hasLaunched) {
      endGame(balloon.fuel <= 0.5 ? "fuel" : "grounded");
      return;
    }

    // Spawn new content ahead
    populateAhead();

    // Update clouds & wind streaks
    updateClouds(dt);
    updateWindStreaks(dt);

    // Update coins
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.bob += dt * 3.4;
      if (!c.collected) {
        const cy = c.y + Math.sin(c.bob) * 5;
        if (Math.hypot(balloon.x - c.x, balloon.y - cy) < balloon.radius + c.r + 8) {
          c.collected = true;
          combo += 1;
          comboTimer = 3.2;
          const pts = 15 * Math.min(5, 1 + Math.floor((combo - 1) / 3));
          score += pts;
          sfx.coin(combo);
          spawnBurst(c.x, cy, "#ffd166", 10, 140);
          addPopup(c.x, cy - 10, `+${pts}`, "#ffe066", 16);
        }
      }
      if (c.collected || c.y > cameraY + viewH + 120) {
        coins.splice(i, 1);
      }
    }

    // Update fuel canisters
    for (let i = fuels.length - 1; i >= 0; i--) {
      const f = fuels[i];
      f.bob += dt * 2.8;
      if (!f.collected) {
        const fy = f.y + Math.sin(f.bob) * 6;
        if (Math.hypot(balloon.x - f.x, balloon.y - fy) < balloon.radius + f.r + 10) {
          f.collected = true;
          const before = balloon.fuel;
          balloon.fuel = Math.min(MAX_FUEL, balloon.fuel + 36);
          const added = Math.round(balloon.fuel - before);
          score += 25;
          sfx.fuel();
          spawnBurst(f.x, fy, "#26c485", 12, 165);
          addPopup(f.x, fy - 12, added > 0 ? `+${added}% FUEL` : "FULL TANK!", "#52e3a8", 16);
        }
      }
      if (f.collected || f.y > cameraY + viewH + 120) {
        fuels.splice(i, 1);
      }
    }

    // Update thermal updraft rings
    for (let i = updrafts.length - 1; i >= 0; i--) {
      const u = updrafts[i];
      u.phase += dt * 3.8;
      if (!u.triggered) {
        const insideX = Math.abs(balloon.x - u.x) < u.w * 0.56;
        const insideY = Math.abs(balloon.y - u.y) < u.h + 24;
        if (insideX && insideY) {
          u.triggered = true;
          balloon.boostTimer = 0.72;
          balloon.vy = Math.min(balloon.vy - 180, -320);
          balloon.fuel = Math.min(MAX_FUEL, balloon.fuel + 10);
          score += 50;
          sfx.boost();
          spawnBurst(u.x, u.y, "#72efdd", 18, 210);
          addPopup(u.x, u.y - 24, "UPDRAFT! +50", "#b8f2ff", 18);
        }
      }
      if (u.y > cameraY + viewH + 160) {
        updrafts.splice(i, 1);
      }
    }

    // Update hazards
    for (let i = hazards.length - 1; i >= 0; i--) {
      const h = hazards[i];
      if (h.type === "pin") {
        h.angle += h.spin * dt;
        if (h.driftAmp > 0) {
          const wallW = getWallWidth();
          h.phase += h.driftSpeed * dt;
          h.x = clamp(h.originX + Math.sin(h.phase) * h.driftAmp, wallW + 26, viewW - wallW - 26);
        }
        if (!h.hit && Math.hypot(balloon.x - h.x, balloon.y - h.y) < balloon.radius * 0.84 + h.r * 0.82) {
          h.hit = true;
          damageBalloon(h.x, h.y);
        }
      } else if (h.type === "crow") {
        h.wing += dt * 13;
        h.x += h.vx * dt;
        if (h.x < -70) h.vx = Math.abs(h.vx);
        if (h.x > viewW + 70) h.vx = -Math.abs(h.vx);

        if (!h.hit && Math.hypot(balloon.x - h.x, balloon.y - h.y) < balloon.radius * 0.84 + h.r * 0.75) {
          h.hit = true;
          damageBalloon(h.x, h.y);
        }
      } else if (h.type === "storm") {
        h.zapTimer = (h.zapTimer + dt) % 3.6;
        h.warn = h.zapTimer > 2.0 && h.zapTimer <= 2.65;
        h.zapping = h.zapTimer > 2.65 && h.zapTimer <= 3.1;

        const cloudHit = Math.hypot((balloon.x - h.x) * 0.75, balloon.y - h.y) < balloon.radius * 0.75 + 28;
        const boltHit = h.zapping && Math.abs(balloon.x - h.x) < 26 && balloon.y > h.y && balloon.y < h.y + 125;
        if (!h.hit && (cloudHit || boltHit)) {
          h.hit = true;
          damageBalloon(h.x, h.y + (boltHit ? 40 : 0));
        }
      }

      if (h.y > cameraY + viewH + 180) {
        hazards.splice(i, 1);
      }
    }

    // Update particles & floating popups
    updateParticles(dt);
    updateHUD();
  }

  function updateClouds(dt) {
    for (let i = clouds.length - 1; i >= 0; i--) {
      const c = clouds[i];
      c.x += (c.speed + wind * 0.25) * dt;
      if (c.x < -190) c.x = viewW + 170;
      if (c.x > viewW + 190) c.x = -170;
      if (c.y > cameraY + viewH + 220) {
        clouds.splice(i, 1);
      }
    }
  }

  function updateWindStreaks(dt) {
    const dir = wind >= 0 ? 1 : -1;
    const speed = Math.abs(wind) * 2.2;
    for (const s of windStreaks) {
      s.x += dir * speed * s.speed * dt;
      if (s.x > viewW + 80) {
        s.x = -80;
        s.y = Math.random() * viewH;
      } else if (s.x < -80) {
        s.x = viewW + 80;
        s.y = Math.random() * viewH;
      }
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.life -= dt;
      pop.y -= 48 * dt;
      if (pop.life <= 0) popups.splice(i, 1);
    }
  }

  // ---------- Rendering ----------
  function render() {
    ctx.save();

    // Camera shake
    if (shakeTime > 0) {
      const sx = (Math.random() - 0.5) * 2 * shakeMag;
      const sy = (Math.random() - 0.5) * 2 * shakeMag;
      ctx.translate(sx, sy);
    }

    // 1. Sky gradient
    const sky = getSkyColors(alt);
    const grad = ctx.createLinearGradient(0, 0, 0, viewH);
    grad.addColorStop(0, sky.top);
    grad.addColorStop(0.58, sky.mid);
    grad.addColorStop(1, sky.bot);
    ctx.fillStyle = grad;
    ctx.fillRect(-16, -16, viewW + 32, viewH + 32);

    // 2. Stars & Moon at high altitude
    if (sky.nightAlpha > 0.01) {
      drawStarsAndMoon(sky.nightAlpha);
    }

    // 3. Soft Sun glow at low/mid altitude
    if (sky.nightAlpha < 0.88) {
      const sunAlpha = 1 - sky.nightAlpha;
      const sunX = viewW * 0.8;
      const sunY = viewH * 0.18 + clamp(alt * 0.25, 0, viewH * 0.55);
      const sunGrad = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 150);
      sunGrad.addColorStop(0, `rgba(255, 250, 210, ${0.85 * sunAlpha})`);
      sunGrad.addColorStop(0.32, `rgba(255, 232, 165, ${0.35 * sunAlpha})`);
      sunGrad.addColorStop(1, "rgba(255, 232, 165, 0)");
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 150, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Wind streaks
    if (Math.abs(wind) > 16) {
      const alphaScale = clamp((Math.abs(wind) - 16) / 90, 0, 0.85);
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.42 * alphaScale})`;
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      for (const s of windStreaks) {
        ctx.globalAlpha = s.alpha * alphaScale;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x + s.len * (wind >= 0 ? 1 : -1), s.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Enter world space
    ctx.save();
    ctx.translate(0, -cameraY);

    // 5. Drifting clouds
    for (const c of clouds) {
      drawCloud(c);
    }

    // 6. Colourful hills, meadow floor & launch pad
    if (cameraY + viewH > -180) {
      drawGround();
    }

    // 7. Best altitude dashed record line
    if (prevBestAlt >= 15) {
      const recY = -82 - prevBestAlt * PIXELS_PER_METER;
      if (recY > cameraY - 40 && recY < cameraY + viewH + 40) {
        drawRecordLine(recY, prevBestAlt);
      }
    }

    // 8. Thermal updraft rings
    for (const u of updrafts) {
      drawUpdraft(u);
    }

    // 9. Coins
    for (const c of coins) {
      drawCoin(c);
    }

    // 10. Fuel canisters
    for (const f of fuels) {
      drawFuelCanister(f);
    }

    // 11. Hazards
    for (const h of hazards) {
      if (h.type === "pin") drawPinHazard(h);
      else if (h.type === "crow") drawCrow(h);
      else if (h.type === "storm") drawStormCloud(h);
    }

    // 12. Particles behind/around flame
    for (const p of particles) {
      const a = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (0.45 + 0.55 * a), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 13. Player Balloon
    if (mode !== MODE.GAMEOVER || balloon.hearts > 0) {
      drawBalloon();
    }

    // 14. Floating Popups
    for (const pop of popups) {
      const a = clamp(pop.life / pop.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = `900 ${pop.size}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(20, 32, 48, 0.72)";
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // 15. Colourful Arena Side Walls (screen-anchored, with live altitude ruler ticks)
    drawWalls();

    ctx.restore();
  }

  function drawStarsAndMoon(alpha) {
    ctx.save();
    for (const s of stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(elapsed * s.speed + s.twinkle);
      ctx.globalAlpha = alpha * twinkle;
      ctx.fillStyle = "#fff9e6";
      ctx.beginPath();
      ctx.arc(s.nx * viewW, s.ny * viewH, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crescent moon
    ctx.globalAlpha = alpha * 0.92;
    const mx = viewW * 0.18;
    const my = viewH * 0.2;
    ctx.fillStyle = "#fff4cc";
    ctx.beginPath();
    ctx.arc(mx, my, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = getSkyColors(alt).top;
    ctx.beginPath();
    ctx.arc(mx + 12, my - 8, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCloud(c) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(c.scale, c.scale);
    ctx.fillStyle = `rgba(255, 255, 255, ${c.alpha})`;
    ctx.beginPath();
    ctx.arc(-26, 4, 22, 0, Math.PI * 2);
    ctx.arc(0, -8, 29, 0, Math.PI * 2);
    ctx.arc(28, 3, 21, 0, Math.PI * 2);
    if (c.puffs >= 4) ctx.arc(46, 10, 15, 0, Math.PI * 2);
    if (c.puffs >= 5) ctx.arc(-44, 10, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawGround() {
    const wallW = getWallWidth();
    const innerW = viewW - wallW * 2;

    // Far pastel mountain range
    ctx.fillStyle = "#79c7b6";
    ctx.beginPath();
    ctx.moveTo(0, 180);
    for (let x = 0; x <= viewW + 40; x += 56) {
      const y = -66 + Math.sin(x * 0.0065) * 34 + Math.cos(x * 0.014) * 14;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(viewW + 40, 180);
    ctx.closePath();
    ctx.fill();

    // Rolling emerald hills
    ctx.fillStyle = "#52b788";
    ctx.beginPath();
    ctx.moveTo(0, 180);
    for (let x = 0; x <= viewW + 40; x += 42) {
      const y = -36 + Math.sin(x * 0.009 + 1.2) * 22 + Math.cos(x * 0.02) * 8;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(viewW + 40, 180);
    ctx.closePath();
    ctx.fill();

    // Solid floor: earthy soil base
    const soilGrad = ctx.createLinearGradient(0, -4, 0, FLOOR_HEIGHT + 90);
    soilGrad.addColorStop(0, "#b06c43");
    soilGrad.addColorStop(0.45, "#8f512f");
    soilGrad.addColorStop(1, "#5c321c");
    ctx.fillStyle = soilGrad;
    ctx.fillRect(0, -4, viewW, FLOOR_HEIGHT + 160);

    // Subtle stone pebbles in soil band
    ctx.fillStyle = "rgba(255, 224, 194, 0.16)";
    for (let x = wallW + 20; x < viewW - wallW - 10; x += 52) {
      ctx.beginPath();
      ctx.ellipse(x, 18 + (x % 3) * 8, 9, 5, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Vibrant grass floor top layer
    const grassGrad = ctx.createLinearGradient(0, -18, 0, 0);
    grassGrad.addColorStop(0, "#80ed99");
    grassGrad.addColorStop(0.55, "#40c057");
    grassGrad.addColorStop(1, "#2b8a3e");
    ctx.fillStyle = grassGrad;
    ctx.fillRect(0, -18, viewW, 20);

    // Bright top lip highlight along floor
    ctx.fillStyle = "#c3fae8";
    ctx.fillRect(wallW, -18, innerW, 3);

    // Little colourful meadow flowers along the floor
    const flowerPalette = ["#ff6b6b", "#ffd43b", "#ff922b", "#f783ac", "#74c0fc"];
    const padX = viewW / 2;
    for (let x = wallW + 26; x < viewW - wallW - 22; x += 38) {
      if (Math.abs(x - padX) < 76) continue;
      const color = flowerPalette[Math.abs(Math.floor(x / 38)) % flowerPalette.length];
      ctx.fillStyle = "#2b8a3e";
      ctx.fillRect(x - 1, -24, 2, 7);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, -25, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff9db";
      ctx.beginPath();
      ctx.arc(x, -25, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wooden Launch Pad (top sits at worldY = -18, flush with balloon basket)
    ctx.fillStyle = "#6b4228";
    ctx.fillRect(padX - 48, -10, 10, 26);
    ctx.fillRect(padX + 38, -10, 10, 26);
    ctx.fillStyle = "#9c6239";
    ctx.fillRect(padX - 60, -15, 120, 8);
    ctx.fillStyle = "#f4a261";
    ctx.beginPath();
    ctx.roundRect(padX - 64, -18, 128, 7, 3);
    ctx.fill();
    // Bright launch-pad center stripe
    ctx.fillStyle = "#ffe66d";
    ctx.fillRect(padX - 24, -18, 48, 3);
  }

  function drawWalls() {
    const wallW = getWallWidth();
    const stripeH = 36;
    const scrollOffset = ((-cameraY) % (stripeH * 2) + stripeH * 2) % (stripeH * 2);

    // Draw left and right colourful tower walls
    const drawSideWall = (isLeft) => {
      const x = isLeft ? 0 : viewW - wallW;

      // Soft inner shadow cast onto the playing area
      const shadowX = isLeft ? wallW : viewW - wallW - 14;
      const shGrad = ctx.createLinearGradient(
        shadowX,
        0,
        shadowX + 14,
        0
      );
      if (isLeft) {
        shGrad.addColorStop(0, "rgba(18, 34, 62, 0.24)");
        shGrad.addColorStop(1, "rgba(18, 34, 62, 0)");
      } else {
        shGrad.addColorStop(0, "rgba(18, 34, 62, 0)");
        shGrad.addColorStop(1, "rgba(18, 34, 62, 0.24)");
      }
      ctx.fillStyle = shGrad;
      ctx.fillRect(shadowX, 0, 14, viewH);

      // Wall base gradient (warm coral-indigo festival tower)
      const wallGrad = ctx.createLinearGradient(x, 0, x + wallW, 0);
      if (isLeft) {
        wallGrad.addColorStop(0, "#1d3557");
        wallGrad.addColorStop(0.55, "#457b9d");
        wallGrad.addColorStop(1, "#a8dadc");
      } else {
        wallGrad.addColorStop(0, "#a8dadc");
        wallGrad.addColorStop(0.45, "#457b9d");
        wallGrad.addColorStop(1, "#1d3557");
      }
      ctx.fillStyle = wallGrad;
      ctx.fillRect(x, 0, wallW, viewH);

      // Scrolling diagonal colourful bands
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, 0, wallW, viewH);
      ctx.clip();

      const bandColors = ["#ff6b6b", "#ffd166", "#06d6a0", "#4cc9f0"];
      const startY = -stripeH * 2 + scrollOffset;
      let idx = Math.floor(-cameraY / (stripeH * 2)) * 2;
      for (let y = startY; y < viewH + stripeH * 2; y += stripeH) {
        const c = bandColors[((idx % bandColors.length) + bandColors.length) % bandColors.length];
        ctx.fillStyle = c;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.moveTo(x - 2, y);
        ctx.lineTo(x + wallW + 2, y + 10);
        ctx.lineTo(x + wallW + 2, y + 22);
        ctx.lineTo(x - 2, y + 12);
        ctx.closePath();
        ctx.fill();
        idx++;
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // Crisp inner highlight trim
      ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
      ctx.fillRect(isLeft ? wallW - 2.5 : viewW - wallW, 0, 2.5, viewH);

      // Altitude ruler ticks every 20m along inside edge
      const meterStep = 20;
      const firstM = Math.max(0, Math.floor((-cameraY - viewH - 82) / (PIXELS_PER_METER * meterStep)) * meterStep);
      const lastM = Math.ceil((-cameraY + 80) / (PIXELS_PER_METER * meterStep)) * meterStep;

      ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
      ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
      ctx.lineWidth = 2;
      ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = isLeft ? "left" : "right";

      for (let m = firstM; m <= lastM; m += meterStep) {
        const worldY = -82 - m * PIXELS_PER_METER;
        const sy = worldY - cameraY;
        if (sy < 12 || sy > viewH - 12) continue;

        ctx.beginPath();
        if (isLeft) {
          ctx.moveTo(wallW, sy);
          ctx.lineTo(wallW + 9, sy);
        } else {
          ctx.moveTo(viewW - wallW, sy);
          ctx.lineTo(viewW - wallW - 9, sy);
        }
        ctx.stroke();

        if (m > 0 && viewW >= 420) {
          ctx.fillText(`${m}m`, isLeft ? wallW + 13 : viewW - wallW - 13, sy + 3.5);
        }
      }
    };

    drawSideWall(true);
    drawSideWall(false);
  }

  function drawRecordLine(y, recordAlt) {
    const wallW = getWallWidth();
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = "rgba(255, 224, 102, 0.9)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(wallW, y);
    ctx.lineTo(viewW - wallW, y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "rgba(27, 40, 56, 0.78)";
    const tag = `BEST ${recordAlt}m`;
    ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
    const tw = ctx.measureText(tag).width + 18;
    ctx.beginPath();
    ctx.roundRect(wallW + 14, y - 24, tw, 20, 10);
    ctx.fill();
    ctx.fillStyle = "#ffe066";
    ctx.textAlign = "left";
    ctx.fillText(tag, wallW + 23, y - 10);
    ctx.restore();
  }

  function drawUpdraft(u) {
    ctx.save();
    ctx.translate(u.x, u.y);

    // Vertical wind shimmer column
    const colGrad = ctx.createLinearGradient(0, 72, 0, -90);
    colGrad.addColorStop(0, "rgba(114, 239, 221, 0)");
    colGrad.addColorStop(0.5, u.triggered ? "rgba(114, 239, 221, 0.16)" : "rgba(114, 239, 221, 0.34)");
    colGrad.addColorStop(1, "rgba(114, 239, 221, 0)");
    ctx.fillStyle = colGrad;
    ctx.fillRect(-u.w * 0.44, -90, u.w * 0.88, 162);

    // Glowing ring
    const pulse = 1 + Math.sin(u.phase) * 0.06;
    ctx.scale(pulse, 1);
    ctx.strokeStyle = u.triggered ? "rgba(255, 255, 255, 0.45)" : "#90f1ef";
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, u.w * 0.5, u.h * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Upward chevrons
    const offset = (u.phase * 14) % 28;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    for (let i = 0; i < 2; i++) {
      const cy = 12 - ((offset + i * 14) % 28);
      ctx.beginPath();
      ctx.moveTo(-12, cy + 5);
      ctx.lineTo(0, cy - 5);
      ctx.lineTo(12, cy + 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCoin(c) {
    const cy = c.y + Math.sin(c.bob) * 5;
    const scaleX = 0.72 + 0.28 * Math.abs(Math.cos(c.bob * 0.9));
    ctx.save();
    ctx.translate(c.x, cy);
    ctx.scale(scaleX, 1);

    // Outer glow
    ctx.fillStyle = "rgba(255, 214, 70, 0.3)";
    ctx.beginPath();
    ctx.arc(0, 0, c.r + 6, 0, Math.PI * 2);
    ctx.fill();

    // Coin body
    ctx.fillStyle = "#ffc83d";
    ctx.strokeStyle = "#d98218";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, c.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Star/shine inner detail
    ctx.fillStyle = "#fff5c2";
    ctx.beginPath();
    ctx.arc(-3, -3, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawFuelCanister(f) {
    const fy = f.y + Math.sin(f.bob) * 6;
    ctx.save();
    ctx.translate(f.x, fy);

    // Halo
    ctx.fillStyle = "rgba(38, 196, 133, 0.25)";
    ctx.beginPath();
    ctx.arc(0, 0, f.r + 8, 0, Math.PI * 2);
    ctx.fill();

    // Canister body
    ctx.fillStyle = "#18a999";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-12, -13, 24, 28, 6);
    ctx.fill();
    ctx.stroke();

    // Cap & spout
    ctx.fillStyle = "#0e7c70";
    ctx.fillRect(-5, -18, 10, 6);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-8, -3, 16, 4);

    // Flame emblem
    ctx.fillStyle = "#ffe066";
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.quadraticCurveTo(6, -1, 0, 5);
    ctx.quadraticCurveTo(-6, -1, 0, -10);
    ctx.fill();

    ctx.restore();
  }

  function drawPinHazard(h) {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.angle);

    // Spikes
    const spikes = 8;
    ctx.fillStyle = "#d63031";
    for (let i = 0; i < spikes; i++) {
      const a = (Math.PI * 2 * i) / spikes;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-4, -h.r + 4);
      ctx.lineTo(0, -h.r - 10);
      ctx.lineTo(4, -h.r + 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Core orb
    const g = ctx.createRadialGradient(-5, -5, 2, 0, 0, h.r);
    g.addColorStop(0, "#636e72");
    g.addColorStop(1, "#2d3436");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, h.r - 2, 0, Math.PI * 2);
    ctx.fill();

    // Warning dot
    ctx.fillStyle = "#ff7675";
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCrow(h) {
    const facing = h.vx >= 0 ? 1 : -1;
    const flap = Math.sin(h.wing) * 14;
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.scale(facing, 1);

    // Body
    ctx.fillStyle = "#222f3e";
    ctx.beginPath();
    ctx.ellipse(0, 2, 18, 9, -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Tail
    ctx.beginPath();
    ctx.moveTo(-15, 2);
    ctx.lineTo(-27, -4);
    ctx.lineTo(-25, 7);
    ctx.closePath();
    ctx.fill();

    // Wing
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.quadraticCurveTo(4, -14 - flap, 12, -4 - flap * 0.8);
    ctx.stroke();

    // Beak
    ctx.fillStyle = "#f6b93b";
    ctx.beginPath();
    ctx.moveTo(16, -2);
    ctx.lineTo(25, 1);
    ctx.lineTo(16, 5);
    ctx.closePath();
    ctx.fill();

    // Eye
    ctx.fillStyle = "#ff6b6b";
    ctx.beginPath();
    ctx.arc(10, -1, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawStormCloud(h) {
    ctx.save();
    ctx.translate(h.x, h.y);

    // Warning glow before zap
    if (h.warn) {
      ctx.fillStyle = "rgba(255, 224, 102, 0.32)";
      ctx.beginPath();
      ctx.ellipse(0, 22, 46, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lightning bolt
    if (h.zapping) {
      ctx.strokeStyle = "#fff3a1";
      ctx.lineWidth = 7;
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.lineTo(-14, 52);
      ctx.lineTo(8, 56);
      ctx.lineTo(-10, 118);
      ctx.stroke();

      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Dark thundercloud puffs
    const baseColor = h.warn ? "#5b6478" : "#3a4256";
    ctx.fillStyle = baseColor;
    ctx.beginPath();
    ctx.arc(-28, 2, 22, 0, Math.PI * 2);
    ctx.arc(0, -10, 28, 0, Math.PI * 2);
    ctx.arc(28, 2, 22, 0, Math.PI * 2);
    ctx.fill();

    // Underbelly shadow
    ctx.fillStyle = "#262c3a";
    ctx.beginPath();
    ctx.ellipse(0, 12, 44, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawBalloon() {
    ctx.save();
    ctx.translate(balloon.x, balloon.y);
    ctx.rotate(balloon.tilt);

    // Invulnerability blink
    if (balloon.invuln > 0 && Math.floor(elapsed * 16) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    const sx = 1 + balloon.squash * 0.65;
    const sy = 1 - balloon.squash * 0.45;
    ctx.scale(sx, sy);

    // Suspension ropes
    ctx.strokeStyle = "#6c4c33";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-10, 31);
    ctx.lineTo(-9, 47);
    ctx.moveTo(10, 31);
    ctx.lineTo(9, 47);
    ctx.stroke();

    // Burner flame
    if (balloon.firing) {
      const fLen = 14 + Math.random() * 10;
      const flameGrad = ctx.createLinearGradient(0, 30, 0, 30 + fLen);
      flameGrad.addColorStop(0, "#fff8b0");
      flameGrad.addColorStop(0.5, "#ffae00");
      flameGrad.addColorStop(1, "rgba(255, 80, 20, 0)");
      ctx.fillStyle = flameGrad;
      ctx.beginPath();
      ctx.moveTo(-6, 30);
      ctx.quadraticCurveTo(0, 32 + fLen, 6, 30);
      ctx.closePath();
      ctx.fill();
    }

    // Wicker Basket
    ctx.fillStyle = "#b7793f";
    ctx.strokeStyle = "#7a4b21";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-12, 46, 24, 18, 4);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-12, 54);
    ctx.lineTo(12, 54);
    ctx.moveTo(-4, 46);
    ctx.lineTo(-4, 64);
    ctx.moveTo(4, 46);
    ctx.lineTo(4, 64);
    ctx.stroke();

    // Balloon neck collar
    ctx.fillStyle = "#4d2f1d";
    ctx.fillRect(-10, 26, 20, 6);

    // Main Balloon Envelope (teardrop hot-air balloon)
    const drawEnvelopePath = () => {
      ctx.beginPath();
      ctx.moveTo(0, -38);
      ctx.bezierCurveTo(36, -38, 40, 4, 11, 28);
      ctx.lineTo(-11, 28);
      ctx.bezierCurveTo(-40, 4, -36, -38, 0, -38);
      ctx.closePath();
    };

    ctx.save();
    drawEnvelopePath();
    ctx.clip();

    // Base red-coral body
    const baseGrad = ctx.createRadialGradient(-12, -16, 4, 0, -4, 44);
    baseGrad.addColorStop(0, "#ff9166");
    baseGrad.addColorStop(0.55, "#ff5e42");
    baseGrad.addColorStop(1, "#c23225");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(-45, -42, 90, 74);

    // Vertical cream gore stripe + gold trim seams
    ctx.fillStyle = "rgba(255, 246, 224, 0.9)";
    ctx.beginPath();
    ctx.ellipse(0, -4, 13, 44, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(0, -4, 24, 42, 0, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#ffd166";
    ctx.stroke();

    // Specular highlight
    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    ctx.beginPath();
    ctx.ellipse(-15, -18, 6, 15, 0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Crisp outline
    drawEnvelopePath();
    ctx.strokeStyle = "rgba(110, 26, 20, 0.38)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Updraft aura
    if (balloon.boostTimer > 0) {
      ctx.strokeStyle = `rgba(144, 241, 239, ${0.4 + balloon.boostTimer * 0.6})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, -4, 40, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  // ---------- Main RAF Loop ----------
  function loop(now) {
    if (!lastTime) lastTime = now;
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = clamp(rawDt, 0, 0.05);

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Initialize and start loop
  resize();
  resetWorld();
  requestAnimationFrame(loop);
})();
