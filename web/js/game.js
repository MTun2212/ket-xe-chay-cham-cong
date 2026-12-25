/* Kẹt Xe Chạy Chấm Công v1.1.0 — Core 60 FPS Engine + VN Traffic Comedy Scenarios + Exponential Difficulty */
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
    citizen_168: 60,
    escape_tattoo: 50,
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
      musicEnabled: true,
      trafficEnabled: true,
      coins: 0,
      bestScore: 0,
      onTimeCount: 0,
      bestCheckInSeconds: null,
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
      return Object.assign(defaultSave(), JSON.parse(raw));
    } catch {
      return defaultSave();
    }
  }

  function persistSave() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(save)); } catch {}
  }

  let save = loadSave();

  // DOM references
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const cameraFlash = document.getElementById("cameraFlash");
  const dramaBanner = document.getElementById("dramaBanner");
  const dramaCard = document.getElementById("dramaCard");
  const dramaAvatar = document.getElementById("dramaAvatar");
  const dramaTag = document.getElementById("dramaTag");
  const dramaQuote = document.getElementById("dramaQuote");
  const dramaSub = document.getElementById("dramaSub");
  const btnDramaEscape = document.getElementById("btnDramaEscape");
  const dramaTimerFill = document.getElementById("dramaTimerFill");

  const hud = document.getElementById("hud");
  const controlsHint = document.getElementById("controlsHint");
  const menuOverlay = document.getElementById("menuOverlay");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const resultOverlay = document.getElementById("resultOverlay");
  const garageOverlay = document.getElementById("garageOverlay");
  const achievementsOverlay = document.getElementById("achievementsOverlay");
  const howtoOverlay = document.getElementById("howtoOverlay");
  const privacyOverlay = document.getElementById("privacyOverlay");
  const coffeeOverlay = document.getElementById("coffeeOverlay");

  const hudClock = document.getElementById("hudClock");
  const clockCard = document.getElementById("clockCard");
  const hudDeadline = document.getElementById("hudDeadline");
  const hudHearts = document.getElementById("hudHearts");
  const hudDiff = document.getElementById("hudDiff");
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
  const hudViolations = document.getElementById("hudViolations");
  const hintSpaceLabel = document.getElementById("hintSpaceLabel");

  // Layout & viewport
  let W = window.innerWidth;
  let H = window.innerHeight;
  let road = { left: 260, right: 940, width: 680, laneCount: 5, laneW: 136, curbAllowance: 64 };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const roadW = Math.min(Math.max(W * 0.54, 460), 720);
    const left = (W - roadW) / 2;
    const curbAllowance = Math.min(64, Math.max(38, left - 26));
    road = {
      left,
      right: left + roadW,
      width: roadW,
      laneCount: 5,
      laneW: roadW / 5,
      curbAllowance
    };
    if (game.player) {
      const minX = road.left - road.curbAllowance;
      const maxX = road.right + road.curbAllowance;
      game.player.x = Math.max(minX, Math.min(maxX, game.player.x));
      game.player.y = H - 120;
    }
  }

  // Input state
  const keys = { left: false, right: false, up: false, down: false };
  let pointerActive = false;
  let pointerTargetX = null;

  function freshViolations() {
    return {
      sidewalk: 0,
      yellow: 0,
      red: 0,
      camera: 0,
      police: 0,
      tattoo: 0,
      pointsLost: 0,
      fineVnd: 0
    };
  }

  // Runtime state
  const game = {
    state: "menu", // menu | playing | paused | result
    mode: "story",
    time: 0,
    scrollY: 0,
    distanceM: 0,
    targetDistanceM: 2500,
    clockSeconds: 5 * 60,
    deadlineSeconds: 30 * 60,
    speed: 390,
    score: 0,
    coinsRun: 0,
    combo: 1,
    comboTimer: 0,
    lives: 3,
    maxLives: 3,
    alertness: 100,
    nitro: 30,
    nitroActive: false,
    nitroTimer: 0,
    stageIdx: 0,
    rainIntensity: 0,
    targetRain: 0,
    shake: 0,
    hornCooldown: 0,
    spawnTimer: 0,
    itemTimer: 0,
    eventTimer: 0, // spawns intersections, speed cameras, CSGT checkpoints, dog crossings
    hanoiHornTimer: 1.8, // ambient Hanoi traffic horns scheduler
    brakeSoundCooldown: 0,
    urgentNotified: false,
    nearMissCount: 0,
    coffeesRun: 0,
    potholesHit: 0,
    onSidewalk: false,
    sidewalkTime: 0,
    sidewalkCamTriggered: false,
    recentViolationTimer: 0, // CSGT flags you if you violated recently!
    violations: freshViolations(),
    drama: null, // { type: "police"|"tattoo", timer, maxTimer, tapsLeft }
    finishY: null,
    player: null,
    obstacles: [],
    intersections: [],
    speedCameras: [],
    checkpoints: [],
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

  /* ===== EXPONENTIAL DIFFICULTY CURVE (CẤP SỐ NHÂN) =====
     D(km) = 1.0 + 0.35 * (e^(0.72 * km) - 1)
     0.0 km -> 1.00x | 1.0 km -> 1.37x | 2.0 km -> 2.13x | 2.5 km -> 2.77x | 3.5 km -> 5.00x
  */
  function getDifficulty() {
    const km = game.distanceM / 1000;
    const raw = 1.0 + 0.35 * (Math.exp(0.72 * km) - 1);
    return Math.min(6.0, raw);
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
    game.popups.push({ x, y, text, color, scale, life: 1.15, maxLife: 1.15 });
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

  function triggerCameraFlash() {
    cameraFlash.classList.remove("hidden");
    // Restart animation cleanly
    void cameraFlash.offsetWidth;
    setTimeout(() => cameraFlash.classList.add("hidden"), 430);
  }

  function applyPenalty(kind, scoreDeduct, fineVnd, popupText, tickerText) {
    game.score = Math.max(0, game.score - scoreDeduct);
    game.combo = 1;
    game.comboTimer = 0;
    game.recentViolationTimer = 7.5;
    if (game.violations[kind] !== undefined) game.violations[kind]++;
    game.violations.pointsLost += scoreDeduct;
    game.violations.fineVnd += fineVnd;
    if (popupText && game.player) {
      spawnPopup(game.player.x, game.player.y - 54, popupText, "#f87171", 1.12);
    }
    if (tickerText) showTicker(tickerText, 4.0);
  }

  function triggerCameraFine(reasonTicker) {
    triggerCameraFlash();
    window.soundEngine.playCameraFlash();
    game.shake = 6;
    applyPenalty("camera", 300, 5000000, t().popups.cameraFine, reasonTicker || t().tickers.speedCam);
  }

  function startDrama(type) {
    const d = t().drama;
    const isTattoo = type === "tattoo";
    const quotes = isTattoo ? d.tattooQuotes : d.policeQuotes;
    const quote = quotes[Math.floor(Math.random() * quotes.length)];

    game.drama = {
      type,
      timer: isTattoo ? 3.2 : 2.6,
      maxTimer: isTattoo ? 3.2 : 2.6,
      tapsLeft: isTattoo ? 3 : 2
    };
    game.speed = 0;
    game.shake = 12;

    if (isTattoo) {
      window.soundEngine.playTattooDrama();
      applyPenalty("tattoo", 450, 0, null, null);
    } else {
      window.soundEngine.playWhistle();
      applyPenalty("police", 400, 4000000, null, null);
    }

    dramaCard.classList.remove("police", "tattoo");
    dramaCard.classList.add(isTattoo ? "tattoo" : "police");
    dramaAvatar.textContent = isTattoo ? "🕶️" : "👮‍♂️";
    dramaTag.textContent = isTattoo ? d.tattooTag : d.policeTag;
    dramaQuote.textContent = quote;
    dramaSub.textContent = isTattoo ? d.tattooSub : d.policeSub;
    updateDramaButton();
    dramaBanner.classList.remove("hidden");
  }

  function updateDramaButton() {
    if (!game.drama) return;
    const d = t().drama;
    const base = game.drama.type === "tattoo" ? d.tattooBtn : d.policeBtn;
    btnDramaEscape.textContent = `${base} (${game.drama.tapsLeft})`;
  }

  function tapDramaEscape() {
    if (!game.drama) return;
    game.drama.tapsLeft--;
    game.drama.timer = Math.max(0, game.drama.timer - 0.7);
    window.soundEngine.playHorn();
    if (game.drama.tapsLeft <= 0) {
      const wasTattoo = game.drama.type === "tattoo";
      endDrama();
      if (wasTattoo && game.player) {
        spawnPopup(game.player.x, game.player.y - 52, t().popups.sorryTattoo, "#fde047", 1.1);
      }
    } else {
      updateDramaButton();
    }
  }

  function endDrama() {
    game.drama = null;
    dramaBanner.classList.add("hidden");
    if (game.player) game.player.invuln = 1.8;
    game.speed = 320;
  }

  function resetAmbientWeather() {
    game.rainDrops = [];
    for (let i = 0; i < 110; i++) {
      game.rainDrops.push({ x: Math.random() * W, y: Math.random() * H, len: 14 + Math.random() * 14, sp: 620 + Math.random() * 320 });
    }
    game.snowFlakes = [];
    for (let i = 0; i < 70; i++) {
      game.snowFlakes.push({ x: Math.random() * W, y: Math.random() * H, r: 1.5 + Math.random() * 2.8, sp: 55 + Math.random() * 65, drift: (Math.random() - 0.5) * 40 });
    }
  }

  function startRun(mode) {
    game.mode = mode;
    game.state = "playing";
    game.distanceM = 0;
    game.targetDistanceM = 2500;
    game.clockSeconds = 5 * 60;
    game.deadlineSeconds = 30 * 60;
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
    game.spawnTimer = 0.65;
    game.itemTimer = 1.6;
    game.eventTimer = 5.2;
    game.hanoiHornTimer = 1.4;
    game.brakeSoundCooldown = 0;
    game.urgentNotified = false;
    game.nearMissCount = 0;
    game.coffeesRun = 0;
    game.potholesHit = 0;
    game.onSidewalk = false;
    game.sidewalkTime = 0;
    game.sidewalkCamTriggered = false;
    game.recentViolationTimer = 0;
    game.violations = freshViolations();
    game.drama = null;
    dramaBanner.classList.add("hidden");
    game.finishY = null;
    game.obstacles = [];
    game.intersections = [];
    game.speedCameras = [];
    game.checkpoints = [];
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
    hudDeadline.textContent = mode === "endless" ? t().hudEndlessSub : t().hudDeadline;

    showTicker(mode === "noel" ? t().tickers.noelStart : t().tickers.start, 4.6);
    window.soundEngine.setMusicEnabled(save.musicEnabled);
    window.soundEngine.setTrafficEnabled(save.trafficEnabled);
    window.soundEngine.setMuted(save.muted);
    window.soundEngine.startLoops();
    updateHud();
  }

  function triggerHornOrNitro() {
    if (game.state !== "playing") return;
    if (game.drama) {
      tapDramaEscape();
      return;
    }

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
      game.hornCooldown = 1.1;
      window.soundEngine.playHorn();
      const lines = t().popups.horn;
      spawnPopup(game.player.x, game.player.y - 46, "📣 " + lines[Math.floor(Math.random() * lines.length)], "#38bdf8", 0.95);
      for (const o of game.obstacles) {
        if (o.type === "ninja" && o.y < game.player.y && game.player.y - o.y < 380) {
          o.telegraphTimer = Math.max(o.telegraphTimer, 0.95);
        }
      }
    }
  }

  function spawnSpecialScenario() {
    const D = getDifficulty();
    const roll = Math.random();

    if (roll < 0.36) {
      // SCENARIO #2 & #3: Full Intersection Traffic Light (starts Green or Yellow so player gets fair reaction time!)
      const startPhase = Math.random() < 0.55 ? "yellow" : "red";
      game.intersections.push({
        y: -110,
        phase: startPhase,
        timer: startPhase === "yellow" ? 1.75 : 2.35,
        hasCamera: D > 1.25 && Math.random() < 0.65,
        hasPolice: D > 1.3 && Math.random() < 0.4,
        resolved: false,
        stoppedCleanly: false
      });
    } else if (roll < 0.60) {
      // SCENARIO #4: Standalone AI Speed Camera ("Phạt Nguội")
      game.speedCameras.push({
        y: -80,
        triggered: false
      });
    } else if (roll < 0.82) {
      // SCENARIO #5: Chốt CSGT on Left or Right edge lane!
      const side = Math.random() < 0.5 ? "left" : "right";
      const lane = side === "left" ? 0 : 4;
      game.checkpoints.push({
        side,
        lane,
        x: laneCenter(lane),
        y: -110,
        w: 68,
        h: 76,
        triggered: false
      });
    } else {
      // BONUS #9: Boss Chó Vàng dashing horizontally across road!
      const fromLeft = Math.random() < 0.5;
      window.soundEngine.playDogBark();
      showTicker(t().tickers.dogCross, 2.5);
      game.obstacles.push({
        type: "dog",
        lane: -1,
        x: fromLeft ? road.left - 36 : road.right + 36,
        y: H * 0.24,
        vx: (fromLeft ? 1 : -1) * (205 + D * 35),
        w: 38,
        h: 22,
        relSpeed: 185,
        passed: false
      });
    }
  }

  function spawnWave() {
    const D = getDifficulty();
    const lanes = [0, 1, 2, 3, 4];
    for (let i = lanes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
    }

    // Exponentially denser waves, ALWAYS leaving >= 1 navigable road lane!
    const maxObs = D >= 2.6 ? 4 : D >= 1.55 ? 3 : 2;
    const minObs = D >= 2.0 ? 2 : 1;
    const count = minObs + Math.floor(Math.random() * (maxObs - minObs + 1));

    for (let k = 0; k < count; k++) {
      const ln = lanes[k];
      const r = Math.random();
      let o;

      if (r < 0.19) {
        o = {
          type: "bus",
          lane: ln,
          x: laneCenter(ln),
          y: -145 - k * 42,
          w: Math.min(road.laneW * 0.76, 78),
          h: 158,
          relSpeed: 120 + Math.random() * 35,
          passed: false
        };
      } else if (r < 0.40) {
        // Ninja Lead
        const swerveDir = ln === 0 ? 1 : ln === 4 ? -1 : (Math.random() < 0.5 ? -1 : 1);
        const colors = ["#f472b6", "#c084fc", "#2dd4bf", "#fb7185"];
        o = {
          type: "ninja",
          lane: ln,
          targetLane: ln + swerveDir,
          x: laneCenter(ln),
          y: -90 - k * 50,
          w: 40,
          h: 66,
          color: colors[Math.floor(Math.random() * colors.length)],
          relSpeed: 160 + Math.random() * 35,
          blinkerSide: -swerveDir,
          swerveDir,
          swerveDone: false,
          telegraphTimer: 0,
          swerveTilt: 0,
          passed: false
        };
      } else if (r < 0.54 && D >= 1.12) {
        // SCENARIO #6: Anh Xăm Trổ đi SH!
        o = {
          type: "tattoo",
          lane: ln,
          x: laneCenter(ln),
          y: -100 - k * 48,
          w: 44,
          h: 72,
          relSpeed: 175 + Math.random() * 30,
          passed: false
        };
      } else if (r < 0.67) {
        // BONUS #8: Shipper Công Nghệ vừa chạy vừa xem map!
        o = {
          type: "shipper",
          lane: ln,
          x: laneCenter(ln),
          y: -95 - k * 45,
          w: 40,
          h: 66,
          color: Math.random() < 0.5 ? "#22c55e" : "#f97316",
          relSpeed: 150 + Math.random() * 30,
          driftPhase: Math.random() * 6,
          baseX: laneCenter(ln),
          swerveTilt: 0,
          passed: false
        };
      } else if (r < 0.80 || (game.rainIntensity > 0.35 && r < 0.85)) {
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
      } else if (r < 0.90) {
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
          relSpeed: 165 + Math.random() * 40,
          braking: false,
          passed: false
        };
      }

      const overlap = game.obstacles.some((ex) => ex.lane === ln && Math.abs(ex.y - o.y) < 165);
      if (!overlap) game.obstacles.push(o);
    }
  }

  function spawnItem() {
    const ln = Math.floor(Math.random() * 5);
    const x = laneCenter(ln);
    const blocked = game.obstacles.some((o) => Math.abs(o.x - x) < 42 && o.y < 80 && o.y > -120);
    if (blocked) return;

    const r = Math.random();
    let type = "coffee";
    if (game.lives < game.maxLives && r < 0.28) type = "banhmi";
    else if (r < 0.16) type = "banhmi";
    else if (r < 0.30) type = "greenwave";

    game.items.push({ type, x, y: -50, r: 22, phase: Math.random() * 6 });
  }

  function updateStageAndWeather(dt) {
    if (game.mode === "endless") {
      const lvl = Math.floor(game.distanceM / 800);
      game.stageIdx = lvl;
      game.targetRain = (lvl % 3 === 2) ? 0.82 : 0;
    } else {
      const pct = game.distanceM / game.targetDistanceM;
      const newStage = pct < 0.25 ? 0 : pct < 0.52 ? 1 : pct < 0.8 ? 2 : 3;
      if (newStage !== game.stageIdx) {
        game.stageIdx = newStage;
        const tk = t().tickers;
        if (newStage === 1) showTicker(tk.stage2, 4.0);
        if (newStage === 2) showTicker(game.mode === "noel" ? tk.noelStage3 : tk.stage3, 4.2);
        if (newStage === 3) showTicker(tk.stage4, 4.2);
      }
      game.targetRain = game.mode === "noel"
        ? (game.stageIdx === 2 ? 0.45 : 0.12)
        : (game.stageIdx === 2 ? 0.9 : game.stageIdx === 3 ? 0.3 : 0);
    }
    game.rainIntensity += (game.targetRain - game.rainIntensity) * Math.min(1, dt * 1.4);
  }

  function updatePlaying(dt) {
    const p = game.player;
    const spec = p.bikeDef;
    const D = getDifficulty();

    game.time += dt;
    if (game.hornCooldown > 0) game.hornCooldown -= dt;
    if (game.brakeSoundCooldown > 0) game.brakeSoundCooldown -= dt;
    if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 24);
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (game.recentViolationTimer > 0) game.recentViolationTimer = Math.max(0, game.recentViolationTimer - dt);

    // Subtle brake squeak when hard-braking from speed!
    if (keys.down && game.speed > 280 && game.brakeSoundCooldown <= 0) {
      game.brakeSoundCooldown = 1.6;
      window.soundEngine.playBrakeSqueak();
    }

    // Authentic Hanoi Rush-Hour ambient street horns (stereo-panned to live traffic!)
    game.hanoiHornTimer -= dt;
    if (game.hanoiHornTimer <= 0) {
      const nextBase = Math.max(1.05, 2.75 / (1 + 0.35 * (D - 1)));
      game.hanoiHornTimer = nextBase * (0.65 + Math.random() * 0.75);
      const vehicles = game.obstacles.filter((o) => o.type !== "pothole" && o.type !== "dog" && o.y > -40 && o.y < H);
      if (vehicles.length > 0) {
        const v = vehicles[Math.floor(Math.random() * vehicles.length)];
        const pan = Math.max(-0.8, Math.min(0.8, ((v.x - road.left) / road.width) * 2 - 1));
        if (v.type === "bus") window.soundEngine.playBusAirHorn(pan, 0.7);
        else if (v.type === "sedan" || v.type === "bagac") window.soundEngine.playCarHorn(pan, 0.6);
        else window.soundEngine.playHanoiScooterHorn(pan, 0.65);
      } else {
        window.soundEngine.playHanoiScooterHorn((Math.random() - 0.5) * 1.4, 0.45);
      }
    }

    if (game.tickerTimer > 0) {
      game.tickerTimer -= dt;
      if (game.tickerTimer <= 0) newsTicker.classList.add("hidden");
    }

    // Active comedy standoff freeze (CSGT or Anh Xăm Trổ): clock STILL ticks (painful!)
    if (game.drama) {
      game.clockSeconds += dt * (game.mode === "endless" ? 12 : 18.2);
      game.drama.timer -= dt;
      dramaTimerFill.style.width = Math.max(0, (game.drama.timer / game.drama.maxTimer) * 100) + "%";
      if (game.mode !== "endless" && game.clockSeconds >= game.deadlineSeconds) {
        endDrama();
        finishRun(false, "late");
        return;
      }
      if (game.drama.timer <= 0) endDrama();
      updateHud();
      return;
    }

    // Nitro handling
    if (game.nitroActive) {
      game.nitroTimer -= dt;
      if (game.nitroTimer <= 0) {
        game.nitroActive = false;
        p.nitroActive = false;
      }
    }

    if (game.comboTimer > 0) {
      game.comboTimer -= dt;
      if (game.comboTimer <= 0) game.combo = 1;
    }

    // Exponential speed progression!
    let desiredSpeed = Math.min(840, 395 * spec.speedMul * (1 + 0.24 * (D - 1)));
    if (keys.up) desiredSpeed *= 1.24;
    if (keys.down) desiredSpeed *= 0.22; // Strong brake so player can stop cleanly at Red/Yellow lights!
    if (game.alertness < 25) desiredSpeed *= 0.82;
    if (game.nitroActive) desiredSpeed = Math.min(920, 740 * spec.speedMul * (1 + 0.08 * (D - 1)));

    game.speed += (desiredSpeed - game.speed) * Math.min(1, dt * (keys.down ? 11 : 6.5));
    game.scrollY += game.speed * dt;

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

    if (!game.nitroActive) {
      const drain = (game.rainIntensity > 0.4 ? 3.8 : 2.9) * dt;
      game.alertness = Math.max(0, game.alertness - drain);
      if (game.alertness <= 0) {
        finishRun(false, "sleep");
        return;
      }
    }

    // Steering (now allows riding onto left/right sidewalk up to curbAllowance!)
    const steerPower = 490 * spec.steerMul * (game.rainIntensity > 0.45 ? 0.92 : 1.0);
    let targetVx = 0;
    if (keys.left) targetVx -= steerPower;
    if (keys.right) targetVx += steerPower;
    if (pointerActive && pointerTargetX !== null && !keys.left && !keys.right) {
      const dx = pointerTargetX - p.x;
      targetVx = Math.max(-steerPower * 1.15, Math.min(steerPower * 1.15, dx * 8.5));
    }

    p.vx += (targetVx - p.vx) * Math.min(1, dt * 14);
    p.x += p.vx * dt;
    const minX = road.left - road.curbAllowance + 12;
    const maxX = road.right + road.curbAllowance - 12;
    if (p.x < minX) { p.x = minX; p.vx = 0; }
    if (p.x > maxX) { p.x = maxX; p.vx = 0; }
    p.tilt = (p.vx / 520) * 0.22;

    // ===== SCENARIO #1: LEO VỈA HÈ (SIDEWALK RIDING) =====
    const currentlyOnSidewalk = (p.x < road.left - 2) || (p.x > road.right + 2);
    if (currentlyOnSidewalk) {
      if (!game.onSidewalk) {
        game.onSidewalk = true;
        game.sidewalkTime = 0;
        game.sidewalkCamTriggered = false;
        game.shake = 5;
        window.soundEngine.playPenaltyBuzzer();
        applyPenalty("sidewalk", 120, 5000000, t().popups.sidewalk, t().tickers.sidewalk);
      } else {
        game.sidewalkTime += dt;
        game.score = Math.max(0, game.score - 85 * dt);
        game.recentViolationTimer = Math.max(game.recentViolationTimer, 6.5);
        // Stay on sidewalk > 0.8s -> AI Camera catches you!
        if (game.sidewalkTime > 0.85 && !game.sidewalkCamTriggered) {
          game.sidewalkCamTriggered = true;
          triggerCameraFine(t().tickers.speedCam);
        }
      }
    } else {
      game.onSidewalk = false;
      game.sidewalkTime = 0;
    }

    // Exhaust particles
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

    // Finish gate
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

    // Exponentially accelerating spawning!
    if (game.finishY === null) {
      game.spawnTimer -= dt;
      if (game.spawnTimer <= 0) {
        spawnWave();
        const interval = Math.max(0.36, 1.15 / (1 + 0.52 * (D - 1)));
        game.spawnTimer = interval * (0.85 + Math.random() * 0.3);
      }

      game.eventTimer -= dt;
      if (game.eventTimer <= 0) {
        spawnSpecialScenario();
        const evInterval = Math.max(3.6, 8.8 / (1 + 0.38 * (D - 1)));
        game.eventTimer = evInterval * (0.85 + Math.random() * 0.35);
      }

      game.itemTimer -= dt;
      if (game.itemTimer <= 0) {
        spawnItem();
        game.itemTimer = 1.65 + Math.random() * 1.1;
      }
    }

    // ===== UPDATE INTERSECTIONS (SCENARIOS #2 RED LIGHT & #3 YELLOW LIGHT) =====
    for (let i = game.intersections.length - 1; i >= 0; i--) {
      const inter = game.intersections[i];
      inter.y += game.speed * dt;
      inter.timer -= dt;
      if (inter.timer <= 0) {
        if (inter.phase === "green") { inter.phase = "yellow"; inter.timer = 1.6; }
        else if (inter.phase === "yellow") { inter.phase = "red"; inter.timer = 2.4; }
        else { inter.phase = "green"; inter.timer = 3.2; }
      }

      // Check clean brake/wait right before the stop line + Hanoi impatient red-light honking!
      const distBeforeLine = p.y - (inter.y + 10);
      if (!inter.resolved && (inter.phase === "red" || inter.phase === "yellow") && distBeforeLine > 10 && distBeforeLine < 115 && game.speed < 140) {
        inter.stoppedCleanly = true;
      }
      if (!inter.chorusPlayed && inter.phase === "red" && inter.timer < 0.85 && inter.y > 40 && inter.y < H - 80) {
        inter.chorusPlayed = true;
        window.soundEngine.playRedLightChorus();
      }

      // Player crosses stop line (inter.y + 8)
      if (!inter.resolved && inter.y + 8 >= p.y - 10) {
        inter.resolved = true;
        if (inter.phase === "red" && !game.nitroActive) {
          window.soundEngine.playPenaltyBuzzer();
          game.shake = 8;
          applyPenalty("red", 450, 4000000, t().popups.redPass, t().tickers.redLight);
          if (inter.hasCamera) triggerCameraFine(t().tickers.redLight);
          if (inter.hasPolice && !game.drama) {
            startDrama("police");
            return;
          }
        } else if (inter.phase === "yellow" && !game.nitroActive) {
          window.soundEngine.playPenaltyBuzzer();
          game.shake = 5;
          applyPenalty("yellow", 220, 1500000, t().popups.yellowPass, t().tickers.yellowLight);
          if (inter.hasCamera && Math.random() < 0.5) triggerCameraFine(t().tickers.speedCam);
        } else if (inter.phase === "green" && inter.stoppedCleanly) {
          game.score += 180;
          game.coinsRun += 6;
          window.soundEngine.playCoffee();
          spawnPopup(p.x, p.y - 46, t().popups.goodStop, "#4ade80", 1.1);
          showTicker(t().tickers.goodCitizen, 2.8);
        }
      }

      if (inter.y > H + 160) game.intersections.splice(i, 1);
    }

    // ===== UPDATE AI SPEED CAMERAS (SCENARIO #4 PHẠT NGUỘI) =====
    for (let i = game.speedCameras.length - 1; i >= 0; i--) {
      const cam = game.speedCameras[i];
      cam.y += game.speed * dt;
      if (!cam.triggered && Math.abs(cam.y - p.y) < 28) {
        cam.triggered = true;
        // Triggers if speeding (holding Gas OR over 490 px/s) OR on sidewalk!
        if (!game.nitroActive && (keys.up || game.speed > 495 || game.onSidewalk)) {
          triggerCameraFine(t().tickers.speedCam);
        } else {
          // Cleanly slowed down past speed trap!
          game.score += 90;
          spawnPopup(p.x, p.y - 44, "✓ 50 KM/H +90", "#4ade80", 0.95);
        }
      }
      if (cam.y > H + 120) game.speedCameras.splice(i, 1);
    }

    // ===== UPDATE CSGT CHECKPOINTS (SCENARIO #5 CSGT BẮT DỪNG XE) =====
    for (let i = game.checkpoints.length - 1; i >= 0; i--) {
      const cop = game.checkpoints[i];
      cop.y += game.speed * dt;
      const dx = Math.abs(p.x - cop.x);
      const dy = Math.abs(p.y - cop.y);

      if (!cop.triggered && !game.nitroActive) {
        const directHit = dx < 52 && dy < 54;
        const flaggedForViolation = game.recentViolationTimer > 0 && dy < 42 && dx < road.width * 0.65;
        if (directHit || flaggedForViolation) {
          cop.triggered = true;
          game.recentViolationTimer = 0;
          startDrama("police");
          return;
        }
      }
      if (cop.y > H + 160) game.checkpoints.splice(i, 1);
    }

    // ===== UPDATE OBSTACLES (BUS, NINJA, ANH XĂM TRỔ, SHIPPER, DOG, POTHOLE) =====
    for (let i = game.obstacles.length - 1; i >= 0; i--) {
      const o = game.obstacles[i];

      if (o.type === "dog") {
        o.x += o.vx * dt;
        o.y += Math.max(90, game.speed - o.relSpeed) * dt;
      } else {
        // Bonus #7: NPC cars ahead slam brakes gently near a Red/Yellow intersection ("dồn toa đèn vàng")
        let brakeFactor = 1.0;
        o.braking = false;
        if (o.type !== "pothole") {
          for (const inter of game.intersections) {
            if ((inter.phase === "red" || inter.phase === "yellow") && o.y > inter.y + 20 && o.y < inter.y + 180) {
              brakeFactor = 0.25;
              o.braking = true;
              break;
            }
          }
        }
        const moveSpeed = Math.max(100, game.speed - o.relSpeed * brakeFactor);
        o.y += moveSpeed * dt;
      }

      // Ninja Lead wrong-blinker swerve
      if (o.type === "ninja" && !o.swerveDone) {
        const distY = p.y - o.y;
        if (distY < 395 && distY > 165 && o.telegraphTimer === 0) {
          o.telegraphTimer = Math.max(0.45, 0.72 / (1 + 0.14 * (D - 1)));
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
        const step = (290 + D * 30) * dt;
        if (Math.abs(dx) < 3) {
          o.x = destX;
          o.lane = o.targetLane;
          o.swerving = false;
          o.swerveTilt = 0;
        } else {
          o.x += Math.sign(dx) * Math.min(Math.abs(dx), step);
          o.swerveTilt = Math.sign(dx) * 0.22;
        }
      }

      // Bonus #8: Shipper watching GPS gently drifts side-to-side
      if (o.type === "shipper") {
        const drift = Math.sin(game.time * 2.8 + o.driftPhase) * (road.laneW * 0.26);
        const prevX = o.x;
        o.x = o.baseX + drift;
        o.swerveTilt = (o.x - prevX) * 0.08;
      }

      // Collision detection
      const dx = Math.abs(p.x - o.x);
      const dy = Math.abs(p.y - o.y);
      const hitW = (p.w * 0.76 + o.w * 0.82) * 0.5;
      const hitH = (p.h * 0.78 + o.h * 0.82) * 0.5;

      if (dx < hitW && dy < hitH) {
        if (game.nitroActive) {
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
        } else if (o.type === "dog") {
          if (!o.hit) {
            o.hit = true;
            game.score = Math.max(0, game.score - 200);
            game.speed *= 0.55;
            game.combo = 1;
            game.shake = 9;
            window.soundEngine.playDogBark();
            spawnPopup(p.x, p.y - 44, t().popups.dogHit, "#fca5a5", 1.05);
          }
        } else if (o.type === "tattoo" && p.invuln <= 0) {
          // SCENARIO #6: BUMPING ANH XĂM TRỔ ĐI SH!
          o.hit = true;
          game.obstacles.splice(i, 1);
          game.lives -= 1;
          spawnParticles(p.x, p.y, "#ef4444", 20, 200);
          if (game.lives <= 0) {
            applyPenalty("tattoo", 450, 0, null, null);
            finishRun(false, "crash");
            return;
          }
          startDrama("tattoo");
          return;
        } else if (p.invuln <= 0) {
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
        o.passed = true;
        if (o.type === "dog" && !o.hit) {
          game.score += 150;
          spawnPopup(p.x, p.y - 46, t().popups.dogDodge, "#4ade80", 1.0);
        } else if (dx < hitW + 46) {
          game.nearMissCount++;
          game.combo = Math.min(4, game.combo + 1);
          game.comboTimer = 4.2;
          const pts = 90 * game.combo;
          game.score += pts;
          game.nitro = Math.min(100, game.nitro + 12);
          game.alertness = Math.min(100, game.alertness + 4);
          game.coinsRun += Math.round(2 * spec.coinMul);
          window.soundEngine.playNearMiss(game.combo);
          const pan = Math.max(-0.8, Math.min(0.8, (o.x - p.x) / 140));
          window.soundEngine.playPassingWhoosh(pan, o.type === "bus" || o.type === "bagac");
          const phrases = t().popups.nearmiss;
          spawnPopup(p.x, p.y - 48, `${phrases[Math.floor(Math.random() * phrases.length)]} +${pts}`, "#fde047", 1.02);
          spawnParticles(p.x + (o.x > p.x ? 16 : -16), p.y, "#fef08a", 8, 120);
        } else if (dx < hitW + 140 && (o.type === "bus" || o.type === "sedan" || o.type === "tattoo")) {
          const pan = Math.max(-0.8, Math.min(0.8, (o.x - p.x) / 220));
          window.soundEngine.playPassingWhoosh(pan, o.type === "bus");
        }
      }

      if (o.y > H + 220 || o.x < -120 || o.x > W + 120) {
        game.obstacles.splice(i, 1);
      }
    }

    // Collectibles
    for (let i = game.items.length - 1; i >= 0; i--) {
      const it = game.items[i];
      it.y += game.speed * 0.92 * dt;
      if (Math.hypot(p.x - it.x, p.y - it.y) < 42) {
        if (it.type === "coffee") {
          game.coffeesRun++;
          game.alertness = Math.min(100, game.alertness + 28);
          game.nitro = Math.min(100, game.nitro + 34);
          game.coinsRun += Math.round(8 * spec.coinMul);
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

    // Particles & popups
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

    window.soundEngine.updateAmbient(Math.min(1, (game.speed - 220) / 520), game.rainIntensity, game.nitroActive, D);
    updateHud();
  }

  function totalViolationCount() {
    const v = game.violations;
    return v.sidewalk + v.yellow + v.red + v.camera + v.police + v.tattoo;
  }

  function updateHud() {
    hudClock.textContent = formatClock(game.clockSeconds);
    hudScore.textContent = Math.floor(game.score).toLocaleString();
    hudCoins.textContent = game.coinsRun;

    const D = getDifficulty();
    hudDiff.textContent = `🔥 x${D.toFixed(1)}`;
    hudDiff.classList.toggle("warm", D >= 1.6 && D < 2.4);
    hudDiff.classList.toggle("hot", D >= 2.4);

    const vCount = totalViolationCount();
    if (vCount > 0) {
      hudViolations.textContent = `📋 ${vCount}`;
      hudViolations.classList.remove("hidden");
    } else {
      hudViolations.classList.add("hidden");
    }

    let heartsHtml = "";
    for (let i = 0; i < game.maxLives; i++) {
      heartsHtml += `<span class="heart-slot ${i < game.lives ? "" : "empty"}">🥖</span>`;
    }
    hudHearts.innerHTML = heartsHtml;

    if (game.mode === "endless") {
      hudStageName.textContent = t().endlessStage + (game.stageIdx + 1);
      hudDistance.textContent = `${(game.distanceM / 1000).toFixed(2)} km`;
      const pct = ((game.distanceM % 800) / 800) * 100;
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
    dramaBanner.classList.add("hidden");
    window.soundEngine.stopLoops();

    const finalScore = Math.max(0, Math.floor(game.score) + (won ? Math.max(0, Math.floor((game.deadlineSeconds - game.clockSeconds) * 4)) : 0));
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

    const newlyUnlocked = [];
    const vCount = totalViolationCount();
    if (won) unlockAchievement("first_ontime", newlyUnlocked);
    if (won && game.clockSeconds <= 23 * 60) unlockAchievement("rank_s", newlyUnlocked);
    if (won && vCount === 0) unlockAchievement("citizen_168", newlyUnlocked);
    if (won && game.violations.tattoo > 0) unlockAchievement("escape_tattoo", newlyUnlocked);
    if (game.coffeesRun >= 10) unlockAchievement("coffee_addict", newlyUnlocked);
    if (game.nearMissCount >= 15) unlockAchievement("silk_driver", newlyUnlocked);
    if (won && game.mode === "noel") unlockAchievement("noel_worker", newlyUnlocked);
    if (won && game.potholesHit === 0) unlockAchievement("clean_shoes", newlyUnlocked);
    if (game.mode === "endless" && finalScore >= 5000) unlockAchievement("endless_5k", newlyUnlocked);
    if (save.unlockedBikes.length >= BIKE_SPECS.length) unlockAchievement("full_garage", newlyUnlocked);

    persistSave();

    const resBadge = document.getElementById("resultBadge");
    const resIcon = document.getElementById("resultIcon");
    const resTitle = document.getElementById("resultTitle");
    const resQuote = document.getElementById("resultQuote");
    const resTicket = document.getElementById("resultTicket");
    const resUnlock = document.getElementById("resultUnlock");

    const R = t().results;
    if (won) {
      window.soundEngine.playCheckInWin();
      const rank = game.clockSeconds <= 23 * 60 && vCount === 0 ? "RANK S+" : game.clockSeconds <= 23 * 60 ? "RANK S" : game.clockSeconds <= 26.5 * 60 ? "RANK A" : "RANK B";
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
      resTitle.textContent = game.mode === "endless" ? R.endlessTitle : reason === "late" ? R.lateTitle : reason === "sleep" ? R.sleepTitle : R.crashTitle;
      resQuote.textContent = `"${R.failQuotes[Math.floor(Math.random() * R.failQuotes.length)]}"`;
    }

    document.getElementById("resScore").textContent = finalScore.toLocaleString();
    document.getElementById("resClock").textContent = game.mode === "endless" ? `${(game.distanceM / 1000).toFixed(2)} km` : formatClock(game.clockSeconds);
    document.getElementById("resNearMiss").textContent = game.nearMissCount;
    document.getElementById("resCoinsEarned").textContent = "+" + totalCoinsEarned;

    // Violation Report ("Biên bản Nghị định 168")
    const tk = t().ticket;
    if (vCount === 0) {
      resTicket.className = "result-ticket clean";
      resTicket.textContent = tk.clean;
    } else {
      const v = game.violations;
      const items = [];
      if (v.sidewalk) items.push(`${v.sidewalk}× ${tk.sidewalk}`);
      if (v.yellow) items.push(`${v.yellow}× ${tk.yellow}`);
      if (v.red) items.push(`${v.red}× ${tk.red}`);
      if (v.camera) items.push(`${v.camera}× ${tk.camera}`);
      if (v.police) items.push(`${v.police}× ${tk.police}`);
      if (v.tattoo) items.push(`${v.tattoo}× ${tk.tattoo}`);
      const est = tk.fineEst
        .replace("{pts}", v.pointsLost.toLocaleString())
        .replace("{vnd}", v.fineVnd.toLocaleString());
      resTicket.className = "result-ticket";
      resTicket.innerHTML = `<strong>${tk.header}</strong> ${items.join(" • ")}<br/>${est}`;
    }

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
      ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
    }

    const weather = { isNoel: game.mode === "noel", rain: game.rainIntensity };

    window.Sprites.drawRoadAndEnvironment(ctx, W, H, road, game.scrollY, game.time, weather, game.onSidewalk);

    // Intersections & speed cameras underneath vehicles
    for (const inter of game.intersections) {
      window.Sprites.drawTrafficIntersection(ctx, road, inter, game.time, save.lang);
    }
    for (const cam of game.speedCameras) {
      window.Sprites.drawSpeedCamera(ctx, road, cam, game.time, save.lang);
    }
    if (game.finishY !== null) {
      window.Sprites.drawFinishGate(ctx, road, game.finishY, save.lang, weather.isNoel);
    }

    // Potholes
    for (const o of game.obstacles) {
      if (o.type === "pothole") window.Sprites.drawObstacle(ctx, o, game.time, weather);
    }

    // Collectibles
    for (const it of game.items) {
      window.Sprites.drawItem(ctx, it, game.time);
    }

    // CSGT Checkpoints
    for (const cop of game.checkpoints) {
      window.Sprites.drawPoliceCheckpoint(ctx, road, cop, game.time, save.lang);
    }

    // Vehicles & Doggo
    for (const o of game.obstacles) {
      if (o.type !== "pothole") window.Sprites.drawObstacle(ctx, o, game.time, weather);
    }

    // Particles
    for (const pt of game.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Player motorbike
    if (game.player) {
      window.Sprites.drawPlayer(ctx, game.player, game.time, weather, game.onSidewalk);
    }

    // Nitro speed lines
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

    // Rain & snow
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

    // Sleepy vignette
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
      ctx.strokeStyle = "rgba(15, 23, 42, 0.88)";
      ctx.strokeText(pp.text, pp.x, pp.y);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    }

    ctx.restore();
  }

  let lastTs = 0;
  function loop(ts) {
    const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
    lastTs = ts;
    if (game.state === "playing") updatePlaying(dt);
    else if (game.state === "menu") {
      game.time += dt;
      game.scrollY += 150 * dt;
    }
    render();
    requestAnimationFrame(loop);
  }

  // ===== UI HELPERS =====
  function hideAllOverlays() {
    [menuOverlay, pauseOverlay, resultOverlay, garageOverlay, achievementsOverlay, howtoOverlay, privacyOverlay, coffeeOverlay]
      .forEach((el) => el.classList.add("hidden"));
  }

  function getFriendlyLocalPath() {
    if (window.__LOCAL_DATA_PATH__) return window.__LOCAL_DATA_PATH__;
    return "AppData\\Local\\KetXeChayChamCong";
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
    const pathEl = document.getElementById("localPathDisplay");
    if (pathEl) pathEl.textContent = getFriendlyLocalPath();
    const coffeePreview = document.getElementById("coffeeUrlPreview");
    if (coffeePreview && window.GAME_CONFIG) coffeePreview.textContent = window.GAME_CONFIG.buyMeACoffeeUrl;
    document.getElementById("btnLang").textContent = save.lang === "vi" ? "🌐 VI → EN" : "🌐 EN → VI";
    updateSoundButtons();
    refreshMenuStats();
    renderGarage();
    renderAchievements();
  }

  function updateSoundButtons() {
    const mBtn = document.getElementById("btnMenuMusic");
    const tBtn = document.getElementById("btnMenuTraffic");
    if (mBtn) mBtn.innerHTML = `${save.musicEnabled ? "🎵" : "🔇"} <span>${save.musicEnabled ? t().musicOn : t().musicOff}</span>`;
    if (tBtn) tBtn.innerHTML = `${save.trafficEnabled ? "📣" : "🔇"} <span>${save.trafficEnabled ? t().trafficOn : t().trafficOff}</span>`;
    document.getElementById("btnMute").textContent = save.muted ? "🔇" : "🔊";
  }

  function refreshMenuStats() {
    document.getElementById("menuCoins").textContent = save.coins.toLocaleString();
    document.getElementById("menuBestScore").textContent = save.bestScore.toLocaleString();
    document.getElementById("menuOnTimeCount").textContent = save.onTimeCount;
    document.getElementById("menuBestTime").textContent = save.bestCheckInSeconds !== null ? formatShortClock(save.bestCheckInSeconds) : "--:--";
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
          <div><strong>${info.name}</strong><div class="small-muted">${info.tag}</div></div>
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
      card.querySelector("button").addEventListener("click", () => {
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
      el.innerHTML = `<div class="ach-icon">${a.icon}</div><div><div class="ach-title">${a.title} ${done ? "✓" : ""}</div><div class="ach-desc">${a.desc}</div></div>`;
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
    game.drama = null;
    dramaBanner.classList.add("hidden");
    window.soundEngine.stopLoops();
    hideAllOverlays();
    hud.classList.add("hidden");
    controlsHint.classList.add("hidden");
    menuOverlay.classList.remove("hidden");
    refreshMenuStats();
  }

  // ===== EVENTS =====
  document.querySelectorAll(".mode-card").forEach((btn) => {
    btn.addEventListener("click", () => startRun(btn.getAttribute("data-mode")));
  });
  btnDramaEscape.addEventListener("click", tapDramaEscape);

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
  document.getElementById("btnMenuMusic").addEventListener("click", () => {
    save.musicEnabled = !save.musicEnabled;
    window.soundEngine.setMusicEnabled(save.musicEnabled);
    persistSave();
    updateSoundButtons();
  });
  document.getElementById("btnMenuTraffic").addEventListener("click", () => {
    save.trafficEnabled = !save.trafficEnabled;
    window.soundEngine.setTrafficEnabled(save.trafficEnabled);
    if (save.trafficEnabled) window.soundEngine.playHanoiScooterHorn(0, 0.7);
    persistSave();
    updateSoundButtons();
  });
  document.getElementById("btnMute").addEventListener("click", toggleMute);

  // Buy Me a Coffee modal actions
  function openCoffeeModal() {
    coffeeOverlay.classList.remove("hidden");
  }
  document.getElementById("btnBuyCoffee").addEventListener("click", openCoffeeModal);
  document.getElementById("btnResultCoffee").addEventListener("click", openCoffeeModal);
  document.getElementById("btnOpenCoffeePage").addEventListener("click", () => {
    const url = (window.GAME_CONFIG && window.GAME_CONFIG.buyMeACoffeeUrl) || "https://buymeacoffee.com/mtun2212";
    if (!postHostMessage("openExternal:" + url)) {
      window.open(url, "_blank");
    }
  });
  document.getElementById("btnCopyCoffeeLink").addEventListener("click", () => {
    const url = (window.GAME_CONFIG && window.GAME_CONFIG.buyMeACoffeeUrl) || "https://buymeacoffee.com/mtun2212";
    const btn = document.getElementById("btnCopyCoffeeLink");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    btn.textContent = t().coffeeCopied;
    setTimeout(() => { btn.textContent = t().coffeeCopyBtn; }, 2000);
  });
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
  document.getElementById("btnResultGarage").addEventListener("click", () => { renderGarage(); garageOverlay.classList.remove("hidden"); });
  document.getElementById("btnOpenGarage").addEventListener("click", () => { renderGarage(); garageOverlay.classList.remove("hidden"); });
  document.getElementById("btnOpenAchievements").addEventListener("click", () => { renderAchievements(); achievementsOverlay.classList.remove("hidden"); });
  document.getElementById("btnOpenHowTo").addEventListener("click", () => howtoOverlay.classList.remove("hidden"));
  document.getElementById("btnPrivacy").addEventListener("click", () => privacyOverlay.classList.remove("hidden"));
  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => document.getElementById(btn.getAttribute("data-close")).classList.add("hidden"));
  });
  document.getElementById("btnOpenPrivacyWeb").addEventListener("click", () => {
    if (!postHostMessage("openPrivacyUrl")) window.open("https://mtun2212.github.io/ket-xe-chay-cham-cong/privacy.html", "_blank");
  });
  document.getElementById("btnOpenDataDir").addEventListener("click", () => postHostMessage("openDataFolder"));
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

  window.addEventListener("keydown", (e) => {
    const code = e.code;
    if (code === "ArrowLeft" || code === "KeyA") { keys.left = true; e.preventDefault(); }
    if (code === "ArrowRight" || code === "KeyD") { keys.right = true; e.preventDefault(); }
    if (code === "ArrowUp" || code === "KeyW") { keys.up = true; e.preventDefault(); }
    if (code === "ArrowDown" || code === "KeyS") { keys.down = true; e.preventDefault(); }
    if (code === "Space" || code === "ShiftLeft" || code === "ShiftRight") {
      if (game.state === "playing") { e.preventDefault(); triggerHornOrNitro(); }
    }
    if (code === "KeyP" || code === "Escape") {
      if (game.state === "playing" || game.state === "paused") { e.preventDefault(); togglePause(); }
    }
  });
  window.addEventListener("keyup", (e) => {
    const code = e.code;
    if (code === "ArrowLeft" || code === "KeyA") keys.left = false;
    if (code === "ArrowRight" || code === "KeyD") keys.right = false;
    if (code === "ArrowUp" || code === "KeyW") keys.up = false;
    if (code === "ArrowDown" || code === "KeyS") keys.down = false;
  });

  canvas.addEventListener("pointerdown", (e) => { if (game.state === "playing") { pointerActive = true; pointerTargetX = e.clientX; } });
  window.addEventListener("pointermove", (e) => { if (pointerActive) pointerTargetX = e.clientX; });
  window.addEventListener("pointerup", () => { pointerActive = false; pointerTargetX = null; });

  // Deterministic Store Screenshot Showcase scenes (v1.1.0)
  function handleLaunchQuery() {
    const params = new URLSearchParams(window.location.search);
    const lang = params.get("lang");
    if (lang === "en" || lang === "vi") {
      save.lang = lang;
      applyTranslations();
    }
    const demo = params.get("demo");
    if (!demo) return;

    if (demo === "privacy") {
      privacyOverlay.classList.remove("hidden");
      return;
    }

    if (demo === "coffee") {
      coffeeOverlay.classList.remove("hidden");
      return;
    }

    if (demo === "menu") {
      save.coins = 215;
      save.bestScore = 5840;
      save.onTimeCount = 9;
      save.bestCheckInSeconds = 22 * 60 + 14;
      save.totalNearMiss = 58;
      save.achievements = ["first_ontime", "citizen_168", "escape_tattoo", "coffee_addict"];
      refreshMenuStats();
      return;
    }

    if (["story", "rain", "noel", "tattoo", "win"].includes(demo)) {
      startRun(demo === "noel" ? "noel" : "story");
      window.soundEngine.stopLoops();
      game.distanceM = demo === "rain" ? 1780 : demo === "noel" ? 1320 : demo === "tattoo" ? 1450 : 1080;
      game.clockSeconds = demo === "rain" ? 21 * 60 + 42 : 16 * 60 + 20;
      game.score = demo === "rain" ? 3140 : 1960;
      game.coinsRun = demo === "rain" ? 64 : 38;
      game.combo = 3;
      game.comboTimer = 4;
      game.nitro = demo === "rain" ? 100 : 75;
      game.rainIntensity = demo === "rain" ? 0.85 : demo === "noel" ? 0.25 : 0;
      game.stageIdx = demo === "rain" ? 2 : 1;
      game.player.x = demo === "story" ? road.left - 24 : laneCenter(2);
      game.onSidewalk = demo === "story";
      game.player.tilt = -0.14;
      game.player.invuln = 0;

      if (demo === "story") {
        game.intersections = [{ y: H * 0.28, phase: "red", timer: 2.0, hasCamera: true, hasPolice: false, resolved: false, stoppedCleanly: false }];
        game.checkpoints = [{ side: "right", lane: 4, x: laneCenter(4), y: H * 0.56, w: 68, h: 76, triggered: false }];
        game.obstacles = [
          { type: "bus", lane: 0, x: laneCenter(0), y: H * 0.45, w: 76, h: 158, relSpeed: 130, passed: false },
          { type: "ninja", lane: 3, targetLane: 2, x: laneCenter(3), y: H * 0.40, w: 40, h: 66, color: "#f472b6", relSpeed: 165, blinkerSide: 1, swerveDir: -1, swerveDone: false, telegraphTimer: 0.5, swerveTilt: -0.1, passed: false },
          { type: "tattoo", lane: 2, x: laneCenter(2), y: H * 0.62, w: 44, h: 72, relSpeed: 175, passed: false },
          { type: "shipper", lane: 1, x: laneCenter(1), baseX: laneCenter(1), y: H * 0.50, w: 40, h: 66, color: "#22c55e", relSpeed: 150, driftPhase: 0, swerveTilt: 0.08, passed: false }
        ];
        game.items = [{ type: "coffee", x: laneCenter(1), y: H * 0.72, r: 22, phase: 0.2 }];
        game.violations.sidewalk = 1;
        showTicker(t().tickers.sidewalk, 6.0);
        spawnPopup(game.player.x + 28, game.player.y - 54, t().popups.sidewalk, "#f87171", 1.15);
      } else if (demo === "rain") {
        game.speedCameras = [{ y: H * 0.34, triggered: false }];
        game.obstacles = [
          { type: "bus", lane: 4, x: laneCenter(4), y: H * 0.48, w: 76, h: 158, relSpeed: 130, passed: false },
          { type: "ninja", lane: 1, targetLane: 2, x: laneCenter(1), y: H * 0.44, w: 40, h: 66, color: "#c084fc", relSpeed: 165, blinkerSide: -1, swerveDir: 1, swerveDone: false, telegraphTimer: 0.55, swerveTilt: 0.12, passed: false },
          { type: "dog", lane: -1, x: laneCenter(3), y: H * 0.62, vx: -220, w: 38, h: 22, relSpeed: 185, passed: false },
          { type: "pothole", lane: 0, x: laneCenter(0), y: H * 0.58, w: 68, h: 48, relSpeed: 0, phase: 0.3, passed: false }
        ];
        game.items = [{ type: "coffee", x: laneCenter(2), y: H * 0.56, r: 22, phase: 0.2 }];
        game.nitroActive = true;
        game.player.nitroActive = true;
        game.nitroTimer = 3.2;
        showTicker(t().tickers.speedCam, 6.0);
        spawnPopup(game.player.x, game.player.y - 54, t().popups.cameraFine, "#f87171", 1.15);
      } else if (demo === "tattoo") {
        game.obstacles = [
          { type: "tattoo", lane: 2, x: laneCenter(2), y: H * 0.62, w: 44, h: 72, relSpeed: 175, passed: false },
          { type: "bus", lane: 0, x: laneCenter(0), y: H * 0.42, w: 76, h: 158, relSpeed: 130, passed: false }
        ];
        startDrama("tattoo");
        window.soundEngine.stopLoops();
      } else if (demo === "noel") {
        game.intersections = [{ y: H * 0.25, phase: "yellow", timer: 1.0, hasCamera: true, hasPolice: false, resolved: false, stoppedCleanly: false }];
        game.obstacles = [
          { type: "bus", lane: 0, x: laneCenter(0), y: H * 0.48, w: 76, h: 158, relSpeed: 130, passed: false },
          { type: "tattoo", lane: 3, x: laneCenter(3), y: H * 0.54, w: 44, h: 72, relSpeed: 175, passed: false },
          { type: "shipper", lane: 2, x: laneCenter(2), baseX: laneCenter(2), y: H * 0.38, w: 40, h: 66, color: "#f97316", relSpeed: 150, driftPhase: 0, swerveTilt: -0.08, passed: false }
        ];
        game.items = [{ type: "banhmi", x: laneCenter(1), y: H * 0.58, r: 22, phase: 1.1 }];
        showTicker(t().tickers.noelStart, 6.0);
        spawnPopup(game.player.x + 16, game.player.y - 54, t().popups.nearmiss[2] + " +270", "#fde047", 1.15);
      } else if (demo === "win") {
        game.distanceM = 2500;
        game.clockSeconds = 22 * 60 + 34;
        game.nearMissCount = 16;
        game.coffeesRun = 11;
        game.violations = { sidewalk: 1, yellow: 1, red: 0, camera: 1, police: 0, tattoo: 1, pointsLost: 1090, fineVnd: 11500000 };
        finishRun(true, "win");
        return;
      }
      updateHud();
    }
  }

  window.__GAME__ = {
    getState: () => ({
      state: game.state,
      mode: game.mode,
      score: game.score,
      distanceM: game.distanceM,
      difficulty: getDifficulty(),
      violations: game.violations,
      lives: game.lives,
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
