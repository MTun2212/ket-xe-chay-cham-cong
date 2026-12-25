/* Stylized 2.5D top-down Vietnamese street & vehicle renderer (100% Canvas vector art) */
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

  function drawRoadAndEnvironment(ctx, W, H, road, scrollY, time, weather) {
    const { left, right, width, laneCount, laneW } = road;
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
      sidewalkGrad.addColorStop(0, "#3b3532");
      sidewalkGrad.addColorStop(1, "#302b28");
    }
    ctx.fillStyle = sidewalkGrad;
    ctx.fillRect(0, 0, W, H);

    // Sidewalk tile lines
    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth = 1;
    const tileStep = 44;
    const tileOff = scrollY % tileStep;
    for (let y = -tileStep + tileOff; y < H + tileStep; y += tileStep) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(left - 10, y);
      ctx.moveTo(right + 10, y);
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

    // Subtle asphalt specular wetness in rain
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
      // Middle divider slightly amber like Vietnamese boulevard
      ctx.fillStyle = i === 2 || i === 3 ? "rgba(253, 224, 71, 0.52)" : "rgba(255, 255, 255, 0.42)";
      for (let y = -dashPeriod + dashOff; y < H + dashPeriod; y += dashPeriod) {
        ctx.fillRect(lx - 2, y, 4, dashLen);
      }
    }

    // Periodic zebra crosswalks
    const crossPeriod = 1450;
    const crossOff = scrollY % crossPeriod;
    const crossY = crossOff - 120;
    if (crossY > -80 && crossY < H + 80) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
      const stripeW = 24;
      for (let x = left + 18; x < right - 24; x += stripeW * 1.9) {
        ctx.fillRect(x, crossY, stripeW, 56);
      }
    }

    // 4. Roadside Vietnamese street props (café awnings, trees, lanterns/Noel lights)
    drawRoadsideProps(ctx, W, H, left, right, scrollY, time, isNoel, rain);

    // 5. Warm morning sunlight or rain tint overlay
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

  function drawRoadsideProps(ctx, W, H, left, right, scrollY, time, isNoel, rain) {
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
      if (left > 190) {
        const roofColors = ["#7c2d12", "#334155", "#475569", "#1e3a5f", "#713f12"];
        const rc = roofColors[hash % roofColors.length];
        const rw = Math.min(260, left - 140);
        ctx.fillStyle = "rgba(0,0,0,0.28)";
        roundRect(ctx, 18 + 6, y + 10, rw, 178, 6);
        ctx.fill();
        ctx.fillStyle = rc;
        roundRect(ctx, 18, y + 4, rw, 178, 6);
        ctx.fill();
        // Corrugated metal roof ribs + water tank (bồn nước Inox!)
        ctx.strokeStyle = "rgba(255,255,255,0.08)";
        ctx.lineWidth = 2;
        for (let rx = 28; rx < 18 + rw - 10; rx += 14) {
          ctx.beginPath();
          ctx.moveTo(rx, y + 10);
          ctx.lineTo(rx, y + 176);
          ctx.stroke();
        }
        if (hash % 2 === 0) {
          ctx.fillStyle = "#cbd5e1";
          roundRect(ctx, 18 + rw - 44, y + 26, 26, 46, 10);
          ctx.fill();
          ctx.fillStyle = "#94a3b8";
          ctx.fillRect(18 + rw - 44, y + 44, 26, 5);
        }
      }

      if (W - right > 190) {
        const roofColors = ["#1e3a5f", "#7c2d12", "#3f3f46", "#334155", "#581c87"];
        const rc = roofColors[(hash + 3) % roofColors.length];
        const rx0 = right + 124;
        const rw = Math.min(260, W - rx0 - 18);
        ctx.fillStyle = "rgba(0,0,0,0.28)";
        roundRect(ctx, rx0 + 6, y + 24, rw, 178, 6);
        ctx.fill();
        ctx.fillStyle = rc;
        roundRect(ctx, rx0, y + 18, rw, 178, 6);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.08)";
        ctx.lineWidth = 2;
        for (let rx = rx0 + 10; rx < rx0 + rw - 10; rx += 14) {
          ctx.beginPath();
          ctx.moveTo(rx, y + 24);
          ctx.lineTo(rx, y + 190);
          ctx.stroke();
        }
        if ((hash + 1) % 2 === 0) {
          ctx.fillStyle = "#e2e8f0";
          roundRect(ctx, rx0 + 18, y + 120, 26, 46, 10);
          ctx.fill();
        }
      }

      // Left sidewalk prop
      if (left > 75) {
        if (hash % 3 === 0) {
          const shop = shops[hash % shops.length];
          drawShopAwning(ctx, Math.max(8, left - 108), y, 86, 98, shop, true);
        } else {
          drawTree(ctx, left - 50, y + 42, 28 + (hash % 7), time + idx, isNoel);
        }
        drawStreetLamp(ctx, left - 18, y + 110, 1, rain > 0.25 || isNoel, isNoel);
      }

      // Right sidewalk prop
      if (W - right > 75) {
        if ((hash + 1) % 3 === 0) {
          const shop = shops[(hash + 2) % shops.length];
          drawShopAwning(ctx, right + 22, y + 25, 86, 98, shop, false);
        } else {
          drawTree(ctx, right + 50, y + 60, 26 + ((hash >> 2) % 8), time + idx * 1.4, isNoel);
        }
        drawStreetLamp(ctx, right + 18, y + 140, -1, rain > 0.25 || isNoel, isNoel);
      }

      // Noel festive overhead fairy lights string across road!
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
    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.34)";
    roundRect(ctx, x + 5, y + 7, w, h, 8);
    ctx.fill();

    // Base roof
    ctx.fillStyle = shop.color;
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();

    // Awning stripes
    ctx.fillStyle = shop.stripe;
    ctx.globalAlpha = 0.24;
    for (let sy = y + 8; sy < y + h - 8; sy += 16) {
      ctx.fillRect(x + 4, sy, w - 8, 7);
    }
    ctx.globalAlpha = 1;

    // Signboard strip
    ctx.fillStyle = "#111827";
    const sx = isLeft ? x + w - 26 : x + 4;
    roundRect(ctx, sx, y + 10, 22, h - 20, 4);
    ctx.fill();

    ctx.save();
    ctx.translate(sx + 11, y + h / 2);
    ctx.rotate(isLeft ? Math.PI / 2 : -Math.PI / 2);
    ctx.fillStyle = "#fde68a";
    ctx.font = "800 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(shop.label, 0, 0);
    ctx.restore();
    ctx.restore();
  }

  function drawTree(ctx, x, y, r, phase, isNoel) {
    ctx.save();
    const sway = Math.sin(phase * 1.8) * 2.2;
    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.34)";
    ctx.beginPath();
    ctx.arc(x + 7, y + 9, r, 0, Math.PI * 2);
    ctx.fill();

    // Canopy
    ctx.fillStyle = isNoel ? "#14532d" : "#166534";
    ctx.beginPath();
    ctx.arc(x + sway, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isNoel ? "#15803d" : "#22c55e";
    ctx.beginPath();
    ctx.arc(x - r * 0.22 + sway, y - r * 0.2, r * 0.65, 0, Math.PI * 2);
    ctx.fill();

    if (isNoel) {
      // Ornaments + frosted crown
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
    ctx.lineTo(x + dir * 20, y);
    ctx.stroke();

    if (lit) {
      const lx = x + dir * 22;
      const g = ctx.createRadialGradient(lx, y, 2, lx, y, 52);
      g.addColorStop(0, isNoel ? "rgba(254, 240, 138, 0.42)" : "rgba(253, 224, 71, 0.34)");
      g.addColorStop(1, "rgba(253, 224, 71, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, y, 52, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFinishGate(ctx, road, y, lang, isNoel) {
    const { left, width } = road;
    ctx.save();
    // Checkered finish strip
    const sq = 16;
    const cols = Math.ceil(width / sq);
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? "#f8fafc" : "#0f172a";
        ctx.fillRect(left + c * sq, y + r * sq, Math.min(sq, left + width - (left + c * sq)), sq);
      }
    }

    // Overhead office archway banner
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

  function drawPlayer(ctx, p, time, weather) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.tilt);

    // Invulnerability blink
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

    // Nitro golden aura & jet flame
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

    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
    ctx.beginPath();
    ctx.ellipse(4, 6, w * 0.52, h * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tires
    ctx.fillStyle = "#0f172a";
    roundRect(ctx, -4.5, -h * 0.52, 9, 16, 4);
    ctx.fill();
    roundRect(ctx, -5.5, h * 0.25, 11, 16, 4);
    ctx.fill();

    // Exhaust pipe
    ctx.fillStyle = "#94a3b8";
    roundRect(ctx, w * 0.24, h * 0.05, 4.5, h * 0.36, 2);
    ctx.fill();

    // Motorbike chassis
    ctx.fillStyle = bodyColor;
    roundRect(ctx, -w * 0.36, -h * 0.38, w * 0.72, h * 0.76, 10);
    ctx.fill();

    // Accent racing stripe
    ctx.fillStyle = accent;
    roundRect(ctx, -w * 0.14, -h * 0.34, w * 0.28, h * 0.52, 4);
    ctx.fill();

    // Handlebars + mirrors
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-w * 0.56, -h * 0.19);
    ctx.lineTo(w * 0.56, -h * 0.19);
    ctx.stroke();

    // Mirrors
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.ellipse(-w * 0.54, -h * 0.26, 4.5, 2.5, -0.3, 0, Math.PI * 2);
    ctx.ellipse(w * 0.54, -h * 0.26, 4.5, 2.5, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Headlight lens & tail brake light
    ctx.fillStyle = "#fef9c3";
    roundRect(ctx, -5, -h * 0.42, 10, 5, 2);
    ctx.fill();
    ctx.fillStyle = "#ef4444";
    roundRect(ctx, -5, h * 0.34, 10, 4.5, 2);
    ctx.fill();

    // Rider fluttering scarf / tie
    const flutter = Math.sin(time * 18) * 5 - p.vx * 0.018;
    ctx.strokeStyle = weather.isNoel ? "#dc2626" : "#38bdf8";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(4, 2);
    ctx.quadraticCurveTo(8 + flutter, 16, 4 + flutter * 1.4, 26);
    ctx.stroke();

    // Rider jacket shoulders (backpack included!)
    ctx.fillStyle = weather.isNoel ? "#991b1b" : "#1e293b";
    roundRect(ctx, -w * 0.44, -6, w * 0.88, 22, 9);
    ctx.fill();

    // Laptop backpack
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
    // Visor
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(0, -5, 8.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.fill();
    // Noel Santa pom-pom on helmet!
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
      // Flooded pothole with concentric animated water ripples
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

    if (o.type === "redlight") {
      // Barricade / stopped barrier across a lane with glowing red traffic signal
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      roundRect(ctx, -o.w * 0.5 + 3, -o.h * 0.5 + 5, o.w, o.h, 6);
      ctx.fill();

      ctx.fillStyle = "#dc2626";
      roundRect(ctx, -o.w * 0.5, -o.h * 0.5, o.w, o.h, 6);
      ctx.fill();

      // White warning chevrons
      ctx.fillStyle = "#f8fafc";
      for (let x = -o.w * 0.42; x < o.w * 0.38; x += 18) {
        ctx.fillRect(x, -o.h * 0.35, 8, o.h * 0.7);
      }

      // Red flashing lamp on top
      const glow = 0.6 + 0.4 * Math.sin(time * 12);
      ctx.fillStyle = `rgba(248, 113, 113, ${glow})`;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fef2f2";
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Shadow for all vehicles
    ctx.fillStyle = "rgba(0,0,0,0.38)";
    roundRect(ctx, -o.w * 0.5 + 5, -o.h * 0.5 + 7, o.w, o.h, 12);
    ctx.fill();

    if (o.type === "bus") {
      // Iconic Vietnamese Green & White City Bus #19
      ctx.fillStyle = "#16a34a";
      roundRect(ctx, -o.w * 0.5, -o.h * 0.5, o.w, o.h, 11);
      ctx.fill();

      // Roof white deck
      ctx.fillStyle = "#f1f5f9";
      roundRect(ctx, -o.w * 0.42, -o.h * 0.42, o.w * 0.84, o.h * 0.84, 8);
      ctx.fill();

      // AC unit on roof
      ctx.fillStyle = "#cbd5e1";
      roundRect(ctx, -o.w * 0.28, -o.h * 0.14, o.w * 0.56, o.h * 0.28, 5);
      ctx.fill();
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Windshield (front = top, moving forward same dir as player)
      ctx.fillStyle = "#0f172a";
      roundRect(ctx, -o.w * 0.4, -o.h * 0.48, o.w * 0.8, 13, 4);
      ctx.fill();
      // Rear window
      roundRect(ctx, -o.w * 0.36, o.h * 0.41, o.w * 0.72, 9, 3);
      ctx.fill();

      // Tail lights
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(-o.w * 0.44, o.h * 0.46, 10, 5);
      ctx.fillRect(o.w * 0.44 - 10, o.h * 0.46, 10, 5);

      // Route badge on roof
      ctx.fillStyle = "#15803d";
      ctx.font = "900 13px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(weather.isNoel ? "NOEL 19" : "BUS 19", 0, -o.h * 0.27);
    } else if (o.type === "ninja") {
      // Iconic "Ninja Lead" scooter + UV hoodie + deceptive blinker!
      ctx.rotate(o.swerveTilt || 0);

      // Scooter body (cream/pearl)
      ctx.fillStyle = "#fef3c7";
      roundRect(ctx, -o.w * 0.38, -o.h * 0.46, o.w * 0.76, o.h * 0.92, 10);
      ctx.fill();
      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Blinking turn signal (the WRONG side before swerving!)
      const blinkOn = Math.floor(time * 9) % 2 === 0;
      if (blinkOn && o.blinkerSide) {
        ctx.fillStyle = "#f59e0b";
        ctx.beginPath();
        ctx.arc(o.blinkerSide * (o.w * 0.44), o.h * 0.32, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(251, 191, 36, 0.35)";
        ctx.beginPath();
        ctx.arc(o.blinkerSide * (o.w * 0.44), o.h * 0.32, 14, 0, Math.PI * 2);
        ctx.fill();
      }

      // Full UV sun hoodie cape (pink/lavender/mint)
      ctx.fillStyle = o.color || "#f472b6";
      roundRect(ctx, -o.w * 0.48, -10, o.w * 0.96, 26, 11);
      ctx.fill();

      // Oversized sun-visor hat & helmet
      ctx.fillStyle = "#ec4899";
      ctx.beginPath();
      ctx.arc(0, -4, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1e1b4b";
      ctx.beginPath();
      ctx.ellipse(0, -13, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Clear fair gameplay warning telegraph arrow right before swerve!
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
    } else if (o.type === "bagac") {
      // Cargo tricycle / shipper loaded with boxes
      ctx.fillStyle = "#1d4ed8";
      roundRect(ctx, -o.w * 0.46, -o.h * 0.48, o.w * 0.92, o.h * 0.96, 8);
      ctx.fill();

      // Cardboard cargo boxes in rear bed
      ctx.fillStyle = "#d97706";
      roundRect(ctx, -o.w * 0.38, -4, o.w * 0.76, o.h * 0.46, 4);
      ctx.fill();
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 2;
      ctx.strokeRect(-o.w * 0.34, 0, o.w * 0.68, o.h * 0.38);
      // Cross ropes
      ctx.strokeStyle = "#fde047";
      ctx.beginPath();
      ctx.moveTo(-o.w * 0.36, 0);
      ctx.lineTo(o.w * 0.36, o.h * 0.38);
      ctx.moveTo(o.w * 0.36, 0);
      ctx.lineTo(-o.w * 0.36, o.h * 0.38);
      ctx.stroke();

      // Driver cab
      ctx.fillStyle = "#334155";
      ctx.beginPath();
      ctx.arc(0, -o.h * 0.24, 10, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Sedan / Taxi
      ctx.fillStyle = o.color || "#e2e8f0";
      roundRect(ctx, -o.w * 0.48, -o.h * 0.48, o.w * 0.96, o.h * 0.96, 13);
      ctx.fill();

      // Windshield & rear glass
      ctx.fillStyle = "#1e293b";
      roundRect(ctx, -o.w * 0.38, -o.h * 0.26, o.w * 0.76, o.h * 0.52, 7);
      ctx.fill();

      // Roof panel
      ctx.fillStyle = o.color || "#e2e8f0";
      roundRect(ctx, -o.w * 0.32, -o.h * 0.14, o.w * 0.64, o.h * 0.28, 5);
      ctx.fill();

      // Taxi roof lamp occasionally
      if (o.isTaxi) {
        ctx.fillStyle = "#fde047";
        roundRect(ctx, -10, -4, 20, 8, 3);
        ctx.fill();
      }

      // Brake lights
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(-o.w * 0.4, o.h * 0.43, 10, 4.5);
      ctx.fillRect(o.w * 0.4 - 10, o.h * 0.43, 10, 4.5);
    }

    ctx.restore();
  }

  function drawItem(ctx, item, time) {
    const bob = Math.sin(time * 6 + item.phase) * 3.5;
    ctx.save();
    ctx.translate(item.x, item.y + bob);

    if (item.type === "coffee") {
      // Glowing amber halo
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
      g.addColorStop(0, "rgba(251, 191, 36, 0.55)");
      g.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();

      // Tall Vietnamese Cà Phê Sữa Đá cup
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.moveTo(-10, -12);
      ctx.lineTo(10, -12);
      ctx.lineTo(8, 13);
      ctx.lineTo(-8, 13);
      ctx.closePath();
      ctx.fill();

      // Coffee brown upper + condensed milk lower
      ctx.fillStyle = "#78350f";
      ctx.fillRect(-8, -7, 16, 13);
      ctx.fillStyle = "#fef3c7";
      ctx.fillRect(-7, 6, 14, 5.5);

      // Ice cubes
      ctx.fillStyle = "rgba(224, 242, 254, 0.85)";
      ctx.fillRect(-5, -9, 5, 4);
      ctx.fillRect(1, -8, 5, 4);

      // Green straw
      ctx.strokeStyle = "#22c55e";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(2, -10);
      ctx.lineTo(8, -21);
      ctx.stroke();
    } else if (item.type === "banhmi") {
      // Healing warm glow
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
      g.addColorStop(0, "rgba(34, 197, 94, 0.45)");
      g.addColorStop(1, "rgba(34, 197, 94, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(-0.35);
      // Crispy golden baguette
      ctx.fillStyle = "#d97706";
      ctx.beginPath();
      ctx.ellipse(0, 0, 17, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.ellipse(-1, -1.5, 14, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Herbs & red paper wrapper
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(-10, -2, 20, 3);
      ctx.fillStyle = "#ef4444";
      roundRect(ctx, -5, -8, 10, 16, 2);
      ctx.fill();
    } else {
      // Green Wave speed/combo ring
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
    drawFinishGate,
    drawPlayer,
    drawObstacle,
    drawItem
  };
})();
