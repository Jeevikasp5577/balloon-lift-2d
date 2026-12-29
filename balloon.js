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
  const hudAltLabel = document.getElementById("hudAltLabel");
  const hudAlt = document.getElementById("hudAlt");
  const hudScore = document.getElementById("hudScore");
  const hudBestPill = document.getElementById("hudBestPill");
  const hudBest = document.getElementById("hudBest");
  const hudTimerPill = document.getElementById("hudTimerPill");
  const hudTimer = document.getElementById("hudTimer");
  const hudBalloonPill = document.getElementById("hudBalloonPill");
  const hudBalloons = document.getElementById("hudBalloons");
  const hudHeightPill = document.getElementById("hudHeightPill");
  const hudHeight = document.getElementById("hudHeight");
  const objectProgressRow = document.getElementById("objectProgressRow");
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

  const attachToolbar = document.getElementById("attachToolbar");
  const attachInfo = document.getElementById("attachInfo");
  const btnAttachBalloon = document.getElementById("btnAttachBalloon");
  const btnReleaseOne = document.getElementById("btnReleaseOne");
  const btnReleaseAll = document.getElementById("btnReleaseAll");
  const btnDeselect = document.getElementById("btnDeselect");

  const btnLvl1 = document.getElementById("btnLvl1");
  const btnLvl2 = document.getElementById("btnLvl2");
  const btnLvl3 = document.getElementById("btnLvl3");
  const btnFreePlay = document.getElementById("btnFreePlay");
  const targetMeter = document.getElementById("targetMeter");
  const targetLabel = document.getElementById("targetLabel");
  const targetFill = document.getElementById("targetFill");
  const fuelMeter = document.getElementById("fuelMeter");

  const startOverlay = document.getElementById("startOverlay");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const victoryOverlay = document.getElementById("victoryOverlay");
  const timeUpOverlay = document.getElementById("timeUpOverlay");
  const gameOverOverlay = document.getElementById("gameOverOverlay");

  const startBtn = document.getElementById("startBtn");
  const startLvl2Btn = document.getElementById("startLvl2Btn");
  const startLvl3Btn = document.getElementById("startLvl3Btn");
  const startFreeBtn = document.getElementById("startFreeBtn");
  const timeUpBadge = document.getElementById("timeUpBadge");
  const timeUpTitle = document.getElementById("timeUpTitle");
  const timeUpSubtitle = document.getElementById("timeUpSubtitle");
  const timeUpPlaced = document.getElementById("timeUpPlaced");
  const timeUpScore = document.getElementById("timeUpScore");
  const timeUpRetryBtn = document.getElementById("timeUpRetryBtn");
  const timeUpMenuBtn = document.getElementById("timeUpMenuBtn");
  const startBestLine = document.getElementById("startBestLine");
  const resumeBtn = document.getElementById("resumeBtn");
  const restartFromPauseBtn = document.getElementById("restartFromPauseBtn");
  const retryBtn = document.getElementById("retryBtn");

  const victoryBadge = document.getElementById("victoryBadge");
  const victoryTitle = document.getElementById("victoryTitle");
  const victorySubtitle = document.getElementById("victorySubtitle");
  const victoryTime = document.getElementById("victoryTime");
  const victoryBalloons = document.getElementById("victoryBalloons");
  const nextLevelBtn = document.getElementById("nextLevelBtn");
  const replayLevelBtn = document.getElementById("replayLevelBtn");
  const victoryFreeBtn = document.getElementById("victoryFreeBtn");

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

    select() {
      this.tone(440, 620, 0.08, "triangle", 0.08);
    }

    attach(count) {
      const pitch = Math.min(1.5, 1 + count * 0.1);
      this.tone(392 * pitch, 587 * pitch, 0.11, "sine", 0.11);
      this.tone(587 * pitch, 784 * pitch, 0.14, "triangle", 0.09, 0.05);
    }

    release() {
      this.tone(680, 260, 0.14, "triangle", 0.1);
      this.tone(480, 920, 0.18, "sine", 0.08, 0.06);
    }

    thud(intensity = 0.6) {
      const vol = clamp(0.04 + intensity * 0.08, 0.04, 0.13);
      this.tone(135, 52, 0.14, "triangle", vol);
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
    if ((currentLevel === 1 || currentLevel === 2) && groundBoxes) {
      cameraY = -viewH + FLOOR_HEIGHT + 16;
      for (const gb of groundBoxes) {
        resolveWallAndFloorCollisions(gb);
      }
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
    // Distinct warm twilight-amber sky theme for Level 2 workshop room
    if (currentLevel === 2) {
      return {
        top: "rgb(42, 34, 92)",
        mid: "rgb(142, 74, 138)",
        bot: "rgb(255, 178, 122)",
        nightAlpha: 0.42,
      };
    }
    // Distinct emerald-aurora citadel theme for Level 3
    if (currentLevel === 3) {
      return {
        top: "rgb(10, 32, 48)",
        mid: "rgb(18, 86, 102)",
        bot: "rgb(66, 176, 152)",
        nightAlpha: 0.72,
      };
    }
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
    VICTORY: "victory",
    TIMEUP: "timeup",
    GAMEOVER: "gameover",
  };

  let mode = MODE.START;
  // Level mode: 1 = Easy Room, 2 = Timed Workshop, 3 = Narrow Citadel, 0 = Endless Sky Free Play
  let currentLevel = 1;
  let roomTargetY = -360;
  let roomHoldTimer = 0;
  const TARGET_HOLD_DURATION = 0.75;
  let roomElapsed = 0;
  let roomTimeLimit = 0;      // 0 = untimed (Level 1 / Free Play), >0 = countdown seconds
  let roomTimeRemaining = 0;
  let roomBalloonsLimit = Infinity;
  let roomBalloonsRemaining = Infinity;
  let roomBalloonsAttached = 0;
  let roomRequiredObjects = [];

  function formatTimer(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function triggerTimeUp() {
    mode = MODE.TIMEUP;
    sfx.setBurner(false);
    sfx.pop();
    triggerShake(8, 0.28);
    attachToolbar.hidden = true;
    const placedCount = roomRequiredObjects.filter((o) => o.placed).length;
    timeUpBadge.textContent = `LEVEL ${currentLevel} • TIME'S UP`;
    timeUpTitle.textContent = "Time's Up! ⏰";
    timeUpSubtitle.textContent = `You placed ${placedCount} of ${roomRequiredObjects.length} objects before the timer hit zero.`;
    timeUpPlaced.textContent = `${placedCount}/${roomRequiredObjects.length}`;
    timeUpScore.textContent = `${score}`;
    timeUpOverlay.hidden = false;
  }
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
  let partyBalloons = [];    // colourful sky balloons (small / medium / large)
  let releasedBalloons = []; // detached balloons floating joyfully upward
  let boxes = [];            // colourful parachute supply boxes in the sky
  let groundBoxes = [];      // colourful stacked crates on the meadow floor
  let objects = [];          // colourful stars, gems & striped orbs (different sizes)
  let hazards = [];          // crows, pins, storms
  let platforms = [];        // horizontal & vertical moving platforms
  let obstacles = [];        // static stage ledges / barrier blocks
  let particles = [];
  let ripples = [];          // expanding ring ripples for attach / release feedback
  let popups = [];
  let windStreaks = [];

  // Mouse selection & balloon-attaching state
  let nextUid = 1;
  let selectedEntity = null;
  let hoverInfo = null;      // { kind, entity, balloonIndex?, wx, wy }
  let mouseWorld = { x: 0, y: 0, inside: false };
  let dragState = { active: false, entity: null, startX: 0, moved: false, id: null };

  let highestCoinY = -200;
  let highestFuelY = -220;
  let highestHazardY = -420;
  let highestUpdraftY = -480;
  let highestPartyBalloonY = -240;
  let highestBoxY = -280;
  let highestObjectY = -220;
  let highestCloudY = 0;

  // Vibrant sprite palettes
  const BALLOON_PALETTES = [
    { main: "#ff4d94", light: "#ff99c8", dark: "#b5175c" }, // Magenta
    { main: "#ffd166", light: "#fff3b0", dark: "#d99200" }, // Sunny Yellow
    { main: "#00bbf9", light: "#90e0ef", dark: "#0077b6" }, // Sky Cyan
    { main: "#06d6a0", light: "#80ed99", dark: "#0b8763" }, // Mint Lime
    { main: "#9b5de5", light: "#d0bfff", dark: "#5f2ca6" }, // Lavender Violet
    { main: "#ff7b54", light: "#ffc4a8", dark: "#cc4420" }, // Tangerine
  ];

  const BOX_PALETTES = [
    { body: "#ff6b6b", trim: "#ffe066", dark: "#c92a2a", ribbon: "#ffffff" }, // Coral Gift
    { body: "#4dabf7", trim: "#a5d8ff", dark: "#1971c2", ribbon: "#ffd43b" }, // Blue Crate
    { body: "#ffd43b", trim: "#fff3bf", dark: "#e67700", ribbon: "#f03e3e" }, // Gold Box
    { body: "#51cf66", trim: "#b2f2bb", dark: "#2b8a3e", ribbon: "#ffffff" }, // Green Supply
    { body: "#cc5de8", trim: "#eebefa", dark: "#862e9c", ribbon: "#ffe066" }, // Purple Pack
    { body: "#ff922b", trim: "#ffd8a8", dark: "#d9480f", ribbon: "#fff5f5" }, // Amber Crate
  ];

  const GEM_PALETTES = [
    { main: "#ff4d6d", light: "#ffb3c1", dark: "#a4133c" }, // Ruby
    { main: "#2ec4b6", light: "#cbf3f0", dark: "#0f766e" }, // Emerald
    { main: "#4361ee", light: "#a0c4ff", dark: "#223399" }, // Sapphire
    { main: "#f72585", light: "#ffafcc", dark: "#9e1053" }, // Pink Crystal
  ];

  const SIZE_SPECS = [
    { label: "small",  balloonR: 15, boxSize: 28, objR: 12, pts: 15 },
    { label: "medium", balloonR: 22, boxSize: 40, objR: 17, pts: 25 },
    { label: "large",  balloonR: 30, boxSize: 54, objR: 23, pts: 40 },
  ];

  // Distinct weight tiers requiring multiple balloons for heavier objects
  const WEIGHT_TIERS = {
    1: { weight: 1, tag: "1kg", name: "Light",       size: 36, color: "#51cf66", badgeBg: "#2b8a3e" },
    2: { weight: 2, tag: "2kg", name: "Medium",      size: 46, color: "#4dabf7", badgeBg: "#1971c2" },
    3: { weight: 3, tag: "3kg", name: "Heavy",       size: 56, color: "#ff922b", badgeBg: "#d9480f" },
    4: { weight: 4, tag: "4kg", name: "Extra-Heavy", size: 64, color: "#e64980", badgeBg: "#a61e4d" },
  };
  const MAX_ATTACHED_BALLOONS = 8;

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

  function spawnPartyBalloon(worldY, opts = {}) {
    const wallW = getWallWidth();
    const spec = SIZE_SPECS[opts.sizeIdx !== undefined ? opts.sizeIdx : Math.floor(Math.random() * 3)];
    const pal = BALLOON_PALETTES[opts.palIdx !== undefined ? opts.palIdx : Math.floor(Math.random() * BALLOON_PALETTES.length)];
    const margin = wallW + spec.balloonR + 18;
    const x = opts.x !== undefined ? opts.x : margin + Math.random() * Math.max(40, viewW - margin * 2);
    partyBalloons.push({
      x: clamp(x, margin, viewW - margin),
      y: worldY,
      r: spec.balloonR,
      sizeLabel: spec.label,
      pts: spec.pts,
      pal,
      bob: Math.random() * Math.PI * 2,
      driftAmp: opts.driftAmp !== undefined ? opts.driftAmp : (10 + Math.random() * 20),
      originX: clamp(x, margin, viewW - margin),
      driftSpeed: 0.7 + Math.random() * 0.7,
      popped: false,
      showcase: Boolean(opts.showcase),
    });
    if (!opts.showcase) highestPartyBalloonY = Math.min(highestPartyBalloonY, worldY);
  }

  function spawnSkyBox(worldY, opts = {}) {
    const wallW = getWallWidth();
    const spec = SIZE_SPECS[opts.sizeIdx !== undefined ? opts.sizeIdx : Math.floor(Math.random() * 3)];
    const pal = BOX_PALETTES[opts.palIdx !== undefined ? opts.palIdx : Math.floor(Math.random() * BOX_PALETTES.length)];
    const margin = wallW + spec.boxSize * 0.5 + 18;
    const x = opts.x !== undefined ? opts.x : margin + Math.random() * Math.max(40, viewW - margin * 2);
    boxes.push({
      x: clamp(x, margin, viewW - margin),
      y: worldY,
      size: spec.boxSize,
      sizeLabel: spec.label,
      pts: spec.pts * 2,
      pal,
      style: opts.style || (Math.random() < 0.5 ? "crate" : "gift"),
      sway: Math.random() * Math.PI * 2,
      hasParachute: opts.hasParachute !== undefined ? opts.hasParachute : true,
      collected: false,
      showcase: Boolean(opts.showcase),
    });
    if (!opts.showcase) highestBoxY = Math.min(highestBoxY, worldY);
  }

  function spawnObjectSprite(worldY, opts = {}) {
    const wallW = getWallWidth();
    const kinds = ["star", "gem", "orb"];
    const kind = opts.kind || kinds[Math.floor(Math.random() * kinds.length)];
    const sizeIdx = opts.sizeIdx !== undefined ? opts.sizeIdx : Math.floor(Math.random() * 3);
    const spec = SIZE_SPECS[sizeIdx];
    const pal = GEM_PALETTES[opts.palIdx !== undefined ? opts.palIdx : Math.floor(Math.random() * GEM_PALETTES.length)];
    const margin = wallW + spec.objR + 18;
    const x = opts.x !== undefined ? opts.x : margin + Math.random() * Math.max(40, viewW - margin * 2);
    const kindName = kind === "star" ? "Star" : kind === "gem" ? "Gem" : "Toy Orb";
    objects.push({
      uid: nextUid++,
      entityType: "object",
      label: `${spec.label[0].toUpperCase() + spec.label.slice(1)} ${kindName}`,
      kind,
      x: clamp(x, margin, viewW - margin),
      y: worldY,
      baseY: worldY,
      floorY: null,
      vx: 0,
      vy: 0,
      r: spec.objR,
      weight: sizeIdx + 1,
      weightTag: `${sizeIdx + 1}kg`,
      sizeLabel: spec.label,
      pts: spec.pts + 5,
      pal,
      spin: (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 1.1),
      angle: Math.random() * Math.PI * 2,
      tilt: 0,
      bob: Math.random() * Math.PI * 2,
      wiggle: 0,
      squash: 0,
      hasBeenLifted: false,
      physicsState: "floating",
      attached: [],
      collected: false,
      showcase: Boolean(opts.showcase),
    });
    if (!opts.showcase) highestObjectY = Math.min(highestObjectY, worldY);
  }

  function makeGroundBox(x, y, size, pal, style, angle, label, weight) {
    const tier = WEIGHT_TIERS[clamp(weight || 1, 1, 4)];
    return {
      uid: nextUid++,
      entityType: "box",
      isGroundBox: true,
      label: label || `${tier.name} Box`,
      x,
      y,
      floorY: y,
      vx: 0,
      vy: 0,
      size: size || tier.size,
      weight: tier.weight,
      weightTag: tier.tag,
      pal,
      style,
      angle: angle || 0,
      tilt: 0,
      wiggle: 0,
      squash: 0,
      hasBeenLifted: true,
      physicsState: "grounded",
      attached: [],
    };
  }

  function buildShowcaseSprites() {
    groundBoxes = [];
    const wallW = getWallWidth();
    const floorTopY = -18;
    const leftEdge = wallW + 18;
    const rightEdge = viewW - wallW - 18;
    const padHalf = 74;
    const center = viewW / 2;

    // Colourful ground boxes (small, medium, large) stacked neatly on left side of launch pad
    if (center - padHalf - leftEdge > 60) {
      const lx1 = leftEdge + 26;
      groundBoxes.push(makeGroundBox(lx1, floorTopY - 27, 54, BOX_PALETTES[1], "crate", 0, "Blue Crate", 3));
      groundBoxes.push(makeGroundBox(lx1 + 2, floorTopY - 54 - 14, 28, BOX_PALETTES[0], "gift", -0.05, "Coral Gift", 1));
      if (center - padHalf - leftEdge > 125) {
        groundBoxes.push(makeGroundBox(lx1 + 52, floorTopY - 20, 40, BOX_PALETTES[2], "crate", 0, "Gold Box", 2));
      }
      if (center - padHalf - leftEdge > 180) {
        groundBoxes.push(makeGroundBox(lx1 + 94, floorTopY - 14, 28, BOX_PALETTES[4], "gift", 0.04, "Purple Gift", 1));
      }
    }

    // Colourful ground boxes (small, medium, large) stacked neatly on right side of launch pad
    if (rightEdge - (center + padHalf) > 60) {
      const rx1 = rightEdge - 28;
      groundBoxes.push(makeGroundBox(rx1, floorTopY - 27, 54, BOX_PALETTES[3], "gift", 0, "Green Gift", 3));
      groundBoxes.push(makeGroundBox(rx1 - 4, floorTopY - 54 - 20, 40, BOX_PALETTES[5], "crate", 0.04, "Amber Crate", 2));
      if (rightEdge - (center + padHalf) > 125) {
        groundBoxes.push(makeGroundBox(rx1 - 52, floorTopY - 14, 28, BOX_PALETTES[0], "gift", 0, "Coral Gift", 1));
      }
      if (rightEdge - (center + padHalf) > 180) {
        groundBoxes.push(makeGroundBox(rx1 - 92, floorTopY - 20, 40, BOX_PALETTES[1], "crate", -0.03, "Blue Box", 2));
      }
    }

    // Clearly visible colourful Balloons, Parachute Boxes & Objects inside the opening canvas frame
    const leftCol = Math.max(wallW + 52, viewW * 0.14);
    const leftInner = Math.max(wallW + 100, viewW * 0.24);
    const rightCol = Math.min(viewW - wallW - 52, viewW * 0.86);
    const rightInner = Math.min(viewW - wallW - 100, viewW * 0.76);
    const baseSky = -viewH + 170;
    const midSky = -viewH * 0.56;
    const lowSky = -Math.max(185, viewH * 0.26);

    // Balloons (small, medium, large)
    spawnPartyBalloon(lowSky - 20,  { x: leftCol,    sizeIdx: 2, palIdx: 0, showcase: true }); // Large magenta
    spawnPartyBalloon(midSky - 30,  { x: leftCol + 14, sizeIdx: 1, palIdx: 2, showcase: true }); // Medium cyan
    spawnPartyBalloon(baseSky + 40, { x: leftInner,  sizeIdx: 0, palIdx: 1, showcase: true }); // Small yellow
    spawnPartyBalloon(lowSky - 10,  { x: rightCol,   sizeIdx: 2, palIdx: 4, showcase: true }); // Large violet
    spawnPartyBalloon(midSky + 10,  { x: rightCol - 12, sizeIdx: 1, palIdx: 3, showcase: true }); // Medium mint
    spawnPartyBalloon(baseSky + 45, { x: rightInner, sizeIdx: 0, palIdx: 5, showcase: true }); // Small tangerine

    // Floating parachute supply boxes (small, medium, large)
    spawnSkyBox(midSky + 80,  { x: leftInner + 10,  sizeIdx: 0, palIdx: 2, style: "gift",  showcase: true });
    spawnSkyBox(baseSky + 120,{ x: leftCol + 22,    sizeIdx: 1, palIdx: 0, style: "crate", showcase: true });
    spawnSkyBox(baseSky + 125,{ x: rightCol - 24,   sizeIdx: 2, palIdx: 1, style: "gift",  showcase: true });

    // Colourful object sprites (stars, gems, striped orbs — small, medium, large)
    spawnObjectSprite(lowSky + 55,  { x: leftInner,      kind: "star", sizeIdx: 2, palIdx: 0, showcase: true });
    spawnObjectSprite(midSky - 65,  { x: leftCol + 6,    kind: "gem",  sizeIdx: 1, palIdx: 1, showcase: true });
    spawnObjectSprite(lowSky - 85,  { x: leftInner - 18, kind: "orb",  sizeIdx: 0, palIdx: 2, showcase: true });
    spawnObjectSprite(lowSky + 50,  { x: rightInner,     kind: "gem",  sizeIdx: 2, palIdx: 0, showcase: true });
    spawnObjectSprite(midSky - 70,  { x: rightCol - 6,   kind: "star", sizeIdx: 1, palIdx: 2, showcase: true });
    spawnObjectSprite(lowSky - 80,  { x: rightInner + 18,kind: "orb",  sizeIdx: 0, palIdx: 3, showcase: true });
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

    while (highestPartyBalloonY > targetTop) {
      const gap = 260 + Math.random() * 190;
      spawnPartyBalloon(highestPartyBalloonY - gap);
    }

    while (highestBoxY > targetTop) {
      const gap = 360 + Math.random() * 240;
      spawnSkyBox(highestBoxY - gap);
    }

    while (highestObjectY > targetTop) {
      const gap = 210 + Math.random() * 170;
      spawnObjectSprite(highestObjectY - gap);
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

  function addRipple(x, y, color = "#ffffff", maxR = 38) {
    ripples.push({ x, y, r: 6, maxR, color, life: 0.45, maxLife: 0.45 });
  }

  // ---------- Attach & Release Balloon Helpers + Physics ----------
  const ENTITY_GRAVITY = 380;      // px/s^2 downward pull per unit mass
  const FLOOR_SURFACE_Y = -18;     // worldY of meadow grass / launch pad top
  const BALLOON_BASE_LIFT = 415;   // upward force of a small (r=15) balloon
  const BALLOON_SIZE_LIFT = 14;    // extra lift per px of radius above 15

  function getEntityHalfHeight(entity) {
    return entity.entityType === "box" ? entity.size / 2 : entity.r;
  }

  function getEntityHalfWidth(entity) {
    return entity.entityType === "box" ? entity.size / 2 : entity.r;
  }

  function getEntityBounds(entity) {
    const hw = getEntityHalfWidth(entity);
    const hh = getEntityHalfHeight(entity);
    return {
      left: entity.x - hw,
      right: entity.x + hw,
      top: entity.y - hh,
      bottom: entity.y + hh,
      hw,
      hh,
    };
  }

  function resolveWallAndFloorCollisions(entity) {
    const wallW = getWallWidth();
    const hw = getEntityHalfWidth(entity);
    const hh = getEntityHalfHeight(entity);
    const minX = wallW + hw + 2;
    const maxX = viewW - wallW - hw - 2;

    if (entity.x < minX) {
      entity.x = minX;
      if (entity.vx < -35) {
        spawnBurst(wallW + 2, entity.y, "#e3fafc", 4, 65);
        entity.wiggle = Math.max(entity.wiggle || 0, 0.14);
      }
      entity.vx = Math.abs(entity.vx) * 0.42;
    } else if (entity.x > maxX) {
      entity.x = maxX;
      if (entity.vx > 35) {
        spawnBurst(viewW - wallW - 2, entity.y, "#e3fafc", 4, 65);
        entity.wiggle = Math.max(entity.wiggle || 0, 0.14);
      }
      entity.vx = -Math.abs(entity.vx) * 0.42;
    }

    // Hard floor clamp so no object ever passes below the meadow floor
    const maxCenterY = FLOOR_SURFACE_Y - hh;
    if (entity.y > maxCenterY) {
      entity.y = maxCenterY;
      if (entity.vy > 0) entity.vy = 0;
    }

    // Keep within visible top boundary
    const minTopY = cameraY + 96 + hh;
    if (entity.y < minTopY && entity.hasBeenLifted) {
      entity.y = minTopY;
      if (entity.vy < 0) entity.vy = -entity.vy * 0.18;
    }
  }

  function resolveObjectToObjectCollisions(list) {
    const n = list.length;
    for (let i = 0; i < n; i++) {
      const a = list[i];
      if (!a) continue;
      for (let j = i + 1; j < n; j++) {
        const b = list[j];
        if (!b) continue;

        const ba = getEntityBounds(a);
        const bb = getEntityBounds(b);
        const overlapX = Math.min(ba.right, bb.right) - Math.max(ba.left, bb.left);
        const overlapY = Math.min(ba.bottom, bb.bottom) - Math.max(ba.top, bb.top);

        if (overlapX <= 0 || overlapY <= 0) continue;

        const invMassA = 1 / Math.max(1, a.weight || 1);
        const invMassB = 1 / Math.max(1, b.weight || 1);
        const invTotal = invMassA + invMassB;

        if (overlapX < overlapY) {
          // Horizontal push-apart
          const dir = a.x <= b.x ? -1 : 1;
          a.x += dir * overlapX * (invMassA / invTotal);
          b.x -= dir * overlapX * (invMassB / invTotal);

          const relVx = (a.vx || 0) - (b.vx || 0);
          if (relVx * dir < 0) {
            const impulse = -(1 + 0.35) * relVx / invTotal;
            a.vx = (a.vx || 0) + impulse * invMassA;
            b.vx = (b.vx || 0) - impulse * invMassB;
          }
        } else {
          // Vertical separation (top object lands solidly on bottom object)
          const dir = a.y <= b.y ? -1 : 1;
          a.y += dir * overlapY * (invMassA / invTotal);
          b.y -= dir * overlapY * (invMassB / invTotal);

          const relVy = (a.vy || 0) - (b.vy || 0);
          if (relVy * dir < 0) {
            const impulse = -(1 + 0.16) * relVy / invTotal;
            a.vy = (a.vy || 0) + impulse * invMassA;
            b.vy = (b.vy || 0) - impulse * invMassB;
          }

          // Mark upper object grounded when resting stably on a lower object
          const upper = a.y < b.y ? a : b;
          if (Math.abs(upper.vy) < 18 && !getEntityForces(upper).canLift) {
            upper.physicsState = "grounded";
          }
        }

        // Re-clamp both against walls & floor immediately
        resolveWallAndFloorCollisions(a);
        resolveWallAndFloorCollisions(b);
      }
    }
  }

  function getBalloonLiftForce(ab) {
    return BALLOON_BASE_LIFT + Math.max(0, ab.r - 15) * BALLOON_SIZE_LIFT;
  }

  function getEntityForces(entity) {
    const mass = Math.max(1, entity.weight || 1);
    const gravityForce = mass * ENTITY_GRAVITY;
    let liftForce = 0;
    if (entity.attached && entity.attached.length > 0) {
      for (const ab of entity.attached) {
        liftForce += getBalloonLiftForce(ab);
      }
    }
    const netUpward = liftForce - gravityForce;
    // Screen/world accelY (+ is downward, - is upward)
    const accelY = (gravityForce - liftForce) / mass;
    return {
      mass,
      gravityForce,
      liftForce,
      netUpward,
      accelY,
      canLift: netUpward > 0,
    };
  }

  function getEntitySupportFloorY(entity) {
    const halfH = getEntityHalfHeight(entity);
    let supportTop = FLOOR_SURFACE_Y;

    // Allow ground boxes to stack naturally on top of other ground boxes beneath them
    if (entity.isGroundBox) {
      const myHalfW = entity.size / 2;
      const myBottom = entity.y + halfH;
      for (const other of groundBoxes) {
        if (other === entity) continue;
        const otherHalfW = other.size / 2;
        const otherHalfH = other.size / 2;
        const overlapX = Math.min(entity.x + myHalfW, other.x + otherHalfW) - Math.max(entity.x - myHalfW, other.x - otherHalfW);
        const minW = Math.min(entity.size, other.size);
        if (overlapX > minW * 0.4) {
          const otherTop = other.y - otherHalfH;
          // Only land on boxes whose top is at/below our bottom (with tiny tolerance)
          if (otherTop >= myBottom - 10 && otherTop < supportTop) {
            supportTop = otherTop;
          }
        }
      }
    }

    return supportTop - halfH;
  }

  function stepEntityPhysics(entity, dt) {
    if (entity.wiggle > 0) entity.wiggle = Math.max(0, entity.wiggle - dt);
    if (entity.squash > 0) entity.squash *= Math.pow(0.002, dt);
    else entity.squash = 0;

    if (typeof entity.vx !== "number") entity.vx = 0;
    if (typeof entity.tilt !== "number") entity.tilt = 0;

    // Untouched sky objects float gently in place until a balloon is attached
    if (entity.entityType === "object" && !entity.hasBeenLifted && entity.attached.length === 0) {
      entity.physicsState = "floating";
      return false;
    }

    const forces = getEntityForces(entity);
    const supportY = getEntitySupportFloorY(entity);
    const count = entity.attached.length;
    const isOnSupport = entity.y >= supportY - 0.5;

    // Apply net vertical acceleration (gravity downward minus buoyant balloon lift upward)
    if (!isOnSupport || forces.canLift) {
      entity.vy += forces.accelY * dt;
    }

    // Subtle buoyant horizontal drift sway when airborne with balloons
    if (!isOnSupport && count > 0) {
      entity.vx += Math.sin(elapsed * 1.8 + (entity.uid || 0)) * (14 + count * 3) * dt;
    }

    // Smooth air drag & ground friction
    const vDragFactor = count === 0 ? 0.58 : Math.pow(0.24, Math.min(1.6, count * 0.42));
    entity.vy *= Math.pow(vDragFactor, dt);
    const hDragFactor = isOnSupport ? 0.04 : 0.22;
    entity.vx *= Math.pow(hDragFactor, dt);

    // Clamp terminal velocities for smooth readable motion
    const maxDown = count === 0 ? 520 : Math.max(115, 340 - count * 52);
    const maxUp = -210;
    entity.vy = clamp(entity.vy, maxUp, maxDown);
    entity.vx = clamp(entity.vx, -240, 240);

    // Integrate smooth position
    entity.x += entity.vx * dt;
    entity.y += entity.vy * dt;

    // Natural rotational sway tied to horizontal speed
    const targetTilt = clamp(entity.vx / 620, -0.18, 0.18);
    entity.tilt = lerp(entity.tilt, targetTilt, Math.min(1, dt * 8));

    // Soft ceiling keep-in-view cushion when rising so players can always release balloons
    const minTop = cameraY + 118;
    if (entity.y < minTop) {
      entity.y = minTop;
      if (entity.vy < 0) entity.vy = -entity.vy * 0.22;
    }

    // Floor / stack landing collision with natural bounce, squash, dust puff & thud
    let landed = false;
    if (entity.y >= supportY) {
      const impactVy = entity.vy;
      entity.y = supportY;

      if (impactVy > 58) {
        const intensity = clamp(impactVy / 420, 0.15, 1);
        const restitution = count === 0 ? 0.26 : 0.14;
        entity.vy = -impactVy * restitution;
        if (Math.abs(entity.vy) < 34) entity.vy = 0;
        entity.squash = Math.min(0.45, intensity * 0.42);
        entity.wiggle = Math.min(0.45, 0.14 + intensity * 0.3);
        const bottomY = supportY + getEntityHalfHeight(entity);
        spawnBurst(entity.x, bottomY, "#c3fae8", Math.round(4 + intensity * 6), 55 + intensity * 65);
        sfx.thud(intensity);
        landed = true;
      } else {
        entity.vy = 0;
      }
    }

    // Track readable state for badges & toolbar
    if (entity.y >= supportY - 1 && Math.abs(entity.vy) < 8 && !forces.canLift) {
      entity.physicsState = "grounded";
    } else if (forces.canLift) {
      entity.physicsState = "lifting";
    } else {
      entity.physicsState = "falling";
    }

    // Gentle breeze particles when actively lifting upward
    if (entity.physicsState === "lifting" && entity.vy < -15 && Math.random() < 0.09) {
      const halfH = getEntityHalfHeight(entity);
      addParticle(
        entity.x + (Math.random() - 0.5) * halfH * 1.1,
        entity.y + halfH,
        (Math.random() - 0.5) * 20,
        42,
        2.8,
        "#ffffff",
        0.34
      );
    }

    return landed;
  }

  function getEntityAttachAnchor(entity) {
    if (entity.entityType === "box") {
      return { x: entity.x, y: entity.y - entity.size / 2 };
    }
    return { x: entity.x, y: entity.y - entity.r * 0.9 };
  }

  function getAttachedBalloonWorldPos(entity, ab, index, total) {
    const anchor = getEntityAttachAnchor(entity);
    const spread = total <= 1 ? 0 : (index / (total - 1) - 0.5) * Math.min(92, total * 28);
    const arcLift = Math.abs(spread) * 0.16;
    const sway = Math.sin(elapsed * 2.1 + ab.phase) * 7;
    const bob = Math.cos(elapsed * 2.6 + ab.phase * 1.3) * 4;
    return {
      x: anchor.x + spread + sway,
      y: anchor.y - ab.tetherLen + arcLift + bob,
      ax: anchor.x,
      ay: anchor.y,
    };
  }

  function attachBalloonToEntity(entity, pal, r) {
    if (!entity) return;
    const usedPal = pal || BALLOON_PALETTES[Math.floor(Math.random() * BALLOON_PALETTES.length)];
    const usedR = r || (15 + Math.floor(Math.random() * 2) * 5);
    if (entity.attached.length >= MAX_ATTACHED_BALLOONS) {
      addPopup(entity.x, entity.y - 36, `MAX ${MAX_ATTACHED_BALLOONS} BALLOONS`, "#ffd43b", 14);
      return;
    }
    entity.attached.push({
      pal: usedPal,
      r: usedR,
      tetherLen: 46 + (entity.attached.length % 3) * 14,
      phase: Math.random() * Math.PI * 2,
    });
    entity.hasBeenLifted = true;
    entity.wiggle = 0.55;
    entity.squash = 0.18;
    const anchor = getEntityAttachAnchor(entity);
    addRipple(anchor.x, anchor.y, usedPal.main, 42);
    spawnBurst(anchor.x, anchor.y - 16, usedPal.light, 10, 130);
    sfx.attach(entity.attached.length);
    score += 10;
    roomBalloonsAttached += 1;

    const forces = getEntityForces(entity);
    const lifting = forces.canLift;
    if (lifting) {
      // Small upward tug impulse for crisp liftoff feel
      entity.vy = Math.min(entity.vy, -36);
    }
    const liftPct = Math.round((forces.liftForce / forces.gravityForce) * 100);
    addPopup(
      anchor.x,
      anchor.y - 30,
      lifting ? `LIFT OFF! ${liftPct}%` : `LIFT ${liftPct}%`,
      lifting ? "#80ed99" : usedPal.light,
      15
    );
    updateAttachToolbar();
  }

  function releaseBalloon(entity, index) {
    if (!entity || !entity.attached || index < 0 || index >= entity.attached.length) return;
    const total = entity.attached.length;
    const ab = entity.attached[index];
    const pos = getAttachedBalloonWorldPos(entity, ab, index, total);
    entity.attached.splice(index, 1);
    entity.wiggle = 0.45;
    const postForces = getEntityForces(entity);
    if (!postForces.canLift && entity.vy < 18) {
      // Slight release dip so the player immediately feels gravity take over
      entity.vy = Math.max(entity.vy, 18);
    }

    // Launch released balloon joyfully upward with wobble & ribbon trail
    releasedBalloons.push({
      x: pos.x,
      y: pos.y,
      vx: (Math.random() - 0.5) * 48 + (pos.x - pos.ax) * 0.9,
      vy: -135 - Math.random() * 65,
      r: ab.r,
      pal: ab.pal,
      bob: ab.phase,
      life: 4.5,
    });

    addRipple(pos.ax, pos.ay, "#ff6b6b", 44);
    addRipple(pos.x, pos.y, ab.pal.light, 36);
    spawnBurst(pos.x, pos.y + ab.r * 0.8, "#ffffff", 8, 120);
    spawnBurst(pos.x, pos.y, ab.pal.main, 10, 145);
    sfx.release();
    addPopup(pos.x, pos.y - ab.r - 10, "RELEASED!", "#ffe066", 15);
    updateAttachToolbar();
  }

  function releaseAllBalloons(entity) {
    if (!entity || !entity.attached.length) return;
    const count = entity.attached.length;
    for (let i = count - 1; i >= 0; i--) {
      releaseBalloon(entity, i);
    }
    addPopup(entity.x, entity.y - 44, `RELEASED ${count}!`, "#ffd43b", 18);
  }

  function updateAttachToolbar() {
    if (mode !== MODE.PLAYING || !selectedEntity) {
      attachToolbar.hidden = true;
      return;
    }
    // Check selected entity still exists
    const exists =
      groundBoxes.includes(selectedEntity) || objects.includes(selectedEntity);
    if (!exists) {
      selectedEntity = null;
      attachToolbar.hidden = true;
      return;
    }
    const count = selectedEntity.attached.length;
    const forces = getEntityForces(selectedEntity);
    const pct = Math.round((forces.liftForce / forces.gravityForce) * 100);
    let status = `${pct}% LIFT`;
    if (selectedEntity.physicsState === "lifting") status = `↑ LIFTING (${pct}%)`;
    else if (selectedEntity.physicsState === "falling") status = `↓ FALLING (${pct}%)`;
    else if (count === 0) status = `GROUNDED • 0/${selectedEntity.weight}`;
    attachInfo.textContent = `${selectedEntity.label} • ${status}`;
    btnReleaseOne.disabled = count === 0;
    btnReleaseAll.disabled = count === 0;
    btnAttachBalloon.disabled = count >= MAX_ATTACHED_BALLOONS;
    attachToolbar.hidden = false;
  }

  function hitTestCanvas(wx, wy) {
    // 1. Check attached balloons first (so players can click one directly to release it)
    const allInteractables = [...groundBoxes, ...objects];
    for (let eIdx = allInteractables.length - 1; eIdx >= 0; eIdx--) {
      const ent = allInteractables[eIdx];
      if (!ent.attached || !ent.attached.length) continue;
      for (let i = ent.attached.length - 1; i >= 0; i--) {
        const ab = ent.attached[i];
        const pos = getAttachedBalloonWorldPos(ent, ab, i, ent.attached.length);
        if (Math.hypot(wx - pos.x, wy - pos.y) <= ab.r + 10) {
          return { kind: "attachedBalloon", entity: ent, balloonIndex: i, wx: pos.x, wy: pos.y };
        }
      }
    }

    // 2. If an object is already selected, allow clicking a free floating sky balloon to attach it
    if (selectedEntity) {
      for (let i = partyBalloons.length - 1; i >= 0; i--) {
        const b = partyBalloons[i];
        const by = b.y + Math.cos(b.bob * 1.15) * 6;
        if (Math.hypot(wx - b.x, wy - by) <= b.r + 10) {
          return { kind: "skyBalloon", entity: b, index: i, wx: b.x, wy: by };
        }
      }
    }

    // 3. Check ground boxes
    for (let i = groundBoxes.length - 1; i >= 0; i--) {
      const gb = groundBoxes[i];
      const half = gb.size / 2 + 6;
      if (Math.abs(wx - gb.x) <= half && Math.abs(wy - gb.y) <= half) {
        return { kind: "object", entity: gb, wx: gb.x, wy: gb.y };
      }
    }

    // 4. Check object sprites (stars, gems, orbs)
    for (let i = objects.length - 1; i >= 0; i--) {
      const o = objects[i];
      const bobAmp = o.physicsState === "grounded" ? 0 : (o.physicsState === "floating" ? 5 : 2.5);
      const oy = o.y + Math.sin(o.bob) * bobAmp;
      if (Math.hypot(wx - o.x, wy - oy) <= o.r + 10) {
        return { kind: "object", entity: o, wx: o.x, wy: oy };
      }
    }

    // 5. Check free floating sky balloons (hint or select nearest)
    for (let i = partyBalloons.length - 1; i >= 0; i--) {
      const b = partyBalloons[i];
      const by = b.y + Math.cos(b.bob * 1.15) * 6;
      if (Math.hypot(wx - b.x, wy - by) <= b.r + 8) {
        return { kind: "freeBalloon", entity: b, index: i, wx: b.x, wy: by };
      }
    }

    return null;
  }

  function makePlatform(opts) {
    return {
      x: opts.x,
      y: opts.y,
      originX: opts.x,
      originY: opts.y,
      w: opts.w || 132,
      h: opts.h || 20,
      axis: opts.axis || "x",      // "x" = horizontal, "y" = vertical
      range: opts.range || 0,      // half-travel distance in px
      speed: opts.speed || 1.2,    // radians/sec for smooth sinusoidal motion
      phase: opts.phase || 0,
      dx: 0,
      dy: 0,
      vx: 0,
      vy: 0,
      color: opts.color || "#339af0",
      accent: opts.accent || "#a5d8ff",
      moving: opts.moving !== undefined ? opts.moving : true,
    };
  }

  function updateMovingPlatforms(dt) {
    for (const p of platforms) {
      if (!p.moving || p.range <= 0) {
        p.dx = 0;
        p.dy = 0;
        p.vx = 0;
        p.vy = 0;
        continue;
      }
      const prevX = p.x;
      const prevY = p.y;
      p.phase += p.speed * dt;
      const offset = Math.sin(p.phase) * p.range;
      if (p.axis === "x") {
        p.x = p.originX + offset;
        p.y = p.originY;
      } else {
        p.x = p.originX;
        p.y = p.originY + offset;
      }
      p.dx = p.x - prevX;
      p.dy = p.y - prevY;
      p.vx = dt > 0 ? p.dx / dt : 0;
      p.vy = dt > 0 ? p.dy / dt : 0;
    }
  }

  function drawTargetZone() {
    const wallW = getWallWidth();
    const y = roomTargetY;
    const bandH = 44;
    const holdRatio = clamp(roomHoldTimer / TARGET_HOLD_DURATION, 0, 1);
    const pulse = 0.22 + Math.sin(elapsed * 4.5) * 0.06;

    ctx.save();
    // Translucent goal zone band above target line
    const g = ctx.createLinearGradient(0, y - bandH, 0, y);
    g.addColorStop(0, "rgba(38, 196, 133, 0)");
    g.addColorStop(1, holdRatio > 0 ? `rgba(38, 196, 133, ${0.35 + holdRatio * 0.25})` : `rgba(255, 224, 102, ${pulse})`);
    ctx.fillStyle = g;
    ctx.fillRect(wallW, y - bandH, viewW - wallW * 2, bandH);

    // Live hold progress bar along target line
    if (holdRatio > 0) {
      ctx.fillStyle = "rgba(38, 196, 133, 0.9)";
      ctx.fillRect(wallW, y - 4, (viewW - wallW * 2) * holdRatio, 8);
    }

    // Glowing dashed target line
    ctx.setLineDash([12, 8]);
    ctx.lineDashOffset = -elapsed * 22;
    ctx.strokeStyle = holdRatio > 0 ? "#26c485" : "#ffe066";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(wallW, y);
    ctx.lineTo(viewW - wallW, y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Target badge pill
    const label = holdRatio > 0 ? `HOLD! ${Math.round(holdRatio * 100)}%` : "★ TARGET HEIGHT";
    ctx.font = '900 12px "Segoe UI", system-ui, sans-serif';
    const tw = ctx.measureText(label).width + 22;
    const bx = viewW - wallW - tw - 12;
    ctx.fillStyle = holdRatio > 0 ? "#0b8763" : "rgba(27, 40, 56, 0.85)";
    ctx.beginPath();
    ctx.roundRect(bx, y - 28, tw, 22, 11);
    ctx.fill();
    ctx.fillStyle = holdRatio > 0 ? "#ffffff" : "#ffe066";
    ctx.textAlign = "left";
    ctx.fillText(label, bx + 11, y - 13);
    ctx.restore();
  }

  function drawPlatformsAndObstacles() {
    // Static stage ledges / barrier obstacles
    for (const obs of obstacles) {
      const left = obs.x - obs.w / 2;
      const top = obs.y - obs.h / 2;
      ctx.save();
      // Drop shadow
      ctx.fillStyle = "rgba(14, 24, 42, 0.22)";
      ctx.beginPath();
      ctx.roundRect(left + 3, top + 5, obs.w, obs.h, 7);
      ctx.fill();

      // Main sturdy ledge body
      const g = ctx.createLinearGradient(left, top, left, top + obs.h);
      g.addColorStop(0, obs.colorTop || "#6c757d");
      g.addColorStop(1, obs.colorBot || "#343a40");
      ctx.fillStyle = g;
      ctx.strokeStyle = obs.border || "rgba(255, 255, 255, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(left, top, obs.w, obs.h, 7);
      ctx.fill();
      ctx.stroke();

      // Diagonal hazard/industrial accent stripe
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(left + 2, top + 2, obs.w - 4, obs.h - 4, 5);
      ctx.clip();
      ctx.fillStyle = obs.stripe || "rgba(255, 209, 102, 0.22)";
      for (let sx = left - 16; sx < left + obs.w + 16; sx += 24) {
        ctx.beginPath();
        ctx.moveTo(sx, top + obs.h);
        ctx.lineTo(sx + 10, top);
        ctx.lineTo(sx + 18, top);
        ctx.lineTo(sx + 8, top + obs.h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Bright top edge highlight
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      ctx.fillRect(left + 6, top + 2, obs.w - 12, 3);
      ctx.restore();
    }

    // Moving horizontal & vertical platforms with guide rails
    for (const p of platforms) {
      ctx.save();
      if (p.moving && p.range > 0) {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.36)";
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        if (p.axis === "x") {
          ctx.moveTo(p.originX - p.range, p.originY);
          ctx.lineTo(p.originX + p.range, p.originY);
        } else {
          ctx.moveTo(p.originX, p.originY - p.range);
          ctx.lineTo(p.originX, p.originY + p.range);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // End stop caps
        ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
        if (p.axis === "x") {
          ctx.beginPath();
          ctx.arc(p.originX - p.range, p.originY, 4.5, 0, Math.PI * 2);
          ctx.arc(p.originX + p.range, p.originY, 4.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(p.originX, p.originY - p.range, 4.5, 0, Math.PI * 2);
          ctx.arc(p.originX, p.originY + p.range, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const left = p.x - p.w / 2;
      const top = p.y - p.h / 2;

      // Shadow
      ctx.fillStyle = "rgba(10, 22, 40, 0.25)";
      ctx.beginPath();
      ctx.roundRect(left + 3, top + 5, p.w, p.h, 8);
      ctx.fill();

      // Platform body
      const pg = ctx.createLinearGradient(left, top, left, top + p.h);
      pg.addColorStop(0, p.accent);
      pg.addColorStop(0.32, p.color);
      pg.addColorStop(1, "#1b2838");
      ctx.fillStyle = pg;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(left, top, p.w, p.h, 8);
      ctx.fill();
      ctx.stroke();

      // Direction indicator chevrons
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.font = '900 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(p.axis === "x" ? "◀ ▶" : "▲ ▼", p.x, p.y + 4);
      ctx.restore();
    }
  }

  function resolveRectCollision(entity, rect, isMovingPlatform = false) {
    const eb = getEntityBounds(entity);
    const rLeft = rect.x - rect.w / 2;
    const rRight = rect.x + rect.w / 2;
    const rTop = rect.y - rect.h / 2;
    const rBottom = rect.y + rect.h / 2;

    const overlapX = Math.min(eb.right, rRight) - Math.max(eb.left, rLeft);
    const overlapY = Math.min(eb.bottom, rBottom) - Math.max(eb.top, rTop);
    if (overlapX <= 0 || overlapY <= 0) return false;

    if (overlapX < overlapY) {
      // Side collision: push entity cleanly out horizontally
      const dir = entity.x < rect.x ? -1 : 1;
      entity.x += dir * overlapX;
      if (isMovingPlatform && rect.vx) {
        entity.vx = rect.vx * 0.85 + dir * 24;
      } else {
        entity.vx = dir * Math.abs(entity.vx) * 0.4;
      }
      entity.wiggle = Math.max(entity.wiggle || 0, 0.14);
    } else if (entity.y < rect.y) {
      // Top surface collision: land solidly on top & ride along with moving platform
      entity.y = rTop - eb.hh;
      if (entity.vy > 60) {
        const intensity = clamp(entity.vy / 420, 0.15, 0.9);
        entity.squash = Math.max(entity.squash || 0, intensity * 0.35);
        spawnBurst(entity.x, rTop, "#ffffff", 4, 55);
        sfx.thud(intensity * 0.8);
      }
      if (entity.vy > (isMovingPlatform ? (rect.vy || 0) : 0)) {
        entity.vy = isMovingPlatform ? (rect.vy || 0) : 0;
      }
      if (isMovingPlatform) {
        entity.x += rect.dx || 0;
      }
      if (!getEntityForces(entity).canLift) {
        entity.physicsState = "grounded";
      }
    } else {
      // Bottom surface collision: block rising object so it cannot pass through!
      entity.y = rBottom + eb.hh;
      if (entity.vy < 0) {
        entity.vy = Math.abs(entity.vy) * 0.18;
        entity.wiggle = Math.max(entity.wiggle || 0, 0.12);
        spawnBurst(entity.x, rBottom, "#ffe066", 3, 45);
      }
      // Gentle friction carry if horizontal platform slides underneath
      if (isMovingPlatform && rect.dx) {
        entity.x += rect.dx * 0.35;
      }
    }
    return true;
  }

  function resolvePlatformAndObstacleCollisions(list) {
    for (const ent of list) {
      // First resolve against static stage ledges/obstacles
      for (const obs of obstacles) {
        resolveRectCollision(ent, obs, false);
      }
      // Then resolve against horizontal & vertical moving platforms
      for (const p of platforms) {
        resolveRectCollision(ent, p, true);
      }
      resolveWallAndFloorCollisions(ent);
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
    partyBalloons = [];
    releasedBalloons = [];
    boxes = [];
    groundBoxes = [];
    objects = [];
    hazards = [];
    particles = [];
    ripples = [];
    popups = [];
    selectedEntity = null;
    hoverInfo = null;
    attachToolbar.hidden = true;

    highestCoinY = -220;
    highestFuelY = -360;
    highestUpdraftY = -520;
    highestPartyBalloonY = -viewH - 40;
    highestBoxY = -viewH - 120;
    highestObjectY = -viewH - 60;
    highestHazardY = -430;

    initBackdrop();
    buildShowcaseSprites();
    populateAhead();
    updateHUD();
    updateStartBest();
  }

  function updateStartBest() {
    startBestLine.innerHTML = `Best Altitude: <strong>${records.bestAlt}m</strong> &nbsp;•&nbsp; Best Score: <strong>${records.bestScore}</strong>`;
  }

  function updateLevelButtons() {
    btnLvl1.classList.toggle("active", currentLevel === 1);
    btnLvl2.classList.toggle("active", currentLevel === 2);
    btnFreePlay.classList.toggle("active", currentLevel === 0);
    const inRoom = currentLevel === 1 || currentLevel === 2;
    targetMeter.hidden = !inRoom;
    fuelMeter.hidden = inRoom;
    windIndicator.hidden = mode !== MODE.PLAYING || inRoom;
    hudHearts.hidden = inRoom;
  }

  function setupRoomLevel(levelNum) {
    currentLevel = levelNum;
    platforms = [];
    obstacles = [];
    groundBoxes = [];
    objects = [];
    partyBalloons = [];
    releasedBalloons = [];
    boxes = [];
    coins = [];
    fuels = [];
    updrafts = [];
    hazards = [];
    particles = [];
    ripples = [];
    popups = [];
    selectedEntity = null;
    hoverInfo = null;
    roomHoldTimer = 0;
    roomElapsed = 0;
    roomBalloonsAttached = 0;
    roomRequiredObjects = [];
    wind = 0;
    windTarget = 0;

    cameraY = -viewH + FLOOR_HEIGHT + 16;
    const wallW = getWallWidth();
    const innerW = viewW - wallW * 2;
    const floorTopY = FLOOR_SURFACE_Y;
    const cx = viewW / 2;

    if (levelNum === 1) {
      // LEVEL 1: Easy Room — one colourful 2kg object & one clear target height
      roomTargetY = floorTopY - Math.max(210, Math.min(340, Math.round(viewH * 0.46)));
      const crate = makeGroundBox(
        cx,
        floorTopY - WEIGHT_TIERS[2].size / 2,
        WEIGHT_TIERS[2].size,
        BOX_PALETTES[1],
        "crate",
        0,
        "Blue Crate",
        2
      );
      crate.isTarget = true;
      groundBoxes.push(crate);
      roomRequiredObjects = [crate];

      // Auto-select the object so players can attach balloons immediately!
      selectedEntity = crate;

      // Floating spare balloons in easy reach inside the single screen
      spawnPartyBalloon(floorTopY - 165, { x: wallW + innerW * 0.24, sizeIdx: 1, palIdx: 0, showcase: true, driftAmp: 12 });
      spawnPartyBalloon(floorTopY - 195, { x: wallW + innerW * 0.76, sizeIdx: 1, palIdx: 2, showcase: true, driftAmp: 12 });
      spawnPartyBalloon(floorTopY - 120, { x: wallW + innerW * 0.36, sizeIdx: 0, palIdx: 1, showcase: true, driftAmp: 10 });
      spawnPartyBalloon(floorTopY - 125, { x: wallW + innerW * 0.64, sizeIdx: 2, palIdx: 3, showcase: true, driftAmp: 10 });
    } else if (levelNum === 2) {
      // LEVEL 2: Harder shifting stage geometry with horizontal & vertical moving platforms
      const arenaH = Math.max(360, viewH - FLOOR_HEIGHT - 120);
      roomTargetY = floorTopY - Math.round(arenaH * 0.8);

      // Two objects with DIFFERENT weights (2kg Medium Crate & 3kg Heavy Chest)
      const medCrate = makeGroundBox(
        wallW + innerW * 0.25,
        floorTopY - WEIGHT_TIERS[2].size / 2,
        WEIGHT_TIERS[2].size,
        BOX_PALETTES[2],
        "crate",
        0,
        "Gold Crate",
        2
      );
      const heavyChest = makeGroundBox(
        wallW + innerW * 0.72,
        floorTopY - WEIGHT_TIERS[3].size / 2,
        WEIGHT_TIERS[3].size,
        BOX_PALETTES[5],
        "gift",
        0,
        "Heavy Chest",
        3
      );
      medCrate.isTarget = true;
      heavyChest.isTarget = true;
      groundBoxes.push(medCrate, heavyChest);
      roomRequiredObjects = [medCrate, heavyChest];
      selectedEntity = heavyChest;

      // Static shifting stage ledges forming tighter corridors (all inside one screen)
      obstacles.push({
        x: wallW + innerW * 0.14,
        y: floorTopY - arenaH * 0.44,
        w: Math.max(92, innerW * 0.18),
        h: 22,
        colorTop: "#9c36b5",
        colorBot: "#5f2c82",
        stripe: "rgba(255, 224, 102, 0.28)",
      });
      obstacles.push({
        x: wallW + innerW * 0.86,
        y: floorTopY - arenaH * 0.58,
        w: Math.max(92, innerW * 0.18),
        h: 22,
        colorTop: "#e8590c",
        colorBot: "#a63a00",
        stripe: "rgba(255, 243, 191, 0.28)",
      });

      // Horizontal moving platform patrolling the mid-lower corridor
      const hPlatW = clamp(innerW * 0.22, 104, 175);
      platforms.push(
        makePlatform({
          x: cx,
          y: floorTopY - arenaH * 0.3,
          w: hPlatW,
          h: 20,
          axis: "x",
          range: Math.max(48, innerW * 0.24),
          speed: 1.35,
          phase: 0,
          color: "#22b8cf",
          accent: "#99e9f2",
        })
      );

      // Vertical moving platform patrolling the center-right lift shaft
      const vPlatW = clamp(innerW * 0.14, 78, 118);
      platforms.push(
        makePlatform({
          x: wallW + innerW * 0.52,
          y: floorTopY - arenaH * 0.56,
          w: vPlatW,
          h: 18,
          axis: "y",
          range: Math.max(42, arenaH * 0.14),
          speed: 1.55,
          phase: 1.2,
          color: "#ff6b6b",
          accent: "#ffc9c9",
        })
      );

      // Spinning pin hazard patrolling near the upper gap (pops 1 balloon & nudges object)
      hazards.push({
        type: "pin",
        x: cx,
        y: floorTopY - arenaH * 0.68,
        originX: cx,
        r: 17,
        angle: 0,
        spin: 2.2,
        driftAmp: Math.max(40, innerW * 0.18),
        driftSpeed: 1.15,
        phase: 0.4,
        cooldown: 0,
        hit: false,
      });

      // Colourful floating spare balloons around the Level 2 workshop
      spawnPartyBalloon(floorTopY - arenaH * 0.22, { x: wallW + innerW * 0.12, sizeIdx: 1, palIdx: 0, showcase: true, driftAmp: 8 });
      spawnPartyBalloon(floorTopY - arenaH * 0.25, { x: wallW + innerW * 0.88, sizeIdx: 2, palIdx: 4, showcase: true, driftAmp: 8 });
      spawnPartyBalloon(floorTopY - arenaH * 0.72, { x: wallW + innerW * 0.2,  sizeIdx: 0, palIdx: 1, showcase: true, driftAmp: 10 });
      spawnPartyBalloon(floorTopY - arenaH * 0.74, { x: wallW + innerW * 0.8,  sizeIdx: 1, palIdx: 3, showcase: true, driftAmp: 10 });
    }

    initBackdrop();
    updateAttachToolbar();
    updateLevelButtons();
    updateHUD();
  }

  function triggerVictory() {
    mode = MODE.VICTORY;
    sfx.setBurner(false);
    sfx.milestone();
    triggerShake(6, 0.22);

    // Celebratory confetti burst across the target zone
    const confettiColors = ["#ff6b6b", "#ffd43b", "#51cf66", "#339af0", "#cc5de8", "#ffffff"];
    for (let i = 0; i < 48; i++) {
      const col = confettiColors[i % confettiColors.length];
      addParticle(
        viewW * (0.2 + Math.random() * 0.6),
        roomTargetY + (Math.random() - 0.5) * 40,
        (Math.random() - 0.5) * 280,
        -180 - Math.random() * 140,
        4 + Math.random() * 4,
        col,
        1.1 + Math.random() * 0.6,
        260
      );
    }

    attachToolbar.hidden = true;
    victoryBadge.textContent = currentLevel === 1 ? "LEVEL 1 COMPLETE" : "LEVEL 2 COMPLETE";
    victoryTitle.textContent = currentLevel === 1 ? "Victory! 🎉" : "Master Lifter! 🏆";
    victorySubtitle.textContent =
      currentLevel === 1
        ? "Your 2kg crate reached the target height! Ready for moving platforms?"
        : "Both weighted objects cleared the shifting workshop!";
    victoryTime.textContent = `${roomElapsed.toFixed(1)}s`;
    victoryBalloons.textContent = `${roomBalloonsAttached}`;
    nextLevelBtn.hidden = currentLevel !== 1;
    victoryOverlay.hidden = false;
  }

  function launchLevel(levelNum) {
    sfx.unlock();
    victoryOverlay.hidden = true;
    startOverlay.hidden = true;
    pauseOverlay.hidden = true;
    gameOverOverlay.hidden = true;
    milestoneBanner.hidden = true;
    comboBadge.hidden = true;
    hud.hidden = false;
    touchControls.hidden = false;
    mode = MODE.PLAYING;

    if (levelNum === 0) {
      currentLevel = 0;
      platforms = [];
      obstacles = [];
      resetWorld();
      updateLevelButtons();
    } else {
      setupRoomLevel(levelNum);
    }
  }

  function startGame() {
    launchLevel(1);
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
    attachToolbar.hidden = true;
    comboBadge.hidden = true;
    pauseOverlay.hidden = true;
    selectedEntity = null;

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

    if (mode === MODE.PLAYING && selectedEntity) {
      if (code === "KeyB") {
        attachBalloonToEntity(selectedEntity);
        return;
      }
      if (code === "KeyR") {
        if (e.shiftKey) releaseAllBalloons(selectedEntity);
        else if (selectedEntity.attached.length > 0) {
          releaseBalloon(selectedEntity, selectedEntity.attached.length - 1);
        }
        return;
      }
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

    const rect = canvas.getBoundingClientRect();
    const wx = e.clientX - rect.left;
    const wy = e.clientY - rect.top + cameraY;
    mouseWorld.x = wx;
    mouseWorld.y = wy;
    mouseWorld.inside = true;

    const hit = hitTestCanvas(wx, wy);

    // Right-click releases an attached balloon
    if (e.button === 2) {
      if (hit && hit.kind === "attachedBalloon") {
        releaseBalloon(hit.entity, hit.balloonIndex);
      } else if (hit && hit.kind === "object" && hit.entity.attached.length > 0) {
        releaseBalloon(hit.entity, hit.entity.attached.length - 1);
      } else if (selectedEntity && selectedEntity.attached.length > 0) {
        releaseBalloon(selectedEntity, selectedEntity.attached.length - 1);
      }
      return;
    }

    // Left-click interactions: release attached balloon / attach sky balloon / select object
    if (hit) {
      if (hit.kind === "attachedBalloon") {
        selectedEntity = hit.entity;
        releaseBalloon(hit.entity, hit.balloonIndex);
        return;
      }
      if (hit.kind === "skyBalloon" && selectedEntity) {
        const b = hit.entity;
        partyBalloons.splice(hit.index, 1);
        attachBalloonToEntity(selectedEntity, b.pal, b.r);
        return;
      }
      if (hit.kind === "object") {
        if (selectedEntity !== hit.entity) {
          selectedEntity = hit.entity;
          hit.entity.wiggle = 0.35;
          addRipple(hit.wx, hit.wy, "#ffe066", 34);
          sfx.select();
          updateAttachToolbar();
          dragState = { active: true, entity: hit.entity, startX: wx, moved: false, id: e.pointerId, justSelected: true };
        } else {
          dragState = { active: true, entity: hit.entity, startX: wx, moved: false, id: e.pointerId, justSelected: false };
        }
        canvas.setPointerCapture?.(e.pointerId);
        return;
      }
      if (hit.kind === "freeBalloon") {
        addPopup(hit.wx, hit.wy - hit.entity.r - 8, "SELECT A BOX FIRST!", "#ffffff", 13);
        return;
      }
    }

    // Otherwise hold mouse in open sky to lift & glide the main hot-air balloon
    pointer.active = true;
    pointer.id = e.pointerId;
    pointer.x = e.clientX;
    canvas.setPointerCapture?.(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    const wx = e.clientX - rect.left;
    const wy = e.clientY - rect.top + cameraY;
    mouseWorld.x = wx;
    mouseWorld.y = wy;
    mouseWorld.inside = true;

    if (dragState.active && e.pointerId === dragState.id && dragState.entity) {
      if (Math.abs(wx - dragState.startX) > 7) dragState.moved = true;
      if (dragState.moved) {
        const dx = wx - dragState.entity.x;
        dragState.entity.vx = clamp(dx * 7.5, -240, 240);
        canvas.style.cursor = "grabbing";
      }
      return;
    }

    if (mode === MODE.PLAYING && !pointer.active) {
      hoverInfo = hitTestCanvas(wx, wy);
      canvas.style.cursor = hoverInfo ? "pointer" : "default";
    } else if (pointer.active) {
      canvas.style.cursor = "grabbing";
    }

    if (pointer.active && e.pointerId === pointer.id) {
      pointer.x = e.clientX;
    }
  });

  canvas.addEventListener("contextmenu", (e) => {
    e.preventDefault();
  });

  function releasePointer(e) {
    if (dragState.active && (e.pointerId === dragState.id || e.pointerId === undefined)) {
      const ds = dragState;
      dragState = { active: false, entity: null, startX: 0, moved: false, id: null };
      if (!ds.moved && !ds.justSelected && ds.entity && mode === MODE.PLAYING) {
        attachBalloonToEntity(ds.entity);
      }
      canvas.style.cursor = hoverInfo ? "pointer" : "default";
    }
    if (pointer.active && (e.pointerId === pointer.id || e.pointerId === undefined)) {
      pointer.active = false;
      pointer.id = null;
      canvas.style.cursor = hoverInfo ? "pointer" : "default";
    }
  }
  canvas.addEventListener("pointerup", releasePointer);
  canvas.addEventListener("pointercancel", releasePointer);
  canvas.addEventListener("pointerleave", (e) => {
    mouseWorld.inside = false;
    hoverInfo = null;
    releasePointer(e);
  });

  // Attach / Release Toolbar buttons
  btnAttachBalloon.addEventListener("click", (e) => {
    e.stopPropagation();
    sfx.unlock();
    if (selectedEntity) attachBalloonToEntity(selectedEntity);
  });
  btnReleaseOne.addEventListener("click", (e) => {
    e.stopPropagation();
    sfx.unlock();
    if (selectedEntity && selectedEntity.attached.length > 0) {
      releaseBalloon(selectedEntity, selectedEntity.attached.length - 1);
    }
  });
  btnReleaseAll.addEventListener("click", (e) => {
    e.stopPropagation();
    sfx.unlock();
    if (selectedEntity) releaseAllBalloons(selectedEntity);
  });
  btnDeselect.addEventListener("click", (e) => {
    e.stopPropagation();
    selectedEntity = null;
    updateAttachToolbar();
  });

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
  startBtn.addEventListener("click", () => launchLevel(1));
  startLvl2Btn.addEventListener("click", () => launchLevel(2));
  startFreeBtn.addEventListener("click", () => launchLevel(0));
  btnLvl1.addEventListener("click", () => launchLevel(1));
  btnLvl2.addEventListener("click", () => launchLevel(2));
  btnFreePlay.addEventListener("click", () => launchLevel(0));
  nextLevelBtn.addEventListener("click", () => launchLevel(2));
  replayLevelBtn.addEventListener("click", () => launchLevel(currentLevel || 1));
  victoryFreeBtn.addEventListener("click", () => launchLevel(0));
  retryBtn.addEventListener("click", () => launchLevel(currentLevel));
  resumeBtn.addEventListener("click", togglePause);
  restartFromPauseBtn.addEventListener("click", () => launchLevel(currentLevel));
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
      animateSprites(dt);
      updateClouds(dt);
      updateParticles(dt);
      return;
    }

    if (mode !== MODE.PLAYING) {
      animateSprites(dt);
      updateClouds(dt);
      updateParticles(dt);
      return;
    }

    // Smooth horizontal steering for the currently selected object (A/D or Left/Right)
    if (selectedEntity && (keys.left || keys.right || touchBtns.left || touchBtns.right)) {
      let objSteer = 0;
      if (keys.left || touchBtns.left) objSteer -= 1;
      if (keys.right || touchBtns.right) objSteer += 1;
      if (objSteer !== 0) {
        const massFactor = 1 / Math.sqrt(Math.max(1, selectedEntity.weight || 1));
        selectedEntity.vx += objSteer * 560 * massFactor * dt;
      }
    }

    // Smooth room level update branch (Level 1 Easy Room & Level 2 Moving Platforms)
    if (currentLevel === 1 || currentLevel === 2) {
      roomElapsed += dt;
      cameraY = -viewH + FLOOR_HEIGHT + 16;
      sfx.setBurner(false);

      // Continuously animate moving platforms
      updateMovingPlatforms(dt);

      // Spin hazards if present (e.g., Level 2)
      for (const h of hazards) {
        if (h.type === "pin") {
          h.angle += h.spin * dt;
          if (h.driftAmp > 0) {
            const wallW = getWallWidth();
            h.phase += h.driftSpeed * dt;
            h.x = clamp(h.originX + Math.sin(h.phase) * h.driftAmp, wallW + 28, viewW - wallW - 28);
          }
        }
      }

      // Gently animate spare floating balloons
      for (const b of partyBalloons) {
        b.bob += dt * 2.0;
        b.x = b.originX + Math.sin(b.bob * b.driftSpeed) * b.driftAmp;
      }

      // Update gravity + balloon lift physics on all room objects
      const sortedBoxes = [...groundBoxes].sort((a, b) => b.y - a.y);
      for (const gb of sortedBoxes) {
        stepEntityPhysics(gb, dt);
        resolveWallAndFloorCollisions(gb);
      }

      // Solid collision resolution: platforms, obstacles, walls, floor, and objects
      resolvePlatformAndObstacleCollisions(groundBoxes);
      resolveObjectToObjectCollisions(groundBoxes);
      resolvePlatformAndObstacleCollisions(groundBoxes);

      // Hazard bounce check (spinning pins gently pop 1 balloon & knock object sideways)
      for (const h of hazards) {
        if (h.type !== "pin") continue;
        for (const gb of groundBoxes) {
          const dist = Math.hypot(gb.x - h.x, gb.y - h.y);
          if (dist < gb.size * 0.52 + h.r) {
            const dx = gb.x - h.x || 1;
            gb.vx += Math.sign(dx) * 185;
            gb.vy = Math.max(gb.vy, 65);
            if (gb.attached.length > 0 && h.cooldown <= 0) {
              h.cooldown = 0.85;
              releaseBalloon(gb, gb.attached.length - 1);
              triggerShake(5, 0.16);
              addPopup(h.x, h.y - 26, "POPPED!", "#ff6b6b", 15);
            }
          }
        }
        if (h.cooldown > 0) h.cooldown = Math.max(0, h.cooldown - dt);
      }

      // Update released balloons floating skyward
      for (let i = releasedBalloons.length - 1; i >= 0; i--) {
        const rb = releasedBalloons[i];
        rb.bob += dt * 4.2;
        rb.life -= dt;
        rb.vx += Math.sin(rb.bob * 1.6) * 22 * dt;
        rb.vx *= Math.pow(0.5, dt);
        rb.vy -= 40 * dt;
        rb.x += rb.vx * dt;
        rb.y += rb.vy * dt;
        if (rb.life <= 0 || rb.y < cameraY - 120) {
          releasedBalloons.splice(i, 1);
        }
      }

      // Update ripple rings
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.life -= dt;
        const t = 1 - Math.max(0, rp.life / rp.maxLife);
        rp.r = 6 + (rp.maxR - 6) * t;
        if (rp.life <= 0) ripples.splice(i, 1);
      }

      // Check Target Height completion condition
      const totalReq = Math.max(1, roomRequiredObjects.length);
      let reachedCount = 0;
      for (const req of roomRequiredObjects) {
        if (req.y - req.size / 2 <= roomTargetY + 6) reachedCount++;
      }
      if (reachedCount === totalReq) {
        roomHoldTimer = Math.min(TARGET_HOLD_DURATION, roomHoldTimer + dt);
        if (roomHoldTimer >= TARGET_HOLD_DURATION) {
          triggerVictory();
        }
      } else {
        roomHoldTimer = Math.max(0, roomHoldTimer - dt * 1.5);
      }

      // Sync target progress HUD
      const pct = clamp(Math.round((roomHoldTimer / TARGET_HOLD_DURATION) * 100), 0, 100);
      targetLabel.textContent = `TARGET ${reachedCount}/${totalReq}`;
      targetFill.style.width = `${pct}%`;

      if (selectedEntity) updateAttachToolbar();
      updateClouds(dt);
      updateParticles(dt);
      hudAlt.textContent = `LVL ${currentLevel}`;
      hudScore.textContent = `${score}`;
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

    // Update colourful party balloons (collect/pop for bonus score)
    for (let i = partyBalloons.length - 1; i >= 0; i--) {
      const b = partyBalloons[i];
      b.bob += dt * 2.2;
      const bx = b.originX + Math.sin(b.bob * b.driftSpeed) * b.driftAmp;
      const by = b.y + Math.cos(b.bob * 1.15) * 6;
      b.x = bx;
      if (!b.popped && Math.hypot(balloon.x - bx, balloon.y - by) < balloon.radius + b.r) {
        b.popped = true;
        score += b.pts;
        sfx.coin(Math.min(5, combo + 1));
        spawnBurst(bx, by, b.pal.main, 12, 165);
        spawnBurst(bx, by, b.pal.light, 6, 110);
        addPopup(bx, by - 12, `POP! +${b.pts}`, b.pal.light, 16);
      }
      if (b.popped || b.y > cameraY + viewH + 160) {
        partyBalloons.splice(i, 1);
      }
    }

    // Update colourful parachute supply boxes
    for (let i = boxes.length - 1; i >= 0; i--) {
      const bx = boxes[i];
      bx.sway += dt * 2.1;
      const drawY = bx.y + Math.sin(bx.sway) * 6;
      if (!bx.collected && Math.hypot(balloon.x - bx.x, balloon.y - drawY) < balloon.radius + bx.size * 0.56) {
        bx.collected = true;
        score += bx.pts;
        balloon.fuel = Math.min(MAX_FUEL, balloon.fuel + 12);
        sfx.fuel();
        spawnBurst(bx.x, drawY, bx.pal.body, 12, 175);
        spawnBurst(bx.x, drawY, bx.pal.trim, 8, 125);
        addPopup(bx.x, drawY - 16, `+${bx.pts} BOX!`, "#ffe066", 17);
      }
      if (bx.collected || bx.y > cameraY + viewH + 180) {
        boxes.splice(i, 1);
      }
    }

    // Update colourful object sprites (stars, gems, orbs) — gravity & balloon lift physics
    for (let i = objects.length - 1; i >= 0; i--) {
      const o = objects[i];
      o.bob += dt * 2.9;
      o.angle += o.spin * dt;

      // Apply gravity vs buoyant balloon lifting force
      stepEntityPhysics(o, dt);
      if (o.hasBeenLifted || o.attached.length > 0) {
        resolveWallAndFloorCollisions(o);
      }

      const bobAmp = o.physicsState === "grounded" ? 0 : (o.physicsState === "floating" ? 5 : 2.5);
      const oy = o.y + Math.sin(o.bob) * bobAmp;
      // Only auto-collect untouched sky objects (so lifted/falling objects remain interactive!)
      if (!o.collected && !o.hasBeenLifted && o.attached.length === 0 && Math.hypot(balloon.x - o.x, balloon.y - oy) < balloon.radius + o.r + 6) {
        o.collected = true;
        if (selectedEntity === o) {
          selectedEntity = null;
          updateAttachToolbar();
        }
        combo += 1;
        comboTimer = 3.2;
        score += o.pts;
        sfx.coin(combo);
        const burstCol = o.kind === "star" ? "#ffd43b" : o.pal.main;
        spawnBurst(o.x, oy, burstCol, 12, 160);
        addPopup(o.x, oy - 12, `+${o.pts}`, "#ffffff", 16);
      }
      if (o.collected || o.y > cameraY + viewH + 180) {
        if (selectedEntity === o) {
          selectedEntity = null;
          updateAttachToolbar();
        }
        objects.splice(i, 1);
      }
    }

    // Update ground boxes with real gravity, buoyant lift force, stacking & landing bounce
    // Process bottom-to-top so stacked boxes settle accurately on each other
    const sortedBoxes = [...groundBoxes].sort((a, b) => b.y - a.y);
    for (const gb of sortedBoxes) {
      stepEntityPhysics(gb, dt);
      resolveWallAndFloorCollisions(gb);
    }

    // Animate horizontal & vertical moving platforms continuously
    updateMovingPlatforms(dt);

    // Solid object-to-object & platform/obstacle collision resolution
    const solidObjects = [...groundBoxes, ...objects.filter((o) => o.hasBeenLifted || o.attached.length > 0)];
    resolvePlatformAndObstacleCollisions(solidObjects);
    resolveObjectToObjectCollisions(solidObjects);
    resolvePlatformAndObstacleCollisions(solidObjects);
    for (const ent of solidObjects) {
      resolveWallAndFloorCollisions(ent);
    }

    // Update released balloons floating skyward
    for (let i = releasedBalloons.length - 1; i >= 0; i--) {
      const rb = releasedBalloons[i];
      rb.bob += dt * 4.2;
      rb.life -= dt;
      rb.vx += Math.sin(rb.bob * 1.6) * 22 * dt;
      rb.vx *= Math.pow(0.5, dt);
      rb.vy -= 40 * dt;
      rb.x += rb.vx * dt;
      rb.y += rb.vy * dt;
      if (Math.random() < 0.35) {
        addParticle(rb.x, rb.y + rb.r, (Math.random() - 0.5) * 18, 28, 2.5, rb.pal.light, 0.35);
      }
      if (rb.life <= 0 || rb.y < cameraY - 120) {
        releasedBalloons.splice(i, 1);
      }
    }

    // Update expanding ripple rings
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.life -= dt;
      const t = 1 - Math.max(0, rp.life / rp.maxLife);
      rp.r = 6 + (rp.maxR - 6) * t;
      if (rp.life <= 0) ripples.splice(i, 1);
    }

    // Keep attach toolbar synced with live lift status
    if (selectedEntity) updateAttachToolbar();

    // Update particles & floating popups
    updateParticles(dt);
    updateHUD();
  }

  function animateSprites(dt) {
    for (const b of partyBalloons) {
      b.bob += dt * 2.0;
      b.x = b.originX + Math.sin(b.bob * b.driftSpeed) * b.driftAmp;
    }
    for (const bx of boxes) {
      bx.sway += dt * 1.9;
    }
    for (const o of objects) {
      o.bob += dt * 2.7;
      o.angle += o.spin * dt;
    }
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

    // 6. Colourful hills, meadow floor, launch pad & ground boxes
    if (cameraY + viewH > -180) {
      drawGround();
    }
    for (const gb of groundBoxes) {
      const wig = gb.wiggle > 0 ? Math.sin(elapsed * 32) * gb.wiggle * 0.14 : 0;
      const tilt = (gb.tilt || 0) + wig;
      const sq = gb.squash || 0;
      ctx.save();
      if (sq > 0.005) {
        const pivotY = gb.y + gb.size / 2;
        ctx.translate(gb.x, pivotY);
        ctx.scale(1 + sq * 0.42, 1 - sq * 0.32);
        ctx.translate(-gb.x, -pivotY);
      }
      drawBoxSprite(gb.x, gb.y, gb.size, gb.pal, gb.style, gb.angle + tilt, false, 0);

      // Crisp weight badge directly on the box so heavier objects are instantly recognizable
      if (gb.weightTag) {
        const tier = WEIGHT_TIERS[clamp(gb.weight || 1, 1, 4)];
        ctx.save();
        ctx.translate(gb.x, gb.y);
        ctx.rotate(gb.angle + tilt);
        ctx.fillStyle = tier ? tier.badgeBg : "rgba(27, 40, 56, 0.85)";
        ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
        ctx.lineWidth = 1.6;
        const bw = gb.size >= 46 ? 34 : 28;
        const bh = 16;
        ctx.beginPath();
        ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.font = `900 ${gb.size >= 46 ? 10 : 9}px "Segoe UI", system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(gb.weightTag, 0, 3.5);
        ctx.restore();
      }
      ctx.restore();
    }

    // 6b. Static stage obstacles & continuously moving horizontal/vertical platforms
    drawPlatformsAndObstacles();

    // 6c. Room Target Height goal zone (Level 1 & Level 2)
    if (currentLevel === 1 || currentLevel === 2) {
      drawTargetZone();
    }

    // 7. Best altitude dashed record line (Free Play only)
    if (currentLevel === 0 && prevBestAlt >= 15) {
      const recY = -82 - prevBestAlt * PIXELS_PER_METER;
      if (recY > cameraY - 40 && recY < cameraY + viewH + 40) {
        drawRecordLine(recY, prevBestAlt);
      }
    }

    // 8. Thermal updraft rings
    for (const u of updrafts) {
      drawUpdraft(u);
    }

    // 8b. Colourful floating party balloons (small, medium, large)
    for (const b of partyBalloons) {
      drawPartyBalloon(b);
    }

    // 8c. Colourful parachute supply boxes (small, medium, large)
    for (const bx of boxes) {
      const by = bx.y + Math.sin(bx.sway) * 6;
      const tilt = Math.sin(bx.sway * 0.8) * 0.09;
      drawBoxSprite(bx.x, by, bx.size, bx.pal, bx.style, tilt, bx.hasParachute, bx.sway);
    }

    // 8d. Colourful object sprites (stars, crystal gems, striped orbs)
    for (const o of objects) {
      drawObjectSprite(o);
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

    // 12b. Attached balloons + tether strings, selection halos & hover previews
    drawAttachedBalloonSystems();

    // 12c. Released balloons floating freely upward
    for (const rb of releasedBalloons) {
      drawPartyBalloon(rb);
    }

    // 12d. Expanding attach/release ripple rings
    for (const rp of ripples) {
      const a = clamp(rp.life / rp.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a * 0.9;
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 3.5 * a + 1;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 13. Player Balloon (hidden during Level 1 / Level 2 room puzzles for uncluttered focus)
    if (currentLevel === 0 && (mode !== MODE.GAMEOVER || balloon.hearts > 0)) {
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

  function drawPartyBalloon(b) {
    const by = b.y + Math.cos(b.bob * 1.15) * 6;
    const sway = Math.sin(b.bob * 1.3) * 0.08;
    const r = b.r;
    ctx.save();
    ctx.translate(b.x, by);
    ctx.rotate(sway);

    // Curly string below balloon
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, r * 1.18);
    ctx.bezierCurveTo(-r * 0.45, r * 1.7, r * 0.45, r * 2.15, Math.sin(b.bob * 2) * r * 0.35, r * 2.65);
    ctx.stroke();

    // Soft outer halo
    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    ctx.beginPath();
    ctx.ellipse(0, 0, r + 4, r * 1.15 + 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Knot
    ctx.fillStyle = b.pal.dark;
    ctx.beginPath();
    ctx.moveTo(-r * 0.18, r * 1.05);
    ctx.lineTo(r * 0.18, r * 1.05);
    ctx.lineTo(r * 0.24, r * 1.24);
    ctx.lineTo(-r * 0.24, r * 1.24);
    ctx.closePath();
    ctx.fill();

    // Glossy balloon body
    const g = ctx.createRadialGradient(-r * 0.32, -r * 0.34, r * 0.12, 0, 0, r * 1.28);
    g.addColorStop(0, b.pal.light);
    g.addColorStop(0.55, b.pal.main);
    g.addColorStop(1, b.pal.dark);
    ctx.fillStyle = g;
    ctx.strokeStyle = "rgba(27, 40, 56, 0.25)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 1.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Specular shine
    ctx.fillStyle = "rgba(255, 255, 255, 0.58)";
    ctx.beginPath();
    ctx.ellipse(-r * 0.34, -r * 0.38, r * 0.2, r * 0.36, 0.42, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawBoxSprite(x, y, size, pal, style, angle, hasParachute, phase) {
    const half = size / 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle || 0);

    // Optional colourful striped parachute
    if (hasParachute) {
      const chW = size * 0.92;
      const chY = -half - size * 0.62;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-half * 0.72, -half);
      ctx.lineTo(-chW * 0.85, chY + 4);
      ctx.moveTo(half * 0.72, -half);
      ctx.lineTo(chW * 0.85, chY + 4);
      ctx.moveTo(0, -half);
      ctx.lineTo(0, chY + 2);
      ctx.stroke();

      // Dome canopy
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, chY + 6, chW, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = pal.trim;
      ctx.fill();
      ctx.clip();
      ctx.fillStyle = pal.body;
      ctx.fillRect(-chW * 0.42, chY - chW, chW * 0.84, chW + 10);
      ctx.restore();

      ctx.strokeStyle = "rgba(27, 40, 56, 0.3)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, chY + 6, chW, Math.PI, 0);
      ctx.closePath();
      ctx.stroke();
    }

    // Drop shadow when resting on the floor
    if (!hasParachute) {
      ctx.fillStyle = "rgba(18, 34, 52, 0.18)";
      ctx.beginPath();
      ctx.roundRect(-half + 2, -half + 3, size, size, 6);
      ctx.fill();
    }

    // Main box body
    const g = ctx.createLinearGradient(-half, -half, half, half);
    g.addColorStop(0, pal.trim);
    g.addColorStop(0.28, pal.body);
    g.addColorStop(1, pal.dark);
    ctx.fillStyle = g;
    ctx.strokeStyle = "rgba(27, 40, 56, 0.48)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-half, -half, size, size, 6);
    ctx.fill();
    ctx.stroke();

    if (style === "gift") {
      // Crossed gift ribbons
      const ribW = Math.max(5, size * 0.18);
      ctx.fillStyle = pal.ribbon;
      ctx.fillRect(-ribW / 2, -half + 1, ribW, size - 2);
      ctx.fillRect(-half + 1, -ribW / 2, size - 2, ribW);

      // Cute bow on top
      ctx.strokeStyle = pal.ribbon;
      ctx.lineWidth = Math.max(2.5, size * 0.08);
      ctx.beginPath();
      ctx.ellipse(-size * 0.16, -half - 3, size * 0.15, size * 0.09, -0.35, 0, Math.PI * 2);
      ctx.ellipse(size * 0.16, -half - 3, size * 0.15, size * 0.09, 0.35, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Inner wooden crate frame + diagonal brace
      const inset = Math.max(4, size * 0.14);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
      ctx.lineWidth = 2;
      ctx.strokeRect(-half + inset, -half + inset, size - inset * 2, size - inset * 2);
      ctx.beginPath();
      ctx.moveTo(-half + inset, -half + inset);
      ctx.lineTo(half - inset, half - inset);
      ctx.moveTo(half - inset, -half + inset);
      ctx.lineTo(-half + inset, half - inset);
      ctx.stroke();

      // Corner rivets
      ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
      const rv = half - inset * 0.55;
      for (const rx of [-rv, rv]) {
        for (const ry of [-rv, rv]) {
          ctx.beginPath();
          ctx.arc(rx, ry, Math.max(1.4, size * 0.045), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Top specular lip
    ctx.fillStyle = "rgba(255, 255, 255, 0.36)";
    ctx.fillRect(-half + 4, -half + 3, size - 8, Math.max(3, size * 0.1));

    ctx.restore();
  }

  function drawObjectSprite(o) {
    const bobAmp = o.physicsState === "grounded" ? 0 : (o.physicsState === "floating" ? 5 : 2.5);
    const oy = o.y + Math.sin(o.bob) * bobAmp;
    const r = o.r;
    const sq = o.squash || 0;
    ctx.save();
    ctx.translate(o.x, oy);
    if (sq > 0.005) {
      ctx.translate(0, r);
      ctx.scale(1 + sq * 0.4, 1 - sq * 0.3);
      ctx.translate(0, -r);
    }

    // Subtle soft glow
    ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
    ctx.beginPath();
    ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
    ctx.fill();

    if (o.kind === "star") {
      ctx.rotate(o.angle * 0.5);
      ctx.fillStyle = "#ffd43b";
      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r * 1.15 : r * 0.52;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fff9db";
      ctx.beginPath();
      ctx.arc(-r * 0.2, -r * 0.22, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
    } else if (o.kind === "gem") {
      ctx.rotate(Math.sin(o.bob * 0.9) * 0.12);
      const g = ctx.createLinearGradient(-r, -r, r, r);
      g.addColorStop(0, o.pal.light);
      g.addColorStop(0.5, o.pal.main);
      g.addColorStop(1, o.pal.dark);
      ctx.fillStyle = g;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.15);
      ctx.lineTo(r * 0.95, 0);
      ctx.lineTo(0, r * 1.15);
      ctx.lineTo(-r * 0.95, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner facet highlight
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.72);
      ctx.lineTo(r * 0.45, -r * 0.05);
      ctx.lineTo(0, r * 0.18);
      ctx.lineTo(-r * 0.45, -r * 0.05);
      ctx.closePath();
      ctx.fill();
    } else {
      // Colourful striped beach / toy orb
      ctx.rotate(o.angle * 0.7);
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-r, -r, r * 2, r * 2);

      const stripeColors = [o.pal.main, "#ffd43b", "#00bbf9"];
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = stripeColors[i];
        ctx.beginPath();
        ctx.ellipse((i - 1) * r * 0.65, 0, r * 0.42, r * 1.25, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.beginPath();
      ctx.arc(-r * 0.3, -r * 0.32, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = "rgba(27, 40, 56, 0.36)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawAttachedBalloonSystems() {
    const allInteractables = [...groundBoxes, ...objects];

    // Preview tether line when hovering over a free sky balloon with an object selected
    if (selectedEntity && hoverInfo && hoverInfo.kind === "skyBalloon") {
      const anchor = getEntityAttachAnchor(selectedEntity);
      ctx.save();
      ctx.setLineDash([7, 6]);
      ctx.strokeStyle = "#80ed99";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(anchor.x, anchor.y);
      ctx.lineTo(hoverInfo.wx, hoverInfo.wy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Draw hover / selection ring on boxes & objects
    for (const ent of allInteractables) {
      const isSelected = selectedEntity === ent;
      const isHovered = hoverInfo && hoverInfo.kind === "object" && hoverInfo.entity === ent;
      if (isSelected || isHovered) {
        const ringR = ent.entityType === "box" ? ent.size * 0.68 : ent.r + 11;
        const pulse = isSelected ? 1 + Math.sin(elapsed * 6) * 0.06 : 1;
        ctx.save();
        ctx.translate(ent.x, ent.y);
        ctx.scale(pulse, pulse);
        ctx.setLineDash([7, 5]);
        ctx.lineDashOffset = isSelected ? -elapsed * 26 : 0;
        ctx.strokeStyle = isSelected ? "#ffe066" : "rgba(255, 255, 255, 0.9)";
        ctx.lineWidth = isSelected ? 3.5 : 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Draw attached tether strings & balloons
      if (ent.attached && ent.attached.length > 0) {
        const total = ent.attached.length;
        for (let i = 0; i < total; i++) {
          const ab = ent.attached[i];
          const pos = getAttachedBalloonWorldPos(ent, ab, i, total);
          const isHoveredBall =
            hoverInfo &&
            hoverInfo.kind === "attachedBalloon" &&
            hoverInfo.entity === ent &&
            hoverInfo.balloonIndex === i;

          // Curved taut tether string
          ctx.save();
          ctx.strokeStyle = isHoveredBall ? "#ff6b6b" : "rgba(255, 255, 255, 0.92)";
          ctx.lineWidth = isHoveredBall ? 2.6 : 1.9;
          ctx.beginPath();
          ctx.moveTo(pos.ax, pos.ay);
          ctx.quadraticCurveTo(
            (pos.ax + pos.x) * 0.5 + Math.sin(elapsed * 2 + ab.phase) * 4,
            (pos.ay + pos.y) * 0.5,
            pos.x,
            pos.y + ab.r * 1.12
          );
          ctx.stroke();
          ctx.restore();

          // Balloon body
          drawPartyBalloon({
            x: pos.x,
            y: pos.y,
            r: ab.r,
            pal: ab.pal,
            bob: ab.phase + elapsed * 1.2,
          });

          // Snip/release hover feedback ring
          if (isHoveredBall) {
            ctx.save();
            ctx.setLineDash([5, 4]);
            ctx.strokeStyle = "#ff4d4f";
            ctx.lineWidth = 2.8;
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, ab.r + 7, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
            ctx.textAlign = "center";
            ctx.fillStyle = "#ffffff";
            ctx.strokeStyle = "rgba(20, 32, 48, 0.85)";
            ctx.lineWidth = 3;
            ctx.strokeText("✂", pos.x, pos.y - ab.r - 9);
            ctx.fillText("✂", pos.x, pos.y - ab.r - 9);
            ctx.restore();
          }
        }
      }

      // Compact live physics badge & force direction indicator below hovered, selected, or active objects
      if (isSelected || isHovered || (ent.attached && ent.attached.length > 0) || ent.physicsState === "falling") {
        const halfH = getEntityHalfHeight(ent);
        const badgeY = ent.y + halfH + 16;
        const count = ent.attached ? ent.attached.length : 0;
        const forces = getEntityForces(ent);
        const pct = Math.round((forces.liftForce / forces.gravityForce) * 100);
        const lifting = ent.physicsState === "lifting";
        const falling = ent.physicsState === "falling";

        let text = `${count}/${ent.weight}`;
        let bg = "rgba(27, 40, 56, 0.82)";
        let fg = "#ffe066";
        if (lifting) {
          text = `↑ ${pct}% LIFT`;
          bg = "rgba(24, 169, 153, 0.92)";
          fg = "#ffffff";
        } else if (falling) {
          text = count > 0 ? `↓ ${pct}%` : "↓ FALLING";
          bg = "rgba(229, 80, 57, 0.9)";
          fg = "#ffffff";
        } else if (count > 0) {
          text = `${count}🎈 ${pct}%`;
        }

        ctx.save();
        ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
        const tw = ctx.measureText(text).width + 14;
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.roundRect(ent.x - tw / 2, badgeY - 12, tw, 18, 9);
        ctx.fill();
        ctx.fillStyle = fg;
        ctx.textAlign = "center";
        ctx.fillText(text, ent.x, badgeY + 1);
        ctx.restore();
      }
    }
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
