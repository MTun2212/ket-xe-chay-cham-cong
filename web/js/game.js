/* Kẹt Xe Chạy Chấm Công — Core 60 FPS Game Engine & UI Controller */
(function () {
  "use strict";

  const STORAGE_KEY = "ket_xe_chay_cham_cong_save_v1";

  const BIKE_SPECS = [
    { id: "wave", cost: 0, color: "#dc2626", accent: "#f8fafc", speedMul: 1.0, steerMul: 1.0, nitroMul: 1.0, coinMul: 1.0, widthScale: 1.0, stats: [70, 75, 70] },
    { id: "vision", cost: 80, color: "#0284c7", accent: "#e0f2fe", speedMul: 1.04, steerMul: 1.24, nitroMul: 1.05, coinMul: 1.05, widthScale: 0.96, stats: [78, 96, 76] },
    { id: "cub", cost: 160, color: "#15803d", accent: "#fef3c7", speedMul: 1.02, steerMul: 1.15, nitroMul: 1.08, coinMul: 1.25, widthScale: 0.86, stats: [75, 90, 82] },
    { id: "winner", cost: 280, color: "#f59e0b", accent: "#111827", speedMul: 1.14, steerMul: 1.12, nitroMul: 1.35, coinMul: 1.15, widthScale: 0.98, stats: [98, 86, 98] }
  ];

  const ACH_REWARDS = {
    first_ontime: 30,
    rank_s: 50,
    coffee_addict: 30,
    silk_driver: 40,
    noel_worker: 50,
    clean_shoes: 45,
    endless_5k: 60,
    full_garage: 100
  };

  function defaultSave() {
    return {
      lang: "vi",
      muted: false,
      coins: 0,
      bestScore: 0,
      onTimeCount: 0,
      bestCheckInSeconds: null, // seconds after 08:00 (lower = faster!)
      totalNearMiss: 0,
      selectedBike: "wave",
      unlockedBikes: ["wave"],
      achievements: []
    };
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw);
      return Object.assign(defaultSave(), parsed);
    } catch {
      return defaultSave();
    }
  }

  function persistSave() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {}
  }

  let save = loadSave();

  // DOM references
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const hud = document.getElementById("hud");
  const controlsHint = document.getElementById("controlsHint");
  const menuOverlay = document.getElementById("menuOverlay");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const resultOverlay = document.getElementById("resultOverlay");
  const garageOverlay = document.getElementById("garageOverlay");
  const achievementsOverlay = document.getElementById("achievementsOverlay");
  const howtoOverlay = document.getElementById("howtoOverlay");
  const privacyOverlay = document.getElementById("privacyOverlay");

  const hudClock = document.getElementById("hudClock");
  const clockCard = document.getElementById("clockCard");
  const hudDeadline = document.getElementById("hudDeadline");
  const hudHearts = document.getElementById("hudHearts");
  const hudStageName = document.getElementById("hudStageName");
  const hudDistance = document.getElementById("hudDistance");
  const hudProgressFill = document.getElementById("hudProgressFill");
  const hudProgressBike = document.getElementById("hudProgressBike");
  const newsTicker = document.getElementById("newsTicker");
  const alertFill = document.getElementById("alertFill");
  const nitroFill = document.getElementById("nitroFill");
  const hudScore = document.getElementById("hudScore");
  const hudCombo = document.getElementById("hudCombo");
  const hudCoins = document.getElementById("hudCoins");
  const hintSpaceLabel = document.getElementById("hintSpaceLabel");

  // Layout & viewport
  let W = window.innerWidth;
  let H = window.innerHeight;
  let road = { left: 260, right: 940, width: 680, laneCount: 5, laneW: 136 };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const roadW = Math.min(Math.max(W * 0.56, 460), 740);
    const left = (W - roadW) / 2;
    road = {
      left,
      right: left + roadW,
      width: roadW,
      laneCount: 5,
      laneW: roadW / 5
    };
    if (game.player) {
      game.player.x = Math.max(road.left + 26, Math.min(road.right - 26, game.player.x));
      game.player.y = H - 120;
    }
  }

  // Input state
  const keys = { left: false, right: false, up: false, down: false };
  let pointerActive = false;
  let pointerTargetX = null;

  // Game runtime state
  const game = {
    state: "menu", // menu | playing | paused | result
    mode: "story", // story | endless | noel
    time: 0,
    scrollY: 0,
    distanceM: 0,
    targetDistanceM: 2500,
    clockSeconds: 5 * 60, // starts at 08:05:00 (300s after 08:00)
    deadlineSeconds: 30 * 60, // 08:30:00 (1800s after 08:00)
    baseSpeed: 390,
    speed: 390,
    score: 0,
    coinsRun: 0,
    combo: 1,
    comboTimer: 0,
    lives: 3,
    maxLives: 3,
    alertness: 100,
    nitro: 35,
    nitroActive: false,
    nitroTimer: 0,
    stageIdx: 0,
    rainIntensity: 0,
    targetRain: 0,
    shake: 0,
    hornCooldown: 0,
    spawnTimer: 0,
    itemTimer: 0,
    urgentNotified: false,
    nearMissCount: 0,
    coffeesRun: 0,
    potholesHit: 0,
    finishY: null,
    player: null,
    obstacles: [],
    items: [],
    particles: [],
    popups: [],
    rainDrops: [],
    snowFlakes: [],
    tickerTimer: 0
  };

  function t() {
    return window.I18N[save.lang] || window.I18N.vi;
  }

  function getSelectedBikeSpec() {
    return BIKE_SPECS.find((b) => b.id === save.selectedBike) || BIKE_SPECS[0];
  }

  function formatClock(secAfter8) {
    const clamped = Math.max(0, Math.floor(secAfter8));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    const hh = 8 + Math.floor(mins / 60);
    const mm = mins % 60;
    return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function formatShortClock(secAfter8) {
    const clamped = Math.max(0, Math.floor(secAfter8));
    const mins = Math.floor(clamped / 60);
    const hh = 8 + Math.floor(mins / 60);
    const mm = mins % 60;
    return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  }

  function laneCenter(laneIdx) {
    return road.left + (laneIdx + 0.5) * road.laneW;
  }

  function showTicker(msg, duration = 4.2) {
    newsTicker.textContent = msg;
    newsTicker.classList.remove("hidden");
    game.tickerTimer = duration;
  }

  function spawnPopup(x, y, text, color = "#fde047", scale = 1.0) {
    game.popups.push({ x, y, text, color, scale, life: 1.05, maxLife: 1.05 });
  }

  function spawnParticles(x, y, color, count = 12, speed = 140) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.35 + Math.random() * 0.85) * speed;
      game.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 2.5 + Math.random() * 4,
        color,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8
      });
    }
  }

  function resetAmbientWeather() {
    game.rainDrops = [];
    for (let i = 0; i < 110; i++) {
      game.rainDrops.push({
        x: Math.random() * W,
        y: Math.random() * H,
        len: 14 + Math.random() * 14,
        sp: 620 + Math.random() * 320
      });
    }
    game.snowFlakes = [];
    for (let i = 0; i < 70; i++) {
      game.snowFlakes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 1.5 + Math.random() * 2.8,
        sp: 55 + Math.random() * 65,
        drift: (Math.random() - 0.5) * 40
      });
    }
  }

  function startRun(mode) {
    game.mode = mode;
    game.state = "playing";
    game.distanceM = 0;
    game.targetDistanceM = 2500;
    game.clockSeconds = 5 * 60; // 08:05
    game.deadlineSeconds = 30 * 60; // 08:30
    game.score = 0;
    game.coinsRun = 0;
    game.combo = 1;
    game.comboTimer = 0;
    game.lives = 3;
    game.maxLives = 3;
    game.alertness = 100;
    game.nitro = 30;
    game.nitroActive = false;
    game.nitroTimer = 0;
    game.stageIdx = 0;
    game.rainIntensity = 0;
    game.targetRain = mode === "noel" ? 0.12 : 0;
    game.shake = 0;
    game.hornCooldown = 0;
    game.spawnTimer = 0.6;
    game.itemTimer = 1.6;
    game.urgentNotified = false;
    game.nearMissCount = 0;
    game.coffeesRun = 0;
    game.potholesHit = 0;
    game.finishY = null;
    game.obstacles = [];
    game.items = [];
    game.particles = [];
    game.popups = [];

    const spec = getSelectedBikeSpec();
    game.player = {
      x: laneCenter(2),
      y: H - 120,
      vx: 0,
      tilt: 0,
      w: 36 * spec.widthScale,
      h: 64,
      invuln: 1.2,
      nitroActive: false,
      bikeDef: spec
    };

    hideAllOverlays();
    hud.classList.remove("hidden");
    controlsHint.classList.remove("hidden");
    clockCard.classList.remove("urgent");

    if (mode === "endless") {
      hudDeadline.textContent = t().hudEndlessSub;
    } else {
      hudDeadline.textContent = t().hudDeadline;
    }

    showTicker(mode === "noel" ? t().tickers.noelStart : t().tickers.start, 4.6);
    window.soundEngine.setMuted(save.muted);
    window.soundEngine.startLoops();
    updateHud();
  }

  function triggerHornOrNitro() {
    if (game.state !== "playing") return;
    const spec = game.player.bikeDef;

    if (game.nitro >= 100 && !game.nitroActive) {
      game.nitro = 0;
      game.nitroActive = true;
      game.player.nitroActive = true;
      game.nitroTimer = 4.2 * spec.nitroMul;
      game.alertness = Math.min(100, game.alertness + 22);
      game.shake = 6;
      window.soundEngine.playNitro();
      showTicker(t().tickers.nitro, 3.0);
      spawnParticles(game.player.x, game.player.y + 24, "#fbbf24", 20, 210);
      return;
    }

    if (game.hornCooldown <= 0) {
      game.hornCooldown = 1.15;
      window.soundEngine.playHorn();
      const lines = t().popups.horn;
      const line = lines[Math.floor(Math.random() * lines.length)];
      spawnPopup(game.player.x, game.player.y - 46, "📣 " + line, "#38bdf8", 0.95);

      // Honking forces nearby Ninja Lead ahead to reveal their swerve direction early!
      for (const o of game.obstacles) {
        if (o.type === "ninja" && o.y < game.player.y && game.player.y - o.y < 360) {
          o.telegraphTimer = Math.max(o.telegraphTimer, 0.95);
        }
      }
    }
  }

  function spawnWave() {
    const progress = game.mode === "endless"
      ? Math.min(1.3, game.distanceM / 4500)
      : game.distanceM / game.targetDistanceM;

    const lanes = [0, 1, 2, 3, 4];
    // Shuffle lanes
    for (let i = lanes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
    }

    // Never block all 5 lanes! Always guarantee at least 2 open lanes for fair, thrilling weaving
    const maxObstacles = progress > 0.55 ? 3 : progress > 0.2 ? 2 : 2;
    const count = Math.random() < 0.45 ? Math.max(1, maxObstacles - 1) : maxObstacles;

    // Occasional intersection red-light row (leaves 2 open lanes clearly!)
    if (progress > 0.22 && Math.random() < 0.11) {
      const open1 = Math.floor(Math.random() * 5);
      const open2 = (open1 + 2) % 5;
      for (let ln = 0; ln < 5; ln++) {
        if (ln === open1 || ln === open2) continue;
        game.obstacles.push({
          type: "redlight",
          lane: ln,
          x: laneCenter(ln),
          y: -60,
          w: road.laneW * 0.78,
          h: 28,
          relSpeed: 0,
          passed: false
        });
      }
      return;
    }

    for (let k = 0; k < count; k++) {
      const ln = lanes[k];
      const r = Math.random();
      let o;

      if (r < 0.22) {
        // City Bus #19
        o = {
          type: "bus",
          lane: ln,
          x: laneCenter(ln),
          y: -140 - k * 45,
          w: Math.min(road.laneW * 0.76, 78),
          h: 158,
          relSpeed: 125 + Math.random() * 35,
          passed: false
        };
      } else if (r < 0.46) {
        // Ninja Lead! Blinks one way, swerves the opposite!
        let swerveDir = ln === 0 ? 1 : ln === 4 ? -1 : (Math.random() < 0.5 ? -1 : 1);
        const colors = ["#f472b6", "#c084fc", "#2dd4bf", "#fb7185"];
        o = {
          type: "ninja",
          lane: ln,
          targetLane: ln + swerveDir,
          x: laneCenter(ln),
          y: -90 - k * 55,
          w: 40,
          h: 66,
          color: colors[Math.floor(Math.random() * colors.length)],
          relSpeed: 165 + Math.random() * 35,
          blinkerSide: -swerveDir, // Iconic wrong-side blinker!
          swerveDir,
          swerveDone: false,
          telegraphTimer: 0,
          swerveTilt: 0,
          passed: false
        };
      } else if (r < 0.65 || (game.rainIntensity > 0.35 && r < 0.74)) {
        // Flooded Pothole
        o = {
          type: "pothole",
          lane: ln,
          x: laneCenter(ln),
          y: -70 - k * 35,
          w: Math.min(road.laneW * 0.66, 68),
          h: 46,
          relSpeed: 0,
          phase: Math.random() * 3,
          passed: false
        };
      } else if (r < 0.8) {
        // Cargo Tricycle (Xe Ba Gác)
        o = {
          type: "bagac",
          lane: ln,
          x: laneCenter(ln),
          y: -110 - k * 40,
          w: Math.min(road.laneW * 0.7, 66),
          h: 96,
          relSpeed: 110 + Math.random() * 25,
          passed: false
        };
      } else {
        // City Sedan / Taxi
        const carColors = ["#e2e8f0", "#93c5fd", "#cbd5e1", "#fde047", "#fca5a5"];
        const c = carColors[Math.floor(Math.random() * carColors.length)];
        o = {
          type: "sedan",
          lane: ln,
          x: laneCenter(ln),
          y: -115 - k * 45,
          w: Math.min(road.laneW * 0.68, 66),
          h: 108,
          color: c,
          isTaxi: c === "#fde047",
          relSpeed: 165 + Math.random() * 45,
          passed: false
        };
      }

      // Avoid immediate vertical overlap in same lane
      const overlap = game.obstacles.some((ex) => ex.lane === ln && Math.abs(ex.y - o.y) < 160);
      if (!overlap) game.obstacles.push(o);
    }
  }

  function spawnItem() {
    const ln = Math.floor(Math.random() * 5);
    const x = laneCenter(ln);
    // Avoid spawning right on top of a vehicle
    const blocked = game.obstacles.some((o) => Math.abs(o.x - x) < 42 && o.y < 80 && o.y > -120);
    if (blocked) return;

    const r = Math.random();
    let type = "coffee";
    if (game.lives < game.maxLives && r < 0.28) {
      type = "banhmi";
    } else if (r < 0.16) {
      type = "banhmi";
    } else if (r < 0.3) {
      type = "greenwave";
    }

    game.items.push({
      type,
      x,
      y: -50,
      r: 22,
      phase: Math.random() * 6
    });
  }

  function updateStageAndWeather(dt) {
    if (game.mode === "endless") {
      const lvl = Math.floor(game.distanceM / 900);
      game.stageIdx = lvl;
      game.targetRain = (lvl % 3 === 2) ? 0.82 : 0;
    } else {
      const pct = game.distanceM / game.targetDistanceM;
      const newStage = pct < 0.25 ? 0 : pct < 0.52 ? 1 : pct < 0.8 ? 2 : 3;
      if (newStage !== game.stageIdx) {
        game.stageIdx = newStage;
        const tk = t().tickers;
        if (newStage === 1) showTicker(tk.stage2, 3.8);
        if (newStage === 2) showTicker(game.mode === "noel" ? tk.noelStage3 : tk.stage3, 4.2);
        if (newStage === 3) showTicker(tk.stage4, 4.2);
      }
      if (game.mode === "noel") {
        game.targetRain = game.stageIdx === 2 ? 0.45 : 0.12;
      } else {
        game.targetRain = game.stageIdx === 2 ? 0.9 : game.stageIdx === 3 ? 0.3 : 0;
      }
    }
    game.rainIntensity += (game.targetRain - game.rainIntensity) * Math.min(1, dt * 1.4);
  }

  function updatePlaying(dt) {
    const p = game.player;
    const spec = p.bikeDef;

    game.time += dt;
    if (game.hornCooldown > 0) game.hornCooldown -= dt;
    if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 24);
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);

    if (game.tickerTimer > 0) {
      game.tickerTimer -= dt;
      if (game.tickerTimer <= 0) newsTicker.classList.add("hidden");
    }

    // Nitro handling
    if (game.nitroActive) {
      game.nitroTimer -= dt;
      if (game.nitroTimer <= 0) {
        game.nitroActive = false;
        p.nitroActive = false;
      }
    }

    // Combo decay
    if (game.comboTimer > 0) {
      game.comboTimer -= dt;
      if (game.comboTimer <= 0) game.combo = 1;
    }

    // Speed control
    const progressFactor = game.mode === "endless"
      ? Math.min(1.55, 1 + game.distanceM / 6000)
      : 1 + (game.distanceM / game.targetDistanceM) * 0.32;

    let desiredSpeed = 405 * spec.speedMul * progressFactor;
    if (keys.up) desiredSpeed *= 1.24;
    if (keys.down) desiredSpeed *= 0.66;
    if (game.alertness < 25) desiredSpeed *= 0.82;
    if (game.nitroActive) desiredSpeed = 760 * spec.speedMul;

    game.speed += (desiredSpeed - game.speed) * Math.min(1, dt * 6.5);
    game.scrollY += game.speed * dt;

    // Distance & Morning Clock (1 real second ≈ 18.5 morning seconds → 25 min deadline ≈ 81 real seconds!)
    const metersDelta = (game.speed / 12.2) * dt;
    game.distanceM += metersDelta;
    game.score += metersDelta * 1.25 * game.combo * (keys.up || game.nitroActive ? 1.3 : 1);

    if (game.mode !== "endless") {
      game.clockSeconds += dt * 18.2;
      if (!game.urgentNotified && game.clockSeconds >= 26 * 60) {
        game.urgentNotified = true;
        clockCard.classList.add("urgent");
        showTicker(t().tickers.urgent, 4.0);
      }
      if (game.clockSeconds >= game.deadlineSeconds && game.distanceM < game.targetDistanceM) {
        finishRun(false, "late");
        return;
      }
    } else {
      game.clockSeconds += dt * 12;
    }

    // Alertness gentle drain (morning drowsiness!)
    if (!game.nitroActive) {
      const drain = (game.rainIntensity > 0.4 ? 3.9 : 3.0) * dt;
      game.alertness = Math.max(0, game.alertness - drain);
      if (game.alertness <= 0) {
        finishRun(false, "sleep");
        return;
      }
    }

    // Steering physics (keyboard + optional mouse/touch drag)
    const steerPower = 480 * spec.steerMul * (game.rainIntensity > 0.45 ? 0.92 : 1.0);
    let targetVx = 0;
    if (keys.left) targetVx -= steerPower;
    if (keys.right) targetVx += steerPower;

    if (pointerActive && pointerTargetX !== null && !keys.left && !keys.right) {
      const dx = pointerTargetX - p.x;
      targetVx = Math.max(-steerPower * 1.15, Math.min(steerPower * 1.15, dx * 8.5));
    }

    p.vx += (targetVx - p.vx) * Math.min(1, dt * 14);
    p.x += p.vx * dt;
    const margin = p.w * 0.55 + 10;
    if (p.x < road.left + margin) { p.x = road.left + margin; p.vx = 0; }
    if (p.x > road.right - margin) { p.x = road.right - margin; p.vx = 0; }
    p.tilt = (p.vx / 520) * 0.22;

    // Road exhaust / wet spray particles
    if (Math.random() < (game.nitroActive ? 0.85 : 0.35)) {
      game.particles.push({
        x: p.x + (Math.random() - 0.5) * 10,
        y: p.y + p.h * 0.48,
        vx: (Math.random() - 0.5) * 30,
        vy: 90 + Math.random() * 80,
        r: game.nitroActive ? 4.5 : 2.8,
        color: game.nitroActive ? "#fbbf24" : (game.rainIntensity > 0.35 ? "#93c5fd" : "rgba(226,232,240,0.4)"),
        life: 0.32,
        maxLife: 0.32
      });
    }

    updateStageAndWeather(dt);

    // Finish gate spawn for Story / Noel mode
    if (game.mode !== "endless" && game.finishY === null && game.distanceM >= game.targetDistanceM - 95) {
      game.finishY = -120;
    }
    if (game.finishY !== null) {
      game.finishY += game.speed * dt;
      if (game.finishY >= p.y - 20) {
        finishRun(true, "win");
        return;
      }
    }

    // Spawning traffic & collectibles (pause spawning right before finish gate)
    if (game.finishY === null) {
      game.spawnTimer -= dt;
      if (game.spawnTimer <= 0) {
        spawnWave();
        const baseInterval = game.mode === "endless"
          ? Math.max(0.56, 1.15 - game.distanceM / 9500)
          : Math.max(0.68, 1.15 - (game.distanceM / game.targetDistanceM) * 0.36);
        game.spawnTimer = baseInterval * (0.85 + Math.random() * 0.3);
      }

      game.itemTimer -= dt;
      if (game.itemTimer <= 0) {
        spawnItem();
        game.itemTimer = 1.65 + Math.random() * 1.15;
      }
    }

    // Update obstacles + Ninja Lead fake-blinker swerve + collisions + Near-Miss!
    for (let i = game.obstacles.length - 1; i >= 0; i--) {
      const o = game.obstacles[i];
      const moveSpeed = Math.max(120, game.speed - o.relSpeed);
      o.y += moveSpeed * dt;

      // Ninja Lead behavior: telegraph warning, then sudden lane swerve!
      if (o.type === "ninja" && !o.swerveDone) {
        const distY = p.y - o.y;
        if (distY < 390 && distY > 170 && o.telegraphTimer === 0) {
          o.telegraphTimer = 0.72;
        }
        if (o.telegraphTimer > 0) {
          o.telegraphTimer -= dt;
          if (o.telegraphTimer <= 0) {
            o.swerveDone = true;
            o.swerving = true;
            spawnPopup(o.x, o.y - 38, t().popups.ninjaFake, "#f472b6", 0.85);
          }
        }
      }
      if (o.swerving) {
        const destX = laneCenter(o.targetLane);
        const dx = destX - o.x;
        if (Math.abs(dx) < 3) {
          o.x = destX;
          o.lane = o.targetLane;
          o.swerving = false;
          o.swerveTilt = 0;
        } else {
          o.x += Math.sign(dx) * Math.min(Math.abs(dx), 290 * dt);
          o.swerveTilt = Math.sign(dx) * 0.22;
        }
      }

      // Collision AABB (generous fair player hitbox!)
      const dx = Math.abs(p.x - o.x);
      const dy = Math.abs(p.y - o.y);
      const hitW = (p.w * 0.76 + o.w * 0.82) * 0.5;
      const hitH = (p.h * 0.78 + o.h * 0.82) * 0.5;

      if (dx < hitW && dy < hitH) {
        if (game.nitroActive) {
          // Nitro blasts cleanly past obstacles with sparks!
          if (!o.blasted) {
            o.blasted = true;
            game.score += 120;
            spawnParticles(o.x, o.y, "#fbbf24", 14, 180);
            window.soundEngine.playNearMiss(game.combo);
          }
        } else if (o.type === "pothole") {
          if (!o.hit) {
            o.hit = true;
            game.potholesHit++;
            game.speed *= 0.62;
            game.alertness = Math.max(5, game.alertness - 14);
            game.combo = 1;
            game.shake = 7;
            window.soundEngine.playSplash();
            spawnParticles(p.x, p.y, "#38bdf8", 18, 175);
            spawnPopup(p.x, p.y - 36, t().popups.pothole, "#7dd3fc", 1.0);
          }
        } else if (p.invuln <= 0) {
          // Vehicle / barricade collision
          game.lives -= 1;
          p.invuln = 1.65;
          game.speed *= 0.5;
          game.combo = 1;
          game.shake = 14;
          window.soundEngine.playCrash();
          spawnParticles(p.x, p.y, "#ef4444", 22, 210);
          spawnPopup(p.x, p.y - 42, t().popups.hit, "#fca5a5", 1.15);
          if (game.lives <= 0) {
            finishRun(false, "crash");
            return;
          }
        }
      } else if (!o.passed && o.y > p.y + p.h * 0.4 && o.type !== "pothole") {
        // Check Near-Miss!
        o.passed = true;
        if (dx < hitW + 46) {
          game.nearMissCount++;
          game.combo = Math.min(4, game.combo + 1);
          game.comboTimer = 4.2;
          const pts = 90 * game.combo;
          game.score += pts;
          game.nitro = Math.min(100, game.nitro + 12);
          game.alertness = Math.min(100, game.alertness + 4);
          game.coinsRun += Math.round(2 * spec.coinMul);
          window.soundEngine.playNearMiss(game.combo);
          const phrases = t().popups.nearmiss;
          const label = phrases[Math.floor(Math.random() * phrases.length)];
          spawnPopup(p.x, p.y - 48, `${label} +${pts}`, "#fde047", 1.02);
          spawnParticles(p.x + (o.x > p.x ? 16 : -16), p.y, "#fef08a", 8, 120);
        }
      }

      if (o.y > H + 220) {
        game.obstacles.splice(i, 1);
      }
    }

    // Update collectibles
    for (let i = game.items.length - 1; i >= 0; i--) {
      const it = game.items[i];
      it.y += game.speed * 0.92 * dt;

      const dist = Math.hypot(p.x - it.x, p.y - it.y);
      if (dist < 42) {
        if (it.type === "coffee") {
          game.coffeesRun++;
          game.alertness = Math.min(100, game.alertness + 28);
          game.nitro = Math.min(100, game.nitro + 34);
          const c = Math.round(8 * spec.coinMul);
          game.coinsRun += c;
          game.score += 100 * game.combo;
          window.soundEngine.playCoffee();
          spawnPopup(it.x, it.y - 20, t().popups.coffee, "#fbbf24", 1.05);
          spawnParticles(it.x, it.y, "#fbbf24", 14, 140);
        } else if (it.type === "banhmi") {
          window.soundEngine.playBanhMi();
          if (game.lives < game.maxLives) {
            game.lives++;
            spawnPopup(it.x, it.y - 20, t().popups.banhmi, "#4ade80", 1.05);
          } else {
            game.score += 150 * game.combo;
            game.coinsRun += Math.round(6 * spec.coinMul);
            spawnPopup(it.x, it.y - 20, t().popups.banhmiFull, "#86efac", 1.0);
          }
          spawnParticles(it.x, it.y, "#4ade80", 14, 140);
        } else {
          // Green wave boost
          game.combo = Math.min(4, game.combo + 1);
          game.comboTimer = 5.5;
          game.nitro = Math.min(100, game.nitro + 22);
          game.score += 140 * game.combo;
          game.coinsRun += Math.round(5 * spec.coinMul);
          window.soundEngine.playNearMiss(4);
          spawnPopup(it.x, it.y - 20, t().popups.greenwave, "#38bdf8", 1.08);
          spawnParticles(it.x, it.y, "#38bdf8", 14, 160);
        }
        game.items.splice(i, 1);
        continue;
      }

      if (it.y > H + 80) game.items.splice(i, 1);
    }

    // Update particles & floating popups
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const pt = game.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) game.particles.splice(i, 1);
    }
    for (let i = game.popups.length - 1; i >= 0; i--) {
      const pp = game.popups[i];
      pp.y -= 52 * dt;
      pp.life -= dt;
      if (pp.life <= 0) game.popups.splice(i, 1);
    }

    // Weather drops
    for (const d of game.rainDrops) {
      d.x -= 130 * dt;
      d.y += d.sp * dt;
      if (d.y > H) { d.y = -20; d.x = Math.random() * (W + 140); }
    }
    if (game.mode === "noel") {
      for (const s of game.snowFlakes) {
        s.x += s.drift * dt;
        s.y += s.sp * dt;
        if (s.y > H) { s.y = -10; s.x = Math.random() * W; }
      }
    }

    window.soundEngine.updateAmbient(Math.min(1, (game.speed - 250) / 450), game.rainIntensity, game.nitroActive);
    updateHud();
  }

  function updateHud() {
    hudClock.textContent = formatClock(game.clockSeconds);
    hudScore.textContent = Math.floor(game.score).toLocaleString();
    hudCoins.textContent = game.coinsRun;

    // Hearts / Banh Mi shield
    let heartsHtml = "";
    for (let i = 0; i < game.maxLives; i++) {
      heartsHtml += `<span class="heart-slot ${i < game.lives ? "" : "empty"}">🥖</span>`;
    }
    hudHearts.innerHTML = heartsHtml;

    // Stage & distance
    if (game.mode === "endless") {
      hudStageName.textContent = t().endlessStage + (game.stageIdx + 1);
      hudDistance.textContent = `${(game.distanceM / 1000).toFixed(2)} km`;
      const pct = ((game.distanceM % 900) / 900) * 100;
      hudProgressFill.style.width = pct + "%";
      hudProgressBike.style.left = pct + "%";
    } else {
      const list = game.mode === "noel" ? t().noelStages : t().stages;
      hudStageName.textContent = list[Math.min(game.stageIdx, list.length - 1)];
      const pct = Math.min(100, (game.distanceM / game.targetDistanceM) * 100);
      hudDistance.textContent = `${(game.distanceM / 1000).toFixed(2)} / ${(game.targetDistanceM / 1000).toFixed(1)} km`;
      hudProgressFill.style.width = pct + "%";
      hudProgressBike.style.left = pct + "%";
    }

    // Alertness & Nitro bars
    alertFill.style.width = Math.max(0, Math.min(100, game.alertness)) + "%";
    const nitroPct = game.nitroActive ? (game.nitroTimer / (4.2 * game.player.bikeDef.nitroMul)) * 100 : game.nitro;
    nitroFill.style.width = Math.max(0, Math.min(100, nitroPct)) + "%";
    if (game.nitro >= 100 || game.nitroActive) {
      nitroFill.classList.add("ready");
      hintSpaceLabel.textContent = t().hintNitroReady;
    } else {
      nitroFill.classList.remove("ready");
      hintSpaceLabel.textContent = t().hintHorn;
    }

    if (game.combo > 1) {
      hudCombo.textContent = "x" + game.combo;
      hudCombo.classList.remove("hidden");
    } else {
      hudCombo.classList.add("hidden");
    }
  }

  function unlockAchievement(id, newlyUnlocked) {
    if (save.achievements.includes(id)) return;
    save.achievements.push(id);
    const bonus = ACH_REWARDS[id] || 25;
    save.coins += bonus;
    const def = t().achievements.find((a) => a.id === id);
    if (def) newlyUnlocked.push(`${def.icon} ${def.title} (+${bonus} 🪙)`);
  }

  function finishRun(won, reason) {
    game.state = "result";
    window.soundEngine.stopLoops();

    const finalScore = Math.floor(game.score) + (won ? Math.max(0, Math.floor((game.deadlineSeconds - game.clockSeconds) * 4)) : 0);
    const completionBonus = won ? 35 : Math.floor(game.distanceM / 250) * 4;
    const totalCoinsEarned = game.coinsRun + completionBonus;

    save.coins += totalCoinsEarned;
    save.totalNearMiss += game.nearMissCount;
    if (finalScore > save.bestScore) save.bestScore = finalScore;
    if (won) {
      save.onTimeCount++;
      if (save.bestCheckInSeconds === null || game.clockSeconds < save.bestCheckInSeconds) {
        save.bestCheckInSeconds = Math.floor(game.clockSeconds);
      }
    }

    // Evaluate achievements
    const newlyUnlocked = [];
    if (won) unlockAchievement("first_ontime", newlyUnlocked);
    if (won && game.clockSeconds <= 23 * 60) unlockAchievement("rank_s", newlyUnlocked);
    if (game.coffeesRun >= 10) unlockAchievement("coffee_addict", newlyUnlocked);
    if (game.nearMissCount >= 15) unlockAchievement("silk_driver", newlyUnlocked);
    if (won && game.mode === "noel") unlockAchievement("noel_worker", newlyUnlocked);
    if (won && game.potholesHit === 0) unlockAchievement("clean_shoes", newlyUnlocked);
    if (game.mode === "endless" && finalScore >= 5000) unlockAchievement("endless_5k", newlyUnlocked);
    if (save.unlockedBikes.length >= BIKE_SPECS.length) unlockAchievement("full_garage", newlyUnlocked);

    persistSave();

    // Populate Result UI
    const resBadge = document.getElementById("resultBadge");
    const resIcon = document.getElementById("resultIcon");
    const resTitle = document.getElementById("resultTitle");
    const resQuote = document.getElementById("resultQuote");
    const resUnlock = document.getElementById("resultUnlock");

    const R = t().results;
    if (won) {
      window.soundEngine.playCheckInWin();
      const rank = game.clockSeconds <= 23 * 60 ? "RANK S" : game.clockSeconds <= 26.5 * 60 ? "RANK A" : "RANK B";
      resBadge.textContent = rank;
      resBadge.classList.remove("fail");
      resIcon.textContent = game.mode === "noel" ? "🎄✅" : "🎉✅";
      resTitle.textContent = game.mode === "noel" ? R.winNoelTitle : R.winTitle;
      const quotes = game.mode === "noel" ? R.noelWinQuotes : R.winQuotes;
      resQuote.textContent = `"${quotes[Math.floor(Math.random() * quotes.length)]}"`;
    } else {
      window.soundEngine.playFail();
      resBadge.textContent = game.mode === "endless" ? "ENDLESS" : "LATE / FAIL";
      resBadge.classList.toggle("fail", game.mode !== "endless");
      resIcon.textContent = reason === "sleep" ? "😴" : reason === "late" ? "⏰💸" : "💥🛵";
      if (game.mode === "endless") {
        resTitle.textContent = R.endlessTitle;
      } else if (reason === "late") {
        resTitle.textContent = R.lateTitle;
      } else if (reason === "sleep") {
        resTitle.textContent = R.sleepTitle;
      } else {
        resTitle.textContent = R.crashTitle;
      }
      resQuote.textContent = `"${R.failQuotes[Math.floor(Math.random() * R.failQuotes.length)]}"`;
    }

    document.getElementById("resScore").textContent = finalScore.toLocaleString();
    document.getElementById("resClock").textContent = game.mode === "endless"
      ? `${(game.distanceM / 1000).toFixed(2)} km`
      : formatClock(game.clockSeconds);
    document.getElementById("resNearMiss").textContent = game.nearMissCount;
    document.getElementById("resCoinsEarned").textContent = "+" + totalCoinsEarned;

    if (newlyUnlocked.length > 0) {
      resUnlock.textContent = "🏆 " + newlyUnlocked.join("  •  ");
      resUnlock.classList.remove("hidden");
    } else {
      resUnlock.classList.add("hidden");
    }

    hud.classList.add("hidden");
    controlsHint.classList.add("hidden");
    resultOverlay.classList.remove("hidden");
    refreshMenuStats();
  }

  function render() {
    ctx.save();
    if (game.shake > 0.2) {
      const sx = (Math.random() - 0.5) * game.shake;
      const sy = (Math.random() - 0.5) * game.shake;
      ctx.translate(sx, sy);
    }

    const weather = {
      isNoel: game.mode === "noel",
      rain: game.rainIntensity
    };

    window.Sprites.drawRoadAndEnvironment(ctx, W, H, road, game.scrollY, game.time, weather);

    if (game.finishY !== null) {
      window.Sprites.drawFinishGate(ctx, road, game.finishY, save.lang, weather.isNoel);
    }

    // Draw potholes & red lights first (under vehicles)
    for (const o of game.obstacles) {
      if (o.type === "pothole" || o.type === "redlight") {
        window.Sprites.drawObstacle(ctx, o, game.time, weather);
      }
    }

    // Draw collectibles
    for (const it of game.items) {
      window.Sprites.drawItem(ctx, it, game.time);
    }

    // Draw vehicles
    for (const o of game.obstacles) {
      if (o.type !== "pothole" && o.type !== "redlight") {
        window.Sprites.drawObstacle(ctx, o, game.time, weather);
      }
    }

    // Draw particles
    for (const pt of game.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw player motorbike
    if (game.player) {
      window.Sprites.drawPlayer(ctx, game.player, game.time, weather);
    }

    // Speed lines during Nitro
    if (game.nitroActive) {
      ctx.save();
      ctx.strokeStyle = "rgba(254, 240, 138, 0.35)";
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 16; i++) {
        const lx = road.left + ((i * 79 + game.time * 120) % road.width);
        const ly = ((i * 137 + game.time * 1600) % (H + 140)) - 140;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx, ly + 85);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Rain streaks
    if (game.rainIntensity > 0.08) {
      ctx.save();
      ctx.strokeStyle = `rgba(186, 230, 253, ${0.42 * game.rainIntensity})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      const dropCount = Math.floor(game.rainDrops.length * game.rainIntensity);
      for (let i = 0; i < dropCount; i++) {
        const d = game.rainDrops[i];
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - 4, d.y + d.len);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Gentle snow in Noel mode
    if (game.mode === "noel") {
      ctx.save();
      ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
      for (const s of game.snowFlakes) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Sleepy vignette when alertness < 38%
    if (game.state === "playing" && game.alertness < 38) {
      const intensity = (38 - game.alertness) / 38;
      const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.68);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, `rgba(15, 23, 42, ${0.72 * intensity})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
    }

    // Floating popups
    for (const pp of game.popups) {
      ctx.save();
      const alpha = Math.min(1, pp.life / (pp.maxLife * 0.45));
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(16 * pp.scale)}px Segoe UI, sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(15, 23, 42, 0.85)";
      ctx.strokeText(pp.text, pp.x, pp.y);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    }

    ctx.restore();
  }

  // Main animation loop (also gently animates road behind main menu!)
  let lastTs = 0;
  function loop(ts) {
    const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
    lastTs = ts;

    if (game.state === "playing") {
      updatePlaying(dt);
    } else if (game.state === "menu") {
      game.time += dt;
      game.scrollY += 150 * dt;
    }

    render();
    requestAnimationFrame(loop);
  }

  // ===== UI HELPERS =====
  function hideAllOverlays() {
    [menuOverlay, pauseOverlay, resultOverlay, garageOverlay, achievementsOverlay, howtoOverlay, privacyOverlay]
      .forEach((el) => el.classList.add("hidden"));
  }

  function applyTranslations() {
    const dict = t();
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (dict[key] !== undefined) {
        if (dict[key].includes("<")) el.innerHTML = dict[key];
        else el.textContent = dict[key];
      }
    });
    document.getElementById("btnLang").textContent = save.lang === "vi" ? "🌐 VI → EN" : "🌐 EN → VI";
    updateSoundButtons();
    refreshMenuStats();
    renderGarage();
    renderAchievements();
  }

  function updateSoundButtons() {
    const label = save.muted ? t().soundOff : t().soundOn;
    document.getElementById("btnMenuSound").innerHTML = `${save.muted ? "🔇" : "🔊"} <span>${label}</span>`;
    document.getElementById("btnMute").textContent = save.muted ? "🔇" : "🔊";
  }

  function refreshMenuStats() {
    document.getElementById("menuCoins").textContent = save.coins.toLocaleString();
    document.getElementById("menuBestScore").textContent = save.bestScore.toLocaleString();
    document.getElementById("menuOnTimeCount").textContent = save.onTimeCount;
    document.getElementById("menuBestTime").textContent = save.bestCheckInSeconds !== null
      ? formatShortClock(save.bestCheckInSeconds)
      : "--:--";
    document.getElementById("menuNearMissTotal").textContent = save.totalNearMiss.toLocaleString();
    document.getElementById("menuAchCount").textContent = `${save.achievements.length}/${t().achievements.length}`;
    const bikeInfo = t().bikes.find((b) => b.id === save.selectedBike) || t().bikes[0];
    document.getElementById("menuBikeName").textContent = bikeInfo.name;
  }

  function renderGarage() {
    const grid = document.getElementById("garageGrid");
    document.getElementById("garageCoins").textContent = save.coins.toLocaleString();
    const dict = t();
    grid.innerHTML = "";

    BIKE_SPECS.forEach((spec, idx) => {
      const info = dict.bikes[idx];
      const owned = save.unlockedBikes.includes(spec.id);
      const equipped = save.selectedBike === spec.id;

      const card = document.createElement("div");
      card.className = "bike-card" + (equipped ? " selected" : "");
      card.innerHTML = `
        <div class="bike-head">
          <div>
            <strong>${info.name}</strong>
            <div class="small-muted">${info.tag}</div>
          </div>
          <div class="bike-swatch" style="background:${spec.color}"></div>
        </div>
        <div class="bike-stats">
          <div class="bike-stat-bar"><span>${dict.bikeStatSpeed}</span><div class="bike-stat-track"><div class="bike-stat-fill" style="width:${spec.stats[0]}%"></div></div></div>
          <div class="bike-stat-bar"><span>${dict.bikeStatAgile}</span><div class="bike-stat-track"><div class="bike-stat-fill" style="width:${spec.stats[1]}%"></div></div></div>
          <div class="bike-stat-bar"><span>${dict.bikeStatNitro}</span><div class="bike-stat-track"><div class="bike-stat-fill" style="width:${spec.stats[2]}%"></div></div></div>
        </div>
        <button class="${equipped ? "sec-btn" : "primary-btn"}" data-bike="${spec.id}">
          ${equipped ? "✓ " + dict.bikeUse : owned ? dict.bikeSelect : `${dict.bikeBuy} (🪙 ${spec.cost})`}
        </button>
      `;

      const btn = card.querySelector("button");
      btn.addEventListener("click", () => {
        if (owned) {
          save.selectedBike = spec.id;
          persistSave();
          refreshMenuStats();
          renderGarage();
        } else if (save.coins >= spec.cost) {
          save.coins -= spec.cost;
          save.unlockedBikes.push(spec.id);
          save.selectedBike = spec.id;
          if (save.unlockedBikes.length >= BIKE_SPECS.length && !save.achievements.includes("full_garage")) {
            save.achievements.push("full_garage");
            save.coins += ACH_REWARDS.full_garage;
          }
          window.soundEngine.playCheckInWin();
          persistSave();
          refreshMenuStats();
          renderGarage();
          renderAchievements();
        } else {
          window.soundEngine.playFail();
        }
      });

      grid.appendChild(card);
    });
  }

  function renderAchievements() {
    const grid = document.getElementById("achGrid");
    grid.innerHTML = "";
    t().achievements.forEach((a) => {
      const done = save.achievements.includes(a.id);
      const el = document.createElement("div");
      el.className = "ach-card" + (done ? " done" : "");
      el.innerHTML = `
        <div class="ach-icon">${a.icon}</div>
        <div>
          <div class="ach-title">${a.title} ${done ? "✓" : ""}</div>
          <div class="ach-desc">${a.desc}</div>
        </div>
      `;
      grid.appendChild(el);
    });
  }

  function postHostMessage(msg) {
    try {
      if (window.chrome && window.chrome.webview) {
        window.chrome.webview.postMessage(msg);
        return true;
      }
    } catch {}
    return false;
  }

  function togglePause() {
    if (game.state === "playing") {
      game.state = "paused";
      window.soundEngine.stopLoops();
      pauseOverlay.classList.remove("hidden");
    } else if (game.state === "paused") {
      game.state = "playing";
      pauseOverlay.classList.add("hidden");
      window.soundEngine.setMuted(save.muted);
      window.soundEngine.startLoops();
    }
  }

  function goToMenu() {
    game.state = "menu";
    window.soundEngine.stopLoops();
    hideAllOverlays();
    hud.classList.add("hidden");
    controlsHint.classList.add("hidden");
    menuOverlay.classList.remove("hidden");
    refreshMenuStats();
  }

  // ===== EVENT WIRING =====
  document.querySelectorAll(".mode-card").forEach((btn) => {
    btn.addEventListener("click", () => startRun(btn.getAttribute("data-mode")));
  });

  document.getElementById("btnLang").addEventListener("click", () => {
    save.lang = save.lang === "vi" ? "en" : "vi";
    persistSave();
    applyTranslations();
  });

  function toggleMute() {
    save.muted = !save.muted;
    window.soundEngine.setMuted(save.muted);
    persistSave();
    updateSoundButtons();
  }
  document.getElementById("btnMenuSound").addEventListener("click", toggleMute);
  document.getElementById("btnMute").addEventListener("click", toggleMute);

  document.getElementById("btnFullscreen").addEventListener("click", () => {
    if (!postHostMessage("toggleFullscreen")) {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    }
  });

  document.getElementById("btnPause").addEventListener("click", togglePause);
  document.getElementById("btnResume").addEventListener("click", togglePause);
  document.getElementById("btnRestartFromPause").addEventListener("click", () => startRun(game.mode));
  document.getElementById("btnQuitToMenu").addEventListener("click", goToMenu);

  document.getElementById("btnPlayAgain").addEventListener("click", () => startRun(game.mode));
  document.getElementById("btnResultMenu").addEventListener("click", goToMenu);
  document.getElementById("btnResultGarage").addEventListener("click", () => {
    renderGarage();
    garageOverlay.classList.remove("hidden");
  });

  document.getElementById("btnOpenGarage").addEventListener("click", () => {
    renderGarage();
    garageOverlay.classList.remove("hidden");
  });
  document.getElementById("btnOpenAchievements").addEventListener("click", () => {
    renderAchievements();
    achievementsOverlay.classList.remove("hidden");
  });
  document.getElementById("btnOpenHowTo").addEventListener("click", () => howtoOverlay.classList.remove("hidden"));
  document.getElementById("btnPrivacy").addEventListener("click", () => privacyOverlay.classList.remove("hidden"));

  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById(btn.getAttribute("data-close")).classList.add("hidden");
    });
  });

  document.getElementById("btnOpenPrivacyWeb").addEventListener("click", () => {
    if (!postHostMessage("openPrivacyUrl")) {
      window.open("https://mtun2212.github.io/ket-xe-chay-cham-cong/privacy.html", "_blank");
    }
  });
  document.getElementById("btnOpenDataDir").addEventListener("click", () => {
    postHostMessage("openDataFolder");
  });
  document.getElementById("btnResetData").addEventListener("click", () => {
    if (confirm(t().resetConfirm)) {
      const lang = save.lang;
      save = defaultSave();
      save.lang = lang;
      persistSave();
      applyTranslations();
      alert(t().resetDone);
    }
  });

  // Keyboard controls
  window.addEventListener("keydown", (e) => {
    const code = e.code;
    if (code === "ArrowLeft" || code === "KeyA") { keys.left = true; e.preventDefault(); }
    if (code === "ArrowRight" || code === "KeyD") { keys.right = true; e.preventDefault(); }
    if (code === "ArrowUp" || code === "KeyW") { keys.up = true; e.preventDefault(); }
    if (code === "ArrowDown" || code === "KeyS") { keys.down = true; e.preventDefault(); }
    if (code === "Space" || code === "ShiftLeft" || code === "ShiftRight") {
      if (game.state === "playing") {
        e.preventDefault();
        triggerHornOrNitro();
      }
    }
    if (code === "KeyP" || code === "Escape") {
      if (game.state === "playing" || game.state === "paused") {
        e.preventDefault();
        togglePause();
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    const code = e.code;
    if (code === "ArrowLeft" || code === "KeyA") keys.left = false;
    if (code === "ArrowRight" || code === "KeyD") keys.right = false;
    if (code === "ArrowUp" || code === "KeyW") keys.up = false;
    if (code === "ArrowDown" || code === "KeyS") keys.down = false;
  });

  // Mouse & touch controls on canvas
  canvas.addEventListener("pointerdown", (e) => {
    if (game.state !== "playing") return;
    pointerActive = true;
    pointerTargetX = e.clientX;
  });
  window.addEventListener("pointermove", (e) => {
    if (pointerActive) pointerTargetX = e.clientX;
  });
  window.addEventListener("pointerup", () => {
    pointerActive = false;
    pointerTargetX = null;
  });

  // Query-string scene helper for deterministic Store screenshots & smoke tests
  function handleLaunchQuery() {
    const params = new URLSearchParams(window.location.search);
    const lang = params.get("lang");
    if (lang === "en" || lang === "vi") {
      save.lang = lang;
      applyTranslations();
    }
    const demo = params.get("demo");
    if (!demo) return;

    if (demo === "menu") {
      save.coins = 185;
      save.bestScore = 4620;
      save.onTimeCount = 7;
      save.bestCheckInSeconds = 22 * 60 + 18;
      save.totalNearMiss = 42;
      save.achievements = ["first_ontime", "coffee_addict", "silk_driver"];
      refreshMenuStats();
      return;
    }

    if (demo === "story" || demo === "rain" || demo === "noel" || demo === "win") {
      startRun(demo === "noel" ? "noel" : "story");
      window.soundEngine.stopLoops();
      game.distanceM = demo === "rain" ? 1580 : demo === "noel" ? 1320 : 860;
      game.clockSeconds = demo === "rain" ? 21 * 60 + 42 : 14 * 60 + 15;
      game.score = demo === "rain" ? 2840 : 1450;
      game.coinsRun = demo === "rain" ? 54 : 28;
      game.combo = 3;
      game.comboTimer = 4;
      game.nitro = demo === "rain" ? 100 : 72;
      game.rainIntensity = demo === "rain" ? 0.88 : demo === "noel" ? 0.25 : 0;
      game.stageIdx = demo === "rain" ? 2 : demo === "noel" ? 1 : 1;
      game.player.x = laneCenter(2);
      game.player.tilt = -0.14;
      game.player.invuln = 0;

      game.obstacles = demo === "rain" ? [
        { type: "bus", lane: 4, x: laneCenter(4), y: H * 0.38, w: 76, h: 158, relSpeed: 130, passed: false },
        { type: "ninja", lane: 1, targetLane: 2, x: laneCenter(1), y: H * 0.34, w: 40, h: 66, color: "#c084fc", relSpeed: 165, blinkerSide: -1, swerveDir: 1, swerveDone: false, telegraphTimer: 0.55, swerveTilt: 0.12, passed: false },
        { type: "pothole", lane: 3, x: laneCenter(3), y: H * 0.62, w: 68, h: 48, relSpeed: 0, phase: 0.3, passed: false },
        { type: "pothole", lane: 0, x: laneCenter(0), y: H * 0.48, w: 66, h: 46, relSpeed: 0, phase: 0.7, passed: false },
        { type: "sedan", lane: 2, x: laneCenter(2), y: H * 0.22, w: 64, h: 108, color: "#93c5fd", isTaxi: false, relSpeed: 170, passed: false }
      ] : demo === "noel" ? [
        { type: "bus", lane: 0, x: laneCenter(0), y: H * 0.44, w: 76, h: 158, relSpeed: 130, passed: false },
        { type: "bagac", lane: 3, x: laneCenter(3), y: H * 0.30, w: 64, h: 96, relSpeed: 120, passed: false },
        { type: "ninja", lane: 2, targetLane: 1, x: laneCenter(2), y: H * 0.46, w: 40, h: 66, color: "#fb7185", relSpeed: 165, blinkerSide: 1, swerveDir: -1, swerveDone: false, telegraphTimer: 0.5, swerveTilt: -0.1, passed: false },
        { type: "sedan", lane: 4, x: laneCenter(4), y: H * 0.60, w: 64, h: 108, color: "#e2e8f0", isTaxi: false, relSpeed: 170, passed: false }
      ] : [
        { type: "bus", lane: 0, x: laneCenter(0), y: H * 0.42, w: 76, h: 158, relSpeed: 130, passed: false },
        { type: "ninja", lane: 3, targetLane: 2, x: laneCenter(3), y: H * 0.36, w: 40, h: 66, color: "#f472b6", relSpeed: 165, blinkerSide: 1, swerveDir: -1, swerveDone: false, telegraphTimer: 0.5, swerveTilt: -0.1, passed: false },
        { type: "pothole", lane: 1, x: laneCenter(1), y: H * 0.64, w: 66, h: 46, relSpeed: 0, phase: 0.4, passed: false },
        { type: "sedan", lane: 4, x: laneCenter(4), y: H * 0.56, w: 64, h: 108, color: "#fde047", isTaxi: true, relSpeed: 170, passed: false },
        { type: "bagac", lane: 2, x: laneCenter(2), y: H * 0.2, w: 64, h: 96, relSpeed: 120, passed: false }
      ];
      game.items = [
        { type: "coffee", x: laneCenter(demo === "rain" ? 2 : 2), y: H * 0.58, r: 22, phase: 0.2 },
        { type: "banhmi", x: laneCenter(demo === "rain" ? 3 : 1), y: H * 0.32, r: 22, phase: 1.5 }
      ];
      if (demo === "rain") {
        game.nitroActive = true;
        game.player.nitroActive = true;
        game.nitroTimer = 3.2;
        showTicker(t().tickers.stage3, 5.0);
        spawnPopup(game.player.x, game.player.y - 54, t().popups.coffee, "#fbbf24", 1.15);
      } else if (demo === "noel") {
        showTicker(t().tickers.noelStart, 5.0);
        spawnPopup(game.player.x + 16, game.player.y - 54, t().popups.nearmiss[2] + " +270", "#fde047", 1.15);
      } else {
        spawnPopup(game.player.x + 18, game.player.y - 54, t().popups.nearmiss[0] + " +270", "#fde047", 1.15);
      }
      if (demo === "win") {
        game.distanceM = 2500;
        game.clockSeconds = 22 * 60 + 34;
        game.nearMissCount = 16;
        game.coffeesRun = 11;
        finishRun(true, "win");
      } else {
        updateHud();
      }
    }
  }

  // Expose light inspection hook for automated tests
  window.__GAME__ = {
    getState: () => ({
      state: game.state,
      mode: game.mode,
      score: game.score,
      distanceM: game.distanceM,
      lives: game.lives,
      alertness: game.alertness,
      lang: save.lang
    }),
    startRun,
    finishRun
  };

  window.addEventListener("resize", resize);
  resize();
  resetAmbientWeather();
  applyTranslations();
  handleLaunchQuery();
  requestAnimationFrame(loop);
})();
