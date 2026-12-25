/* Stylized 2.5D top-down Vietnamese street, traffic lights, CSGT, AI cameras & vehicles renderer */
window.Sprites = (function () {
  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawRoadAndEnvironment(ctx, W, H, road, scrollY, time, weather, onSidewalk) {
    const { left, right, width, laneCount, laneW, curbAllowance } = road;
    const isNoel = weather.isNoel;
    const rain = weather.rain;

    // 1. Sidewalk base
    const sidewalkGrad = ctx.createLinearGradient(0, 0, 0, H);
    if (isNoel) {
      sidewalkGrad.addColorStop(0, "#1d2939");
      sidewalkGrad.addColorStop(1, "#273549");
    } else if (rain > 0.25) {
      sidewalkGrad.addColorStop(0, "#242c38");
      sidewalkGrad.addColorStop(1, "#1e2530");
    } else {
      sidewalkGrad.addColorStop(0, "#3f3834");
      sidewalkGrad.addColorStop(1, "#322d2a");
    }
    ctx.fillStyle = sidewalkGrad;
    ctx.fillRect(0, 0, W, H);

    // Drivable sidewalk strip highlight ("vỉa hè gạch con sâu")
    const swW = curbAllowance || 64;
    ctx.fillStyle = onSidewalk ? "rgba(239, 68, 68, 0.16)" : "rgba(255, 255, 255, 0.045)";
    ctx.fillRect(left - 12 - swW, 0, swW, H);
    ctx.fillRect(right + 12, 0, swW, H);

    // Sidewalk tile lines
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    const tileStep = 44;
    const tileOff = scrollY % tileStep;
    for (let y = -tileStep + tileOff; y < H + tileStep; y += tileStep) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(left - 12, y);
      ctx.moveTo(right + 12, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // 2. Curb (Vietnamese yellow-and-black painted curb)
    const curbW = 12;
    const curbSeg = 36;
    const curbOff = scrollY % (curbSeg * 2);
    for (let y = -curbSeg * 2 + curbOff; y < H + curbSeg * 2; y += curbSeg) {
      const idx = Math.floor((y - curbOff) / curbSeg);
      ctx.fillStyle = idx % 2 === 0 ? "#eab308" : "#1f2937";
      ctx.fillRect(left - curbW, y, curbW, curbSeg);
      ctx.fillRect(right, y, curbW, curbSeg);
    }

    // 3. Asphalt road surface
    const roadGrad = ctx.createLinearGradient(left, 0, right, 0);
    if (rain > 0.2) {
      roadGrad.addColorStop(0, "#1c222e");
      roadGrad.addColorStop(0.5, "#252d3c");
      roadGrad.addColorStop(1, "#1c222e");
    } else {
      roadGrad.addColorStop(0, "#2a2f3a");
      roadGrad.addColorStop(0.5, "#333947");
      roadGrad.addColorStop(1, "#2a2f3a");
    }
    ctx.fillStyle = roadGrad;
    ctx.fillRect(left, 0, width, H);

    // Wet specular shimmer in rain
    if (rain > 0.15) {
      ctx.fillStyle = `rgba(125, 211, 252, ${0.06 * rain})`;
      ctx.fillRect(left + width * 0.15, 0, width * 0.16, H);
      ctx.fillRect(left + width * 0.66, 0, width * 0.14, H);
    }

    // Solid white shoulder lines
    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.fillRect(left + 4, 0, 4, H);
    ctx.fillRect(right - 8, 0, 4, H);

    // Dashed lane dividers
    const dashPeriod = 72;
    const dashLen = 34;
    const dashOff = scrollY % dashPeriod;
    for (let i = 1; i < laneCount; i++) {
      const lx = left + i * laneW;
      ctx.fillStyle = i === 2 || i === 3 ? "rgba(253, 224, 71, 0.52)" : "rgba(255, 255, 255, 0.42)";
      for (let y = -dashPeriod + dashOff; y < H + dashPeriod; y += dashPeriod) {
        ctx.fillRect(lx - 2, y, 4, dashLen);
      }
    }

    // 4. Roadside Vietnamese props (set back cleanly outside drivable curb lane)
    drawRoadsideProps(ctx, W, H, road, scrollY, time, isNoel, rain);

    // 5. Warm dawn or rain tint
    if (isNoel) {
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, "rgba(30, 58, 138, 0.14)");
      g.addColorStop(1, "rgba(180, 83, 9, 0.08)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    } else if (rain < 0.3) {
      const sunGrad = ctx.createLinearGradient(0, 0, W * 0.85, H * 0.6);
      sunGrad.addColorStop(0, `rgba(251, 191, 36, ${0.12 * (1 - rain)})`);
      sunGrad.addColorStop(0.5, "rgba(251, 146, 60, 0.04)");
      sunGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.fillStyle = `rgba(15, 23, 42, ${0.2 * rain})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawRoadsideProps(ctx, W, H, road, scrollY, time, isNoel, rain) {
    const { left, right, curbAllowance } = road;
    const sw = (curbAllowance || 64) + 16;
    const propSpacing = 220;
    const startIdx = Math.floor(-scrollY / propSpacing) - 2;
    const endIdx = Math.floor((H - scrollY) / propSpacing) + 2;

    const shops = [
      { label: "CÀ PHÊ", color: "#b45309", stripe: "#fde68a" },
      { label: "BÁNH MÌ", color: "#dc2626", stripe: "#fef3c7" },
      { label: "PHỞ BÒ", color: "#15803d", stripe: "#dcfce7" },
      { label: "TRÀ ĐÁ", color: "#0284c7", stripe: "#e0f2fe" }
    ];

    for (let idx = startIdx; idx <= endIdx; idx++) {
      const y = idx * propSpacing + scrollY;
      const hash = Math.abs((idx * 73856093) ^ 19349663);

      // Far-side Vietnamese shophouse ("nhà ống") rooftops on wide monitors
      const leftRoofLimit = left - sw - 96;
      if (leftRoofLimit > 90) {
        const roofColors = ["#7c2d12", "#334155", "#475569", "#1e3a5f", "#713f12"];
        const rc = roofColors[hash % roofColors.length];
        const rw = Math.min(230, leftRoofLimit - 24);
        ctx.fillStyle = "rgba(0,0,0,0.28)";
        roundRect(ctx, 18 + 6, y + 10, rw, 178, 6);
        ctx.fill();
        ctx.fillStyle = rc;
        roundRect(ctx, 18, y + 4, rw, 178, 6);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.08)";
        ctx.lineWidth = 2;
        for (let rx = 28; rx < 18 + rw - 10; rx += 14) {
          ctx.beginPath();
          ctx.moveTo(rx, y + 10);
          ctx.lineTo(rx, y + 176);
          ctx.stroke();
        }
        if (hash % 2 === 0 && rw > 80) {
          ctx.fillStyle = "#cbd5e1";
          roundRect(ctx, 18 + rw - 40, y + 26, 24, 44, 10);
          ctx.fill();
          ctx.fillStyle = "#94a3b8";
          ctx.fillRect(18 + rw - 40, y + 44, 24, 5);
        }
      }

      const rightRoofStart = right + sw + 96;
      if (W - rightRoofStart > 90) {
        const roofColors = ["#1e3a5f", "#7c2d12", "#3f3f46", "#334155", "#581c87"];
        const rc = roofColors[(hash + 3) % roofColors.length];
        const rw = Math.min(230, W - rightRoofStart - 24);
        ctx.fillStyle = "rgba(0,0,0,0.28)";
        roundRect(ctx, rightRoofStart + 6, y + 24, rw, 178, 6);
        ctx.fill();
        ctx.fillStyle = rc;
        roundRect(ctx, rightRoofStart, y + 18, rw, 178, 6);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.08)";
        ctx.lineWidth = 2;
        for (let rx = rightRoofStart + 10; rx < rightRoofStart + rw - 10; rx += 14) {
          ctx.beginPath();
          ctx.moveTo(rx, y + 24);
          ctx.lineTo(rx, y + 190);
          ctx.stroke();
        }
        if ((hash + 1) % 2 === 0 && rw > 80) {
          ctx.fillStyle = "#e2e8f0";
          roundRect(ctx, rightRoofStart + 16, y + 120, 24, 44, 10);
          ctx.fill();
        }
      }

      // Left sidewalk shop/tree (behind drivable curb strip!)
      if (left > sw + 40) {
        if (hash % 3 === 0) {
          const shop = shops[hash % shops.length];
          drawShopAwning(ctx, Math.max(8, left - sw - 86), y, 80, 96, shop, true);
        } else {
          drawTree(ctx, left - sw - 28, y + 42, 26 + (hash % 6), time + idx, isNoel);
        }
        drawStreetLamp(ctx, left - sw + 4, y + 110, 1, rain > 0.25 || isNoel, isNoel);
      }

      // Right sidewalk shop/tree
      if (W - right > sw + 40) {
        if ((hash + 1) % 3 === 0) {
          const shop = shops[(hash + 2) % shops.length];
          drawShopAwning(ctx, right + sw + 6, y + 25, 80, 96, shop, false);
        } else {
          drawTree(ctx, right + sw + 28, y + 60, 25 + ((hash >> 2) % 7), time + idx * 1.4, isNoel);
        }
        drawStreetLamp(ctx, right + sw - 4, y + 140, -1, rain > 0.25 || isNoel, isNoel);
      }

      // Noel fairy lights
      if (isNoel && idx % 2 === 0) {
        ctx.save();
        ctx.strokeStyle = "rgba(255,255,255,0.22)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(left - 12, y);
        ctx.quadraticCurveTo((left + right) / 2, y + 28, right + 12, y);
        ctx.stroke();

        const bulbs = 11;
        const colors = ["#ef4444", "#fde047", "#22c55e", "#38bdf8"];
        for (let b = 1; b < bulbs; b++) {
          const t = b / bulbs;
          const bx = left - 12 + (right - left + 24) * t;
          const by = y + Math.sin(t * Math.PI) * 15;
          const c = colors[(b + Math.abs(idx)) % colors.length];
          const glow = 0.65 + 0.35 * Math.sin(time * 5 + b + idx);
          ctx.fillStyle = c;
          ctx.globalAlpha = glow;
          ctx.beginPath();
          ctx.arc(bx, by, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  function drawShopAwning(ctx, x, y, w, h, shop, isLeft) {
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.34)";
    roundRect(ctx, x + 5, y + 7, w, h, 8);
    ctx.fill();
    ctx.fillStyle = shop.color;
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.fillStyle = shop.stripe;
    ctx.globalAlpha = 0.24;
    for (let sy = y + 8; sy < y + h - 8; sy += 16) {
      ctx.fillRect(x + 4, sy, w - 8, 7);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#111827";
    const sx = isLeft ? x + w - 24 : x + 4;
    roundRect(ctx, sx, y + 10, 20, h - 20, 4);
    ctx.fill();
    ctx.save();
    ctx.translate(sx + 10, y + h / 2);
    ctx.rotate(isLeft ? Math.PI / 2 : -Math.PI / 2);
    ctx.fillStyle = "#fde68a";
    ctx.font = "800 10.5px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(shop.label, 0, 0);
    ctx.restore();
    ctx.restore();
  }

  function drawTree(ctx, x, y, r, phase, isNoel) {
    ctx.save();
    const sway = Math.sin(phase * 1.8) * 2.2;
    ctx.fillStyle = "rgba(0,0,0,0.34)";
    ctx.beginPath();
    ctx.arc(x + 7, y + 9, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isNoel ? "#14532d" : "#166534";
    ctx.beginPath();
    ctx.arc(x + sway, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isNoel ? "#15803d" : "#22c55e";
    ctx.beginPath();
    ctx.arc(x - r * 0.22 + sway, y - r * 0.2, r * 0.65, 0, Math.PI * 2);
    ctx.fill();
    if (isNoel) {
      ctx.fillStyle = "#e0f2fe";
      ctx.beginPath();
      ctx.arc(x + sway, y - r * 0.1, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.arc(x + r * 0.35 + sway, y + r * 0.2, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(x - r * 0.32 + sway, y + r * 0.3, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawStreetLamp(ctx, x, y, dir, lit, isNoel) {
    ctx.save();
    ctx.fillStyle = "#64748b";
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dir * 18, y);
    ctx.stroke();
    if (lit) {
      const lx = x + dir * 20;
      const g = ctx.createRadialGradient(lx, y, 2, lx, y, 48);
      g.addColorStop(0, isNoel ? "rgba(254, 240, 138, 0.42)" : "rgba(253, 224, 71, 0.34)");
      g.addColorStop(1, "rgba(253, 224, 71, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, y, 48, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ===== SCENARIO #2 & #3: INTERSECTION TRAFFIC LIGHT (RED / YELLOW / GREEN) ===== */
  function drawTrafficIntersection(ctx, road, inter, time, lang) {
    const { left, width } = road;
    const y = inter.y;
    ctx.save();

    // Zebra crosswalk
    ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
    const stripeW = 24;
    for (let x = left + 16; x < left + width - 22; x += stripeW * 1.85) {
      ctx.fillRect(x, y - 48, stripeW, 44);
    }

    // Stop line ("VẠCH DỪNG") below crosswalk
    const stopColor = inter.phase === "red"
      ? "rgba(239, 68, 68, 0.92)"
      : inter.phase === "yellow"
        ? "rgba(251, 191, 36, 0.92)"
        : "rgba(34, 197, 94, 0.72)";
    ctx.fillStyle = stopColor;
    ctx.fillRect(left + 4, y + 6, width - 8, 8);

    // Subtle glowing caution zone on road when red/yellow
    if (inter.phase === "red" || inter.phase === "yellow") {
      ctx.fillStyle = inter.phase === "red" ? "rgba(239, 68, 68, 0.14)" : "rgba(251, 191, 36, 0.14)";
      ctx.fillRect(left + 4, y - 50, width - 8, 60);
    }

    // Overhead steel gantry beam
    ctx.fillStyle = "#334155";
    ctx.fillRect(left - 18, y - 62, width + 36, 10);
    ctx.fillStyle = "#475569";
    ctx.fillRect(left - 18, y - 62, width + 36, 3);

    // Two glowing 3-lamp signal boxes on the gantry
    const lampXs = [left + width * 0.28, left + width * 0.72];
    lampXs.forEach((lx) => {
      ctx.fillStyle = "#0f172a";
      roundRect(ctx, lx - 48, y - 76, 96, 32, 8);
      ctx.fill();
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const lights = [
        { key: "red", dx: -26, on: "#ef4444", off: "#450a0a" },
        { key: "yellow", dx: 0, on: "#facc15", off: "#422006" },
        { key: "green", dx: 26, on: "#22c55e", off: "#052e16" }
      ];
      lights.forEach((lt) => {
        const active = inter.phase === lt.key;
        if (active) {
          ctx.fillStyle = lt.on;
          ctx.shadowColor = lt.on;
          ctx.shadowBlur = 16;
        } else {
          ctx.fillStyle = lt.off;
          ctx.shadowBlur = 0;
        }
        ctx.beginPath();
        ctx.arc(lx + lt.dx, y - 60, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      });
    });

    // Center status pill + countdown timer
    const badgeColor = inter.phase === "red" ? "#dc2626" : inter.phase === "yellow" ? "#d97706" : "#15803d";
    ctx.fillStyle = badgeColor;
    roundRect(ctx, left + width / 2 - 72, y - 78, 144, 34, 9);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "900 13px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const sec = Math.max(1, Math.ceil(inter.timer));
    const lbl = inter.phase === "red"
      ? (lang === "en" ? `STOP RED (${sec}s)` : `ĐÈN ĐỎ • DỪNG (${sec}s)`)
      : inter.phase === "yellow"
        ? (lang === "en" ? `YELLOW! (${sec}s)` : `ĐÈN VÀNG! (${sec}s)`)
        : (lang === "en" ? `GREEN GO (${sec}s)` : `ĐÈN XANH (${sec}s)`);
    ctx.fillText(lbl, left + width / 2, y - 61);

    // Optional mounted Camera AI dome on gantry
    if (inter.hasCamera) {
      const cx = left + width - 38;
      ctx.fillStyle = "#1e293b";
      roundRect(ctx, cx - 22, y - 74, 44, 24, 6);
      ctx.fill();
      ctx.fillStyle = Math.floor(time * 6) % 2 === 0 ? "#ef4444" : "#991b1b";
      ctx.beginPath();
      ctx.arc(cx - 10, y - 62, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f8fafc";
      ctx.font = "800 9.5px Segoe UI, sans-serif";
      ctx.fillText("AI", cx + 8, y - 62);
    }

    ctx.restore();
  }

  /* ===== SCENARIO #4: AI SPEED / VIOLATION CAMERA ("PHẠT NGUỘI") ===== */
  function drawSpeedCamera(ctx, road, cam, time, lang) {
    const { left, right, width } = road;
    const y = cam.y;
    ctx.save();

    // Translucent radar scan line across the road
    const pulse = 0.14 + 0.08 * Math.sin(time * 10);
    ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
    ctx.fillRect(left + 4, y - 16, width - 8, 32);

    ctx.strokeStyle = "rgba(248, 113, 113, 0.72)";
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(left + 4, y);
    ctx.lineTo(right - 4, y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Camera pole & lens box on right curb
    const px = right + 18;
    ctx.fillStyle = "#475569";
    ctx.fillRect(px - 4, y - 28, 8, 56);
    ctx.fillStyle = "#0f172a";
    roundRect(ctx, px - 26, y - 22, 46, 28, 6);
    ctx.fill();
    ctx.strokeStyle = "#f87171";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glowing red recording LED
    ctx.fillStyle = Math.floor(time * 8) % 2 === 0 ? "#ef4444" : "#fecaca";
    ctx.beginPath();
    ctx.arc(px - 12, y - 8, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Overhead warning sign
    ctx.fillStyle = "#0f172a";
    roundRect(ctx, left + width / 2 - 96, y - 42, 192, 24, 6);
    ctx.fill();
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#fde047";
    ctx.font = "900 11.5px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      lang === "en" ? "📸 AI CAMERA • MAX 50 (NO GAS!)" : "📸 CAMERA PHẠT NGUỘI • TỐI ĐA 50!",
      left + width / 2,
      y - 30
    );

    ctx.restore();
  }

  /* ===== SCENARIO #5: CHỐT CẢNH SÁT GIAO THÔNG (CSGT) ===== */
  function drawPoliceCheckpoint(ctx, road, cop, time, lang) {
    ctx.save();
    ctx.translate(cop.x, cop.y);

    // Alternating red & blue police patrol flash halo
    const redPhase = Math.floor(time * 10) % 2 === 0;
    const halo = ctx.createRadialGradient(0, 0, 8, 0, 0, 74);
    halo.addColorStop(0, redPhase ? "rgba(239, 68, 68, 0.36)" : "rgba(56, 189, 248, 0.36)");
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.fill();

    // Traffic cones
    [[-28, -36], [28, -36], [-28, 38], [28, 38]].forEach(([cx, cy]) => {
      ctx.fillStyle = "#f97316";
      ctx.beginPath();
      ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // White/Green CSGT Patrol Motorbike
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    roundRect(ctx, -18 + 4, -26 + 5, 36, 56, 9);
    ctx.fill();
    ctx.fillStyle = "#f8fafc";
    roundRect(ctx, -17, -26, 34, 54, 9);
    ctx.fill();
    ctx.fillStyle = "#16a34a";
    ctx.fillRect(-17, -2, 34, 10);
    // Siren lights on bike
    ctx.fillStyle = redPhase ? "#ef4444" : "#1e293b";
    ctx.fillRect(-13, -24, 10, 6);
    ctx.fillStyle = redPhase ? "#1e293b" : "#38bdf8";
    ctx.fillRect(3, -24, 10, 6);

    // CSGT Officer in iconic mustard-yellow uniform waving striped baton
    const ox = cop.side === "left" ? 26 : -26;
    ctx.fillStyle = "#ca8a04";
    roundRect(ctx, ox - 11, -9, 22, 18, 7);
    ctx.fill();
    // Officer cap
    ctx.fillStyle = "#eab308";
    ctx.beginPath();
    ctx.arc(ox, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.arc(ox, -5, 3, 0, Math.PI * 2);
    ctx.fill();
    // Waving red/white traffic baton
    const wave = Math.sin(time * 12) * 0.45;
    ctx.save();
    ctx.translate(ox, 0);
    ctx.rotate(wave);
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(cop.side === "left" ? 20 : -20, -10);
    ctx.stroke();
    ctx.strokeStyle = "#ffffff";
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.restore();

    // Label pill
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    roundRect(ctx, -38, -56, 76, 20, 6);
    ctx.fill();
    ctx.strokeStyle = redPhase ? "#ef4444" : "#38bdf8";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#fde047";
    ctx.font = "900 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(lang === "en" ? "👮 POLICE" : "👮 CHỐT CSGT", 0, -46);

    ctx.restore();
  }

  function drawFinishGate(ctx, road, y, lang, isNoel) {
    const { left, width } = road;
    ctx.save();
    const sq = 16;
    const cols = Math.ceil(width / sq);
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? "#f8fafc" : "#0f172a";
        ctx.fillRect(left + c * sq, y + r * sq, Math.min(sq, left + width - (left + c * sq)), sq);
      }
    }

    const bannerY = y - 46;
    ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
    roundRect(ctx, left - 12, bannerY, width + 24, 42, 10);
    ctx.fill();
    ctx.strokeStyle = isNoel ? "#ef4444" : "#22c55e";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "#fde047";
    ctx.font = "900 18px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const text = lang === "en"
      ? "🏢 OFFICE GATE • PUNCH CLOCK 08:30 ✅"
      : "🏢 CỔNG CÔNG TY • MÁY CHẤM CÔNG 08:30 ✅";
    ctx.fillText(text, left + width / 2, bannerY + 21);
    ctx.restore();
  }

  function drawPlayer(ctx, p, time, weather, onSidewalk) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.tilt);

    if (p.invuln > 0 && !p.nitroActive && Math.floor(time * 16) % 2 === 0) {
      ctx.globalAlpha = 0.48;
    }

    const bodyColor = p.bikeDef.color;
    const accent = p.bikeDef.accent;
    const w = p.w;
    const h = p.h;

    // Headlight beam
    const beamAlpha = weather.rain > 0.2 || weather.isNoel ? 0.34 : 0.18;
    const beamGrad = ctx.createLinearGradient(0, -h * 0.5, 0, -h * 3.1);
    beamGrad.addColorStop(0, `rgba(254, 240, 138, ${beamAlpha})`);
    beamGrad.addColorStop(1, "rgba(254, 240, 138, 0)");
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(-7, -h * 0.45);
    ctx.lineTo(-42, -h * 3.1);
    ctx.lineTo(42, -h * 3.1);
    ctx.lineTo(7, -h * 0.45);
    ctx.closePath();
    ctx.fill();

    // Sidewalk warning ring under bike!
    if (onSidewalk) {
      ctx.strokeStyle = Math.floor(time * 12) % 2 === 0 ? "#ef4444" : "#fbbf24";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Nitro aura & flame
    if (p.nitroActive) {
      const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, h * 0.95);
      aura.addColorStop(0, "rgba(251, 191, 36, 0.45)");
      aura.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, h * 0.95, 0, Math.PI * 2);
      ctx.fill();

      const fl = 22 + Math.sin(time * 45) * 9;
      ctx.fillStyle = "#f97316";
      ctx.beginPath();
      ctx.moveTo(-7, h * 0.48);
      ctx.lineTo(0, h * 0.48 + fl);
      ctx.lineTo(7, h * 0.48);
      ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.moveTo(-3.5, h * 0.48);
      ctx.lineTo(0, h * 0.48 + fl * 0.65);
      ctx.lineTo(3.5, h * 0.48);
      ctx.fill();
    }

    // Shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
    ctx.beginPath();
    ctx.ellipse(4, 6, w * 0.52, h * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tires & exhaust
    ctx.fillStyle = "#0f172a";
    roundRect(ctx, -4.5, -h * 0.52, 9, 16, 4);
    ctx.fill();
    roundRect(ctx, -5.5, h * 0.25, 11, 16, 4);
    ctx.fill();
    ctx.fillStyle = "#94a3b8";
    roundRect(ctx, w * 0.24, h * 0.05, 4.5, h * 0.36, 2);
    ctx.fill();

    // Chassis
    ctx.fillStyle = bodyColor;
    roundRect(ctx, -w * 0.36, -h * 0.38, w * 0.72, h * 0.76, 10);
    ctx.fill();
    ctx.fillStyle = accent;
    roundRect(ctx, -w * 0.14, -h * 0.34, w * 0.28, h * 0.52, 4);
    ctx.fill();

    // Handlebars & mirrors
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-w * 0.56, -h * 0.19);
    ctx.lineTo(w * 0.56, -h * 0.19);
    ctx.stroke();
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.ellipse(-w * 0.54, -h * 0.26, 4.5, 2.5, -0.3, 0, Math.PI * 2);
    ctx.ellipse(w * 0.54, -h * 0.26, 4.5, 2.5, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Headlight & tail light
    ctx.fillStyle = "#fef9c3";
    roundRect(ctx, -5, -h * 0.42, 10, 5, 2);
    ctx.fill();
    ctx.fillStyle = "#ef4444";
    roundRect(ctx, -5, h * 0.34, 10, 4.5, 2);
    ctx.fill();

    // Scarf
    const flutter = Math.sin(time * 18) * 5 - p.vx * 0.018;
    ctx.strokeStyle = weather.isNoel ? "#dc2626" : "#38bdf8";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(4, 2);
    ctx.quadraticCurveTo(8 + flutter, 16, 4 + flutter * 1.4, 26);
    ctx.stroke();

    // Rider jacket & backpack
    ctx.fillStyle = weather.isNoel ? "#991b1b" : "#1e293b";
    roundRect(ctx, -w * 0.44, -6, w * 0.88, 22, 9);
    ctx.fill();
    ctx.fillStyle = "#334155";
    roundRect(ctx, -w * 0.32, 6, w * 0.64, 15, 5);
    ctx.fill();
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Helmet
    ctx.fillStyle = weather.isNoel ? "#dc2626" : "#f8fafc";
    ctx.beginPath();
    ctx.arc(0, -1, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(0, -5, 8.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.fill();
    if (weather.isNoel) {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 10, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawObstacle(ctx, o, time, weather) {
    ctx.save();
    ctx.translate(o.x, o.y);

    if (o.type === "pothole") {
      ctx.fillStyle = "#111827";
      ctx.beginPath();
      ctx.ellipse(0, 0, o.w * 0.52, o.h * 0.5, 0.12, 0, Math.PI * 2);
      ctx.fill();
      const waterGrad = ctx.createRadialGradient(-4, -3, 2, 0, 0, o.w * 0.46);
      waterGrad.addColorStop(0, "#38bdf8");
      waterGrad.addColorStop(0.55, "#1e3a5f");
      waterGrad.addColorStop(1, "#0f172a");
      ctx.fillStyle = waterGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, o.w * 0.44, o.h * 0.42, -0.1, 0, Math.PI * 2);
      ctx.fill();
      const rip = ((time * 1.6 + o.phase) % 1);
      ctx.strokeStyle = `rgba(186, 230, 253, ${0.7 * (1 - rip)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, o.w * 0.42 * rip, o.h * 0.38 * rip, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    /* BONUS #9: BOSS CHÓ VÀNG CHẠY NGANG ĐƯỜNG */
    if (o.type === "dog") {
      const dir = o.vx >= 0 ? 1 : -1;
      const bounce = Math.sin(time * 22) * 2.5;
      ctx.scale(dir, 1);
      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.beginPath();
      ctx.ellipse(0, 8, 17, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      // Wagging tail
      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-14, bounce);
      ctx.lineTo(-22, -6 + Math.sin(time * 30) * 5);
      ctx.stroke();
      // Golden body
      ctx.fillStyle = "#f59e0b";
      roundRect(ctx, -16, -8 + bounce, 28, 15, 7);
      ctx.fill();
      // Head & floppy ears
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(14, -3 + bounce, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#92400e";
      ctx.beginPath();
      ctx.ellipse(10, -8 + bounce, 4.5, 3, -0.4, 0, Math.PI * 2);
      ctx.fill();
      // Cute dark nose
      ctx.fillStyle = "#111827";
      ctx.beginPath();
      ctx.arc(21, -3 + bounce, 2.2, 0, Math.PI * 2);
      ctx.fill();
      // Warning tag above dog
      ctx.scale(dir, 1);
      ctx.fillStyle = "rgba(239, 68, 68, 0.92)";
      roundRect(ctx, -22, -32, 44, 17, 5);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "900 10.5px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🐕 BOSS", 0, -23.5);
      ctx.restore();
      return;
    }

    // Vehicle shadow
    ctx.fillStyle = "rgba(0,0,0,0.38)";
    roundRect(ctx, -o.w * 0.5 + 5, -o.h * 0.5 + 7, o.w, o.h, 12);
    ctx.fill();

    if (o.type === "bus") {
      ctx.fillStyle = "#16a34a";
      roundRect(ctx, -o.w * 0.5, -o.h * 0.5, o.w, o.h, 11);
      ctx.fill();
      ctx.fillStyle = "#f1f5f9";
      roundRect(ctx, -o.w * 0.42, -o.h * 0.42, o.w * 0.84, o.h * 0.84, 8);
      ctx.fill();
      ctx.fillStyle = "#cbd5e1";
      roundRect(ctx, -o.w * 0.28, -o.h * 0.14, o.w * 0.56, o.h * 0.28, 5);
      ctx.fill();
      ctx.fillStyle = "#0f172a";
      roundRect(ctx, -o.w * 0.4, -o.h * 0.48, o.w * 0.8, 13, 4);
      ctx.fill();
      roundRect(ctx, -o.w * 0.36, o.h * 0.41, o.w * 0.72, 9, 3);
      ctx.fill();
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(-o.w * 0.44, o.h * 0.46, 10, 5);
      ctx.fillRect(o.w * 0.44 - 10, o.h * 0.46, 10, 5);
      ctx.fillStyle = "#15803d";
      ctx.font = "900 13px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(weather.isNoel ? "NOEL 19" : "BUS 19", 0, -o.h * 0.27);
    } else if (o.type === "ninja") {
      ctx.rotate(o.swerveTilt || 0);
      ctx.fillStyle = "#fef3c7";
      roundRect(ctx, -o.w * 0.38, -o.h * 0.46, o.w * 0.76, o.h * 0.92, 10);
      ctx.fill();
      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const blinkOn = Math.floor(time * 9) % 2 === 0;
      if (blinkOn && o.blinkerSide) {
        ctx.fillStyle = "#f59e0b";
        ctx.beginPath();
        ctx.arc(o.blinkerSide * (o.w * 0.44), o.h * 0.32, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = o.color || "#f472b6";
      roundRect(ctx, -o.w * 0.48, -10, o.w * 0.96, 26, 11);
      ctx.fill();
      ctx.fillStyle = "#ec4899";
      ctx.beginPath();
      ctx.arc(0, -4, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1e1b4b";
      ctx.beginPath();
      ctx.ellipse(0, -13, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (o.telegraphTimer > 0 && o.swerveDir) {
        const pulse = 0.65 + 0.35 * Math.sin(time * 24);
        ctx.save();
        ctx.rotate(-(o.swerveTilt || 0));
        ctx.globalAlpha = pulse;
        ctx.fillStyle = "#ef4444";
        roundRect(ctx, -22, -o.h * 0.5 - 26, 44, 20, 6);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = "900 13px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(o.swerveDir > 0 ? "⚠ ▶" : "◀ ⚠", 0, -o.h * 0.5 - 16);
        ctx.restore();
      }
    } else if (o.type === "tattoo") {
      /* SCENARIO #6: ANH XĂM TRỔ ĐI SH */
      // Glossy metallic black luxury SH scooter + gold trim
      ctx.fillStyle = "#09090b";
      roundRect(ctx, -o.w * 0.42, -o.h * 0.48, o.w * 0.84, o.h * 0.96, 12);
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Chrome handlebars
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-o.w * 0.55, -o.h * 0.22);
      ctx.lineTo(o.w * 0.55, -o.h * 0.22);
      ctx.stroke();

      // Muscular arms with visible dark tattoo sleeves!
      ctx.fillStyle = "#d6a47a";
      roundRect(ctx, -o.w * 0.56, -12, o.w * 1.12, 22, 9);
      ctx.fill();
      // Tribal ink tattoo stripes on both arms
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2.2;
      [-o.w * 0.44, o.w * 0.36].forEach((ax) => {
        ctx.beginPath();
        ctx.moveTo(ax, -8);
        ctx.lineTo(ax + 6, -2);
        ctx.lineTo(ax, 4);
        ctx.lineTo(ax + 6, 8);
        ctx.stroke();
      });

      // Black tank-top torso & chunky gold chain
      ctx.fillStyle = "#18181b";
      roundRect(ctx, -o.w * 0.34, -10, o.w * 0.68, 24, 7);
      ctx.fill();
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -4, 9, 0.2, Math.PI - 0.2);
      ctx.stroke();

      // Slicked-back hair + dark sunglasses (no helmet!)
      ctx.fillStyle = "#18181b";
      ctx.beginPath();
      ctx.arc(0, -3, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#000";
      ctx.fillRect(-9, -11, 18, 4.5);

      // Clear unmistakable warning tag above SH!
      ctx.fillStyle = "rgba(185, 28, 28, 0.94)";
      roundRect(ctx, -32, -o.h * 0.5 - 24, 64, 19, 6);
      ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.font = "900 10.5px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🕶️ SH PRO", 0, -o.h * 0.5 - 14.5);
    } else if (o.type === "shipper") {
      /* BONUS #8: SHIPPER CÔNG NGHỆ VỪA CHẠY VỪA XEM MAP */
      ctx.rotate(o.swerveTilt || 0);
      ctx.fillStyle = "#1e293b";
      roundRect(ctx, -o.w * 0.36, -o.h * 0.46, o.w * 0.72, o.h * 0.92, 9);
      ctx.fill();
      // Bright green/orange thermal delivery box
      ctx.fillStyle = o.color || "#22c55e";
      roundRect(ctx, -o.w * 0.46, 6, o.w * 0.92, 24, 5);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-o.w * 0.36, 10, o.w * 0.72, 16);
      // Driver shoulders & helmet
      ctx.fillStyle = o.color || "#22c55e";
      roundRect(ctx, -o.w * 0.42, -12, o.w * 0.84, 18, 8);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -6, 10.5, 0, Math.PI * 2);
      ctx.fill();
      // Glowing smartphone on handlebar!
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(-3.5, -o.h * 0.36, 7, 10);
      if (Math.floor(time * 6) % 2 === 0) {
        ctx.fillStyle = "#0f172a";
        roundRect(ctx, -18, -o.h * 0.5 - 22, 36, 17, 5);
        ctx.fill();
        ctx.fillStyle = "#38bdf8";
        ctx.font = "900 10px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("📱 MAP", 0, -o.h * 0.5 - 13.5);
      }
    } else if (o.type === "bagac") {
      ctx.fillStyle = "#1d4ed8";
      roundRect(ctx, -o.w * 0.46, -o.h * 0.48, o.w * 0.92, o.h * 0.96, 8);
      ctx.fill();
      ctx.fillStyle = "#d97706";
      roundRect(ctx, -o.w * 0.38, -4, o.w * 0.76, o.h * 0.46, 4);
      ctx.fill();
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 2;
      ctx.strokeRect(-o.w * 0.34, 0, o.w * 0.68, o.h * 0.38);
      ctx.strokeStyle = "#fde047";
      ctx.beginPath();
      ctx.moveTo(-o.w * 0.36, 0);
      ctx.lineTo(o.w * 0.36, o.h * 0.38);
      ctx.moveTo(o.w * 0.36, 0);
      ctx.lineTo(-o.w * 0.36, o.h * 0.38);
      ctx.stroke();
      ctx.fillStyle = "#334155";
      ctx.beginPath();
      ctx.arc(0, -o.h * 0.24, 10, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Sedan / Taxi
      ctx.fillStyle = o.color || "#e2e8f0";
      roundRect(ctx, -o.w * 0.48, -o.h * 0.48, o.w * 0.96, o.h * 0.96, 13);
      ctx.fill();
      ctx.fillStyle = "#1e293b";
      roundRect(ctx, -o.w * 0.38, -o.h * 0.26, o.w * 0.76, o.h * 0.52, 7);
      ctx.fill();
      ctx.fillStyle = o.color || "#e2e8f0";
      roundRect(ctx, -o.w * 0.32, -o.h * 0.14, o.w * 0.64, o.h * 0.28, 5);
      ctx.fill();
      if (o.isTaxi) {
        ctx.fillStyle = "#fde047";
        roundRect(ctx, -10, -4, 20, 8, 3);
        ctx.fill();
      }
      ctx.fillStyle = o.braking ? "#ff1f1f" : "#ef4444";
      ctx.fillRect(-o.w * 0.4, o.h * 0.43, 10, 5);
      ctx.fillRect(o.w * 0.4 - 10, o.h * 0.43, 10, 5);
    }

    ctx.restore();
  }

  function drawItem(ctx, item, time) {
    const bob = Math.sin(time * 6 + item.phase) * 3.5;
    ctx.save();
    ctx.translate(item.x, item.y + bob);

    if (item.type === "coffee") {
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
      g.addColorStop(0, "rgba(251, 191, 36, 0.55)");
      g.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.moveTo(-10, -12);
      ctx.lineTo(10, -12);
      ctx.lineTo(8, 13);
      ctx.lineTo(-8, 13);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#78350f";
      ctx.fillRect(-8, -7, 16, 13);
      ctx.fillStyle = "#fef3c7";
      ctx.fillRect(-7, 6, 14, 5.5);
      ctx.fillStyle = "rgba(224, 242, 254, 0.85)";
      ctx.fillRect(-5, -9, 5, 4);
      ctx.fillRect(1, -8, 5, 4);
      ctx.strokeStyle = "#22c55e";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(2, -10);
      ctx.lineTo(8, -21);
      ctx.stroke();
    } else if (item.type === "banhmi") {
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
      g.addColorStop(0, "rgba(34, 197, 94, 0.45)");
      g.addColorStop(1, "rgba(34, 197, 94, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(-0.35);
      ctx.fillStyle = "#d97706";
      ctx.beginPath();
      ctx.ellipse(0, 0, 17, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.ellipse(-1, -1.5, 14, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(-10, -2, 20, 3);
      ctx.fillStyle = "#ef4444";
      roundRect(ctx, -5, -8, 10, 16, 2);
      ctx.fill();
    } else {
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
      g.addColorStop(0, "rgba(56, 189, 248, 0.55)");
      g.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#0ea5e9";
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-5, 3);
      ctx.lineTo(0, -4);
      ctx.lineTo(5, 3);
      ctx.stroke();
    }

    ctx.restore();
  }

  return {
    drawRoadAndEnvironment,
    drawTrafficIntersection,
    drawSpeedCamera,
    drawPoliceCheckpoint,
    drawFinishGate,
    drawPlayer,
    drawObstacle,
    drawItem
  };
})();
