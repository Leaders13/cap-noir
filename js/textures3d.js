// ============================================================================
// CAP NOIR AAA — Procedural High-Res PBR Texture & Environment Generator
// Produces crisp Canvas-based Albedo, Bump, Roughness, Emissive & HDR-like EnvMaps
// ============================================================================
import * as THREE from '../vendor/three/three.module.min.js';

const texCache = new Map();

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTex(canvas, { srgb = true, repeat = [1, 1], anisotropy = 4 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = anisotropy;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

// ============================================================================
// 1. MARINE PAINTED STEEL HULL (Albedo + Bump + Roughness)
// ============================================================================
export function getHullSteelTextures(hexColor = '#1c3352') {
  const key = 'hull_v30_' + hexColor;
  if (texCache.has(key)) return texCache.get(key);

  const W = 1024, H = 1024;
  const cMap = makeCanvas(W, H), ctx = cMap.getContext('2d');
  const cBump = makeCanvas(W, H), bctx = cBump.getContext('2d');
  const cRough = makeCanvas(W, H), rctx = cRough.getContext('2d');

  // Base hull paint with realistic sunlit upper freeboard & dark glossy wet splash zone
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0.0, hexColor);
  grad.addColorStop(0.70, hexColor);
  grad.addColorStop(0.86, '#0d1928');
  grad.addColorStop(1.0, '#07101b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, W, H);

  // Satin marine paint roughness (mirror-wet glossy splash zone near waterline!)
  const rGrad = rctx.createLinearGradient(0, 0, 0, H);
  rGrad.addColorStop(0.0, '#787878');
  rGrad.addColorStop(0.66, '#6a6a6a');
  rGrad.addColorStop(0.84, '#2a2a2a');
  rGrad.addColorStop(1.0, '#141414');
  rctx.fillStyle = rGrad;
  rctx.fillRect(0, 0, W, H);

  // Fine welded horizontal & vertical steel hull strakes w/ subtle oil-canning relief!
  const rows = 10, cols = 12;
  const rh = H / rows, cw = W / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const shade = ((r * 17 + c * 11) % 13 - 6) * 1.9;
      ctx.fillStyle = shade > 0 ? `rgba(255,255,255,${shade / 255})` : `rgba(0,0,0,${-shade / 255})`;
      ctx.fillRect(c * cw, r * rh, cw, rh);

      ctx.strokeStyle = 'rgba(0,0,0,0.13)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(c * cw + 0.5, r * rh + 0.5, cw - 1, rh - 1);

      bctx.strokeStyle = '#585858';
      bctx.lineWidth = 2.0;
      bctx.strokeRect(c * cw + 1, r * rh + 1, cw - 2, rh - 2);
      bctx.strokeStyle = '#9e9e9e';
      bctx.lineWidth = 1.2;
      bctx.beginPath();
      bctx.moveTo(c * cw, r * rh + 2.5);
      bctx.lineTo((c + 1) * cw, r * rh + 2.5);
      bctx.stroke();
    }
  }

  // Crisp upper sheer accent pinstripe + boot-top waterline band
  ctx.fillStyle = 'rgba(246, 250, 255, 0.90)';
  ctx.fillRect(0, 26, W, 8);
  ctx.fillStyle = 'rgba(240, 246, 252, 0.28)';
  ctx.fillRect(0, H * 0.84, W, 7);

  // Authentic upper-deck scupper drainage holes + realistic salt/rust weathering streaks!
  for (let i = 0; i < 16; i++) {
    const sx = Math.round((i + 0.4) * (W / 16));
    // Dark recessed scupper slot
    ctx.fillStyle = 'rgba(6,10,16,0.86)';
    ctx.fillRect(sx - 7, 44, 14, 6);
    bctx.fillStyle = '#242424';
    bctx.fillRect(sx - 7, 44, 14, 6);
    // Marine water/oxide rust drain streak below scupper
    const len = 95 + ((i * 83) % 240);
    const sg = ctx.createLinearGradient(sx, 50, sx, 50 + len);
    sg.addColorStop(0, i % 2 === 0 ? 'rgba(124,52,22,0.36)' : 'rgba(180,204,224,0.20)');
    sg.addColorStop(0.55, i % 2 === 0 ? 'rgba(98,42,18,0.14)' : 'rgba(160,185,205,0.08)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sx - 5, 50, 10, len);
  }
  // Subtle waterline rust & sea-spray patina band right above boot-top
  const wlRust = ctx.createLinearGradient(0, H * 0.72, 0, H * 0.88);
  wlRust.addColorStop(0, 'rgba(0,0,0,0)');
  wlRust.addColorStop(0.65, 'rgba(84,38,18,0.18)');
  wlRust.addColorStop(1, 'rgba(18,24,32,0.32)');
  ctx.fillStyle = wlRust;
  ctx.fillRect(0, H * 0.72, W, H * 0.16);

  // Fine salt-spray & micro-roughness paint grain
  for (let i = 0; i < 3600; i++) {
    const x = (i * 397) % W, y = (i * 613) % H;
    const v = (i % 2 === 0) ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},0.025)`;
    ctx.fillRect(x, y, 2, 2);
    rctx.fillStyle = `rgba(${v},${v},${v},0.058)`;
    rctx.fillRect(x, y, 4, 4);
  }

  // White Plimsoll load-line circle + razor-sharp metric draft marks (14M / 12M / 10M / 8M)
  ctx.strokeStyle = 'rgba(232,240,248,0.84)';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.arc(W * 0.5, H * 0.78, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W * 0.5 - 38, H * 0.78);
  ctx.lineTo(W * 0.5 + 38, H * 0.78);
  ctx.stroke();

  ctx.fillStyle = 'rgba(232,240,248,0.84)';
  ctx.font = 'bold 21px monospace';
  ctx.textAlign = 'center';
  for (const [label, yFrac] of [['14M', 0.62], ['12M', 0.72], ['10M', 0.82], ['8M', 0.91]]) {
    ctx.fillText(label, W * 0.14, H * yFrac);
    ctx.fillText(label, W * 0.86, H * yFrac);
  }

  const res = {
    map: toTex(cMap, { srgb: true, repeat: [2, 1], anisotropy: 8 }),
    bumpMap: toTex(cBump, { srgb: false, repeat: [2, 1], anisotropy: 8 }),
    roughnessMap: toTex(cRough, { srgb: false, repeat: [2, 1], anisotropy: 8 }),
  };
  texCache.set(key, res);
  return res;
}

// ============================================================================
// 2. ANTI-FOULING LOWER HULL (Wet Glossy Marine Oxide Red)
// ============================================================================
export function getAntiFoulingTextures() {
  if (texCache.has('antifoul')) return texCache.get('antifoul');
  const W = 256, H = 256;
  const c = makeCanvas(W, H), ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0.0, '#d8dfe8'); // crisp marine boot-top stripe (calibrated for HDRI)
  g.addColorStop(0.09, '#d8dfe8');
  g.addColorStop(0.11, '#8c1f18');
  g.addColorStop(0.6, '#6f1611');
  g.addColorStop(1.0, '#440d09');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Waterline salt line & hull plate lines
  ctx.fillStyle = 'rgba(210,226,234,0.14)';
  ctx.fillRect(0, H * 0.11, W, 10);
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  for (let y = 32; y < H; y += 44) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  const map = toTex(c, { srgb: true, repeat: [2, 1] });
  texCache.set('antifoul', map);
  return map;
}

// ============================================================================
// 3. SUPERSTRUCTURE & CABIN WINDOWS (Painted Steel + Warm Glowing Emissive)
// ============================================================================
export function getCabinWallTextures(isFerry = false) {
  const key = isFerry ? 'cabin_ferry_v33' : 'cabin_std_v33';
  if (texCache.has(key)) return texCache.get(key);

  const W = 1024, H = 512;
  const cMap = makeCanvas(W, H), ctx = cMap.getContext('2d');
  const cEm = makeCanvas(W, H), ectx = cEm.getContext('2d');
  const cBump = makeCanvas(W, H), bctx = cBump.getContext('2d');
  const cRough = makeCanvas(W, H), rctx = cRough.getContext('2d');

  // Calibrated marine off-white painted steel bulkhead (zero HDRI white blowout!)
  const baseG = ctx.createLinearGradient(0, 0, 0, H);
  baseG.addColorStop(0, '#dae1e9');
  baseG.addColorStop(0.55, '#c8d2dd');
  baseG.addColorStop(1, '#adb9c8');
  ctx.fillStyle = baseG;
  ctx.fillRect(0, 0, W, H);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);
  bctx.fillStyle = '#8a8a8a';
  bctx.fillRect(0, 0, W, H);
  // Matte-satin painted steel bulkhead roughness (#b2b2b2) vs mirror-glossy windows (#0c0c0c)!
  rctx.fillStyle = '#b2b2b2';
  rctx.fillRect(0, 0, W, H);

  // Fine vertical marine bulkhead plate seams & subtle stiffener ribs
  ctx.strokeStyle = 'rgba(16,28,44,0.11)';
  ctx.lineWidth = 1.6;
  for (let x = 0; x < W; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    bctx.fillStyle = '#6c6c6c';
    bctx.fillRect(x, 0, 2.5, H);
  }

  const decks = isFerry ? 3 : 2;
  const dh = H / decks;
  for (let d = 0; d < decks; d++) {
    const y0 = d * dh;
    // Deep realistic deck-overhang Ambient Occlusion shadow!
    const ao = ctx.createLinearGradient(0, y0, 0, y0 + dh * 0.32);
    ao.addColorStop(0, 'rgba(8,16,28,0.56)');
    ao.addColorStop(0.55, 'rgba(10,20,34,0.20)');
    ao.addColorStop(1, 'rgba(12,22,36,0)');
    ctx.fillStyle = ao;
    ctx.fillRect(0, y0, W, dh * 0.32);

    // Subtle horizontal steel deck stiffener shadow line
    ctx.fillStyle = isFerry ? '#163c68' : '#8b9cad';
    ctx.fillRect(0, y0 + dh - 7, W, 5);

    if (isFerry) {
      // MODERN CRUISE-FERRY CONTINUOUS REFLECTIVE TINTED GLASS + RECESSED BALCONY MULLIONS
      const wy = y0 + dh * 0.27;
      const wh = dh * 0.38;
      const gg = ctx.createLinearGradient(0, wy, 0, wy + wh);
      gg.addColorStop(0, '#06111e');
      gg.addColorStop(0.36, '#14324d');
      gg.addColorStop(0.52, '#2a567a');
      gg.addColorStop(0.70, '#0d2236');
      gg.addColorStop(1, '#040a12');
      ctx.fillStyle = gg;
      ctx.fillRect(0, wy, W, wh);
      bctx.fillStyle = '#282828';
      bctx.fillRect(0, wy, W, wh);
      rctx.fillStyle = '#0a0a0a'; // Mirror-glossy marine glass!
      rctx.fillRect(0, wy, W, wh);

      const panes = 20;
      const pw = W / panes;
      for (let i = 0; i < panes; i++) {
        const px = i * pw;
        // Diagonal sunlit sky reflection sheen on each pane
        ctx.fillStyle = 'rgba(195,226,252,0.16)';
        ctx.beginPath();
        ctx.moveTo(px + 5, wy);
        ctx.lineTo(px + pw * 0.44, wy);
        ctx.lineTo(px + pw * 0.22, wy + wh);
        ctx.lineTo(px + 2, wy + wh);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(175,194,212,0.82)';
        ctx.fillRect(px, wy, 2.8, wh);
        rctx.fillStyle = '#888888';
        rctx.fillRect(px, wy, 2.8, wh);
        if (((i * 11 + d * 7) % 5) < 2) {
          const eg = ectx.createLinearGradient(px, wy, px, wy + wh);
          eg.addColorStop(0, '#3a2a18');
          eg.addColorStop(0.65, '#c89c5a');
          eg.addColorStop(1, '#f7dd9e');
          ectx.fillStyle = eg;
          ectx.fillRect(px + 3, wy + 3, pw - 6, wh - 6);
        }
      }
      ctx.fillStyle = '#36495e';
      ctx.fillRect(0, wy - 3.5, W, 3.5);
      ctx.fillRect(0, wy + wh, W, 3.5);
    } else {
      // COMMERCIAL VESSEL RECESSED REFLECTIVE MARINE WINDOWS + WATERTIGHT BULKHEAD DOORS
      const wy = y0 + dh * 0.34;
      const wh = dh * 0.24;
      const count = 9;
      const step = W / count;
      for (let i = 0; i < count; i++) {
        if (i === 3 && d === decks - 1) {
          const dx = i * step + step * 0.26;
          ctx.fillStyle = '#aebbc8';
          ctx.fillRect(dx, y0 + dh * 0.26, step * 0.38, dh * 0.68);
          ctx.strokeStyle = 'rgba(14,24,38,0.68)';
          ctx.lineWidth = 3.2;
          ctx.strokeRect(dx, y0 + dh * 0.26, step * 0.38, dh * 0.68);
          ctx.fillStyle = '#101f30';
          ctx.beginPath(); ctx.arc(dx + step * 0.19, y0 + dh * 0.44, 7, 0, Math.PI * 2); ctx.fill();
          bctx.fillStyle = '#404040';
          bctx.strokeRect(dx, y0 + dh * 0.26, step * 0.38, dh * 0.68);
          continue;
        }
        const wx = i * step + step * 0.15;
        const ww = step * 0.58;
        ctx.fillStyle = '#141f2c';
        ctx.fillRect(wx - 3.5, wy - 3.5, ww + 7, wh + 7);
        ctx.fillStyle = 'rgba(235,244,252,0.52)';
        ctx.fillRect(wx - 3.5, wy + wh + 3.5, ww + 7, 2.2);
        bctx.fillStyle = '#282828';
        bctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
        rctx.fillStyle = '#0a0a0a';
        rctx.fillRect(wx, wy, ww, wh);

        const gg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        gg.addColorStop(0, '#06111e');
        gg.addColorStop(0.42, '#1a3f62');
        gg.addColorStop(0.56, '#112940');
        gg.addColorStop(1, '#040a12');
        ctx.fillStyle = gg;
        ctx.fillRect(wx, wy, ww, wh);

        ctx.fillStyle = 'rgba(205,232,252,0.22)';
        ctx.beginPath();
        ctx.moveTo(wx + 4, wy);
        ctx.lineTo(wx + ww * 0.42, wy);
        ctx.lineTo(wx + ww * 0.20, wy + wh);
        ctx.lineTo(wx + 1, wy + wh);
        ctx.closePath();
        ctx.fill();

        if (((i * 7 + d * 5) % 4) === 0) {
          ectx.fillStyle = '#d9ac66';
          ectx.fillRect(wx + 4, wy + 4, ww - 8, wh - 8);
        }
      }
    }
  }

  const res = {
    map: toTex(cMap, { srgb: true, anisotropy: 8 }),
    emissiveMap: toTex(cEm, { srgb: true, anisotropy: 8 }),
    bumpMap: toTex(cBump, { srgb: false, anisotropy: 8 }),
    roughnessMap: toTex(cRough, { srgb: false, anisotropy: 8 }),
  };
  texCache.set(key, res);
  return res;
}

// ============================================================================
// 4. PANORAMIC BRIDGE GLASS (Ultra-Crisp 1024px Reflective Marine Glazing!)
// ============================================================================
export function getBridgeGlassTextures() {
  if (texCache.has('bridge_glass_v33')) return texCache.get('bridge_glass_v33');
  const W = 1024, H = 256;
  const cMap = makeCanvas(W, H), ctx = cMap.getContext('2d');
  const cEm = makeCanvas(W, H), ectx = cEm.getContext('2d');

  // Deep reflective polarized architectural bridge glass
  const baseG = ctx.createLinearGradient(0, 0, 0, H);
  baseG.addColorStop(0.0, '#050d17');
  baseG.addColorStop(0.34, '#112c46');
  baseG.addColorStop(0.48, '#234f75');
  baseG.addColorStop(0.62, '#0b1e30');
  baseG.addColorStop(1.0, '#03080e');
  ctx.fillStyle = baseG;
  ctx.fillRect(0, 0, W, H);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);

  const panes = 10;
  const pw = W / panes;
  for (let i = 0; i < panes; i++) {
    const x = i * pw;
    ctx.fillStyle = 'rgba(205,234,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(x + 8, 8);
    ctx.lineTo(x + pw * 0.44, 8);
    ctx.lineTo(x + pw * 0.22, H - 8);
    ctx.lineTo(x + 4, H - 8);
    ctx.closePath();
    ctx.fill();

    // Subtle bridge console instruments glow (warm amber + radar ECDIS cyan at dusk/night)
    const eg = ectx.createLinearGradient(x, H * 0.44, x, H);
    eg.addColorStop(0, '#000000');
    eg.addColorStop(0.45, i % 3 === 1 ? '#1e6478' : '#583816');
    eg.addColorStop(1, i % 3 === 1 ? '#3ec4dc' : '#dca24c');
    ectx.fillStyle = eg;
    ectx.fillRect(x + 6, H * 0.44, pw - 12, H * 0.48);

    // Crisp anodized steel mullion + heavy-duty marine windshield wiper blade!
    ctx.fillStyle = '#121a24';
    ctx.fillRect(x, 0, 5.5, H);
    ectx.fillStyle = '#000000';
    ectx.fillRect(x, 0, 5.5, H);
    if (i % 2 === 1) {
      ctx.strokeStyle = 'rgba(12,18,24,0.78)';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(x + pw * 0.52, 8);
      ctx.lineTo(x + pw * 0.46, H * 0.58);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#141d28';
  ctx.fillRect(0, 0, W, 10);
  ctx.fillRect(0, H - 10, W, 10);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, 10);
  ectx.fillRect(0, H - 10, W, 10);

  const res = {
    map: toTex(cMap, { srgb: true, anisotropy: 8 }),
    emissiveMap: toTex(cEm, { srgb: true, anisotropy: 8 }),
  };
  texCache.set('bridge_glass_v33', res);
  return res;
}

// ============================================================================
// 5. MARINE DECK TEXTURES (Teak Wood, Anti-Slip Steel, Offshore Helideck)
// ============================================================================
export function getDeckTextures(type = 'wood') {
  const key = 'deck_' + type;
  if (texCache.has(key)) return texCache.get(key);

  const W = 512, H = 512;
  const cMap = makeCanvas(W, H), ctx = cMap.getContext('2d');
  const cBump = makeCanvas(W, H), bctx = cBump.getContext('2d');

  if (type === 'wood') {
    // Rich weathered marine teak decking with dark caulked plank lines
    ctx.fillStyle = '#8b5e36';
    ctx.fillRect(0, 0, W, H);
    bctx.fillStyle = '#888888';
    bctx.fillRect(0, 0, W, H);
    const planks = 24;
    const pw = W / planks;
    for (let i = 0; i < planks; i++) {
      const tone = ((i * 19) % 15) - 7;
      ctx.fillStyle = `rgb(${144 + tone * 2}, ${98 + tone * 2}, ${58 + tone})`;
      ctx.fillRect(i * pw + 1.5, 0, pw - 2.5, H);
      // Dark caulking line
      ctx.fillStyle = '#2c1c0f';
      ctx.fillRect(i * pw, 0, 1.8, H);
      bctx.fillStyle = '#383838';
      bctx.fillRect(i * pw, 0, 2, H);
      // Butt joints
      for (let j = 0; j < 4; j++) {
        const jy = ((i * 97 + j * 131) % H);
        ctx.fillStyle = '#352214';
        ctx.fillRect(i * pw, jy, pw, 1.5);
      }
    }
    const res = {
      map: toTex(cMap, { srgb: true, repeat: [2, 3] }),
      bumpMap: toTex(cBump, { srgb: false, repeat: [2, 3] }),
    };
    texCache.set(key, res);
    return res;
  }

  if (type === 'helideck') {
    ctx.fillStyle = '#1d6945';
    ctx.fillRect(0, 0, W, H);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, W, H);
    // Non-slip grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    for (let i = 0; i < W; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(W, i); ctx.stroke();
    }
    // White perimeter ring
    ctx.strokeStyle = '#f2f6fa';
    ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(W / 2, H / 2, W * 0.43, 0, Math.PI * 2); ctx.stroke();
    // Yellow Touchdown / Positioning Circle (TD/PM)
    ctx.strokeStyle = '#f5c22c';
    ctx.lineWidth = 22;
    ctx.beginPath(); ctx.arc(W / 2, H / 2, W * 0.30, 0, Math.PI * 2); ctx.stroke();
    // Bold crisp white H
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(W * 0.37, H * 0.28, W * 0.06, H * 0.44);
    ctx.fillRect(W * 0.57, H * 0.28, W * 0.06, H * 0.44);
    ctx.fillRect(W * 0.37, H * 0.47, W * 0.26, H * 0.06);
    // Stencil markings
    ctx.fillStyle = '#f4f8fc';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('12.8t', W * 0.5, H * 0.17);
    ctx.fillText('22', W * 0.5, H * 0.87);

    const res = {
      map: toTex(cMap, { srgb: true, repeat: [1, 1] }),
      bumpMap: toTex(cBump, { srgb: false, repeat: [1, 1] }),
    };
    texCache.set(key, res);
    return res;
  }

  // Anti-slip marine deck coating (steel_red / steel_green / steel_gray)
  const baseCol = type === 'steel_red' ? '#7a2c24'
    : type === 'steel_green' ? '#1e5b47'
    : type === 'steel_blue' ? '#2c465f'
    : '#435160';
  ctx.fillStyle = baseCol;
  ctx.fillRect(0, 0, W, H);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, W, H);

  // Subtle steel plate grid + anti-slip grain
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2;
  for (let i = 0; i < W; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(W, i); ctx.stroke();
    bctx.strokeStyle = '#606060';
    bctx.beginPath(); bctx.moveTo(i, 0); bctx.lineTo(i, H); bctx.stroke();
    bctx.beginPath(); bctx.moveTo(0, i); bctx.lineTo(W, i); bctx.stroke();
  }
  // Safety yellow walkway borders
  ctx.fillStyle = 'rgba(235,190,45,0.65)';
  ctx.fillRect(22, 0, 8, H);
  ctx.fillRect(W - 30, 0, 8, H);

  for (let i = 0; i < 1600; i++) {
    const x = (i * 151) % W, y = (i * 277) % H;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(x, y, 2, 2);
  }

  const res = {
    map: toTex(cMap, { srgb: true, repeat: [2, 4] }),
    bumpMap: toTex(cBump, { srgb: false, repeat: [2, 4] }),
  };
  texCache.set(key, res);
  return res;
}

// ============================================================================
// 6. CORRUGATED SHIPPING CONTAINERS (Realistic Ribs + Maritime Lines!)
// ============================================================================
const CONTAINER_LINES = [
  { name: 'CMA CGM', bg: '#163560', fg: '#ffffff', stripe: '#d92b3a' },
  { name: 'MAERSK',  bg: '#3f9bc9', fg: '#ffffff', stripe: '#ffffff' },
  { name: 'MSC',     bg: '#d49a1e', fg: '#141920', stripe: '#1a2028' },
  { name: 'HAPAG',   bg: '#d9621c', fg: '#ffffff', stripe: '#1b345c' },
  { name: 'EVERGREEN', bg: '#1d6f44', fg: '#ffffff', stripe: '#ffffff' },
  { name: 'COSCO',   bg: '#b02828', fg: '#ffffff', stripe: '#f2f4f8' },
  { name: 'ONE',     bg: '#bf266c', fg: '#ffffff', stripe: '#ffffff' },
];

export function getContainerTextures(idx = 0) {
  const line = CONTAINER_LINES[Math.abs(idx) % CONTAINER_LINES.length];
  const key = 'cont_' + line.name;
  if (texCache.has(key)) return texCache.get(key);

  const W = 256, H = 128;
  const cMap = makeCanvas(W, H), ctx = cMap.getContext('2d');
  const cBump = makeCanvas(W, H), bctx = cBump.getContext('2d');

  ctx.fillStyle = line.bg;
  ctx.fillRect(0, 0, W, H);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, W, H);

  // Corrugated vertical steel ribs!
  for (let x = 8; x < W - 8; x += 8) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, 8, 3, H - 16);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x + 3, 8, 2, H - 16);
    bctx.fillStyle = '#404040';
    bctx.fillRect(x, 8, 3, H - 16);
    bctx.fillStyle = '#c8c8c8';
    bctx.fillRect(x + 3, 8, 3, H - 16);
  }
  // Top & bottom frame rails + corner castings
  ctx.fillStyle = 'rgba(0,0,0,0.26)';
  ctx.fillRect(0, 0, W, 8);
  ctx.fillRect(0, H - 8, W, 8);
  ctx.fillRect(0, 0, 8, H);
  ctx.fillRect(W - 8, 0, 8, H);

  // Accent stripe + Shipping line branding
  ctx.fillStyle = line.stripe;
  ctx.fillRect(14, H - 22, W - 28, 5);
  ctx.fillStyle = line.fg;
  ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(line.name, W * 0.5, H * 0.48);

  const res = {
    map: toTex(cMap, { srgb: true }),
    bumpMap: toTex(cBump, { srgb: false }),
  };
  texCache.set(key, res);
  return res;
}

export function getContainerLineCount() {
  return CONTAINER_LINES.length;
}

// ============================================================================
// 7. LIVE PAINTED SHIP NAMEPLATE TEXTURE (Stern Transom & Bow Cheeks!)
// ============================================================================
export function createNameplateTexture(name = 'CAP NOIR', bgHex = '#1c3352', fgHex = '#f7f3e6') {
  const W = 512, H = 96;
  const c = makeCanvas(W, H), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  if (bgHex && bgHex !== 'transparent') {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, W - 8, H - 8);
  }

  const label = (name || 'CAP NOIR').toUpperCase().slice(0, 22);
  let fontSize = 52;
  ctx.font = `800 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
  while (ctx.measureText(label).width > W - 36 && fontSize > 22) {
    fontSize -= 2;
    ctx.font = `800 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = fgHex;
  ctx.fillText(label, W * 0.5, H * 0.52);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// 8. HARBOR CONCRETE QUAY & LIGHTHOUSE MASONRY TEXTURES
// ============================================================================
export function getConcreteQuayTextures() {
  if (texCache.has('quay_concrete_v19')) return texCache.get('quay_concrete_v19');
  const W = 512, H = 512;
  const cMap = makeCanvas(W, H), ctx = cMap.getContext('2d');
  const cBump = makeCanvas(W, H), bctx = cBump.getContext('2d');

  // Realistic sunlit weathered coastal harbor concrete (warm light slate, never dark black!)
  ctx.fillStyle = '#9aa3ad';
  ctx.fillRect(0, 0, W, H);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, W, H);

  for (let y = 0; y < H; y += 64) {
    for (let x = 0; x < W; x += 64) {
      const v = ((x * 7 + y * 13) % 15) - 7;
      ctx.fillStyle = `rgb(${152 + v}, ${158 + v}, ${164 + v})`;
      ctx.fillRect(x + 1, y + 1, 62, 62);
      ctx.strokeStyle = 'rgba(38,46,56,0.28)';
      ctx.strokeRect(x + 0.5, y + 0.5, 63, 63);
      bctx.strokeStyle = '#484848';
      bctx.strokeRect(x + 0.5, y + 0.5, 63, 63);
    }
  }
  for (let i = 0; i < 3200; i++) {
    const x = (i * 193) % W, y = (i * 271) % H;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(25,32,40,0.055)';
    ctx.fillRect(x, y, 2, 2);
  }
  // Recessed steel gantry crane rails running parallel to the quay apron
  for (const ry of [62, 194]) {
    ctx.fillStyle = '#535c66';
    ctx.fillRect(0, ry - 4, W, 10);
    ctx.fillStyle = '#c4ccd4';
    ctx.fillRect(0, ry, W, 3);
    bctx.fillStyle = '#303030';
    bctx.fillRect(0, ry - 4, W, 10);
  }
  // Crisp yellow harbor quay safety line & hazard hatching at edge
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, W, 16);
  ctx.fillStyle = '#1f2937';
  for (let x = -20; x < W + 20; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0); ctx.lineTo(x + 14, 0);
    ctx.lineTo(x + 4, 16); ctx.lineTo(x - 10, 16);
    ctx.closePath();
    ctx.fill();
  }
  // White pedestrian safety corridor line
  ctx.fillStyle = 'rgba(244,248,252,0.75)';
  ctx.fillRect(0, 26, W, 3);

  const res = {
    map: toTex(cMap, { srgb: true, repeat: [5, 5] }),
    bumpMap: toTex(cBump, { srgb: false, repeat: [5, 5] }),
  };
  texCache.set('quay_concrete_v19', res);
  return res;
}

export function getLighthouseTextures() {
  if (texCache.has('lighthouse')) return texCache.get('lighthouse');
  const W = 256, H = 512;
  const cMap = makeCanvas(W, H), ctx = cMap.getContext('2d');
  const cEm = makeCanvas(W, H), ectx = cEm.getContext('2d');

  // Classic crisp red-and-white maritime lighthouse bands
  const bands = 6;
  const bh = H / bands;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#c82d26' : '#eef2f6';
    ctx.fillRect(0, i * bh, W, bh);
  }
  // Masonry weathering lines
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  for (let y = 0; y < H; y += 16) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  // Small glowing tower windows
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);
  for (let i = 1; i < bands; i++) {
    const wy = i * bh - bh * 0.52;
    const wx = ((i * 96) % (W - 36)) + 16;
    ctx.fillStyle = '#202830';
    ctx.fillRect(wx - 2, wy - 2, 16, 24);
    ctx.fillStyle = '#ffcf72';
    ctx.fillRect(wx, wy, 12, 20);
    ectx.fillStyle = '#ffbe4c';
    ectx.fillRect(wx, wy, 12, 20);
  }

  const res = {
    map: toTex(cMap, { srgb: true }),
    emissiveMap: toTex(cEm, { srgb: true }),
  };
  texCache.set('lighthouse', res);
  return res;
}

export function getWarehouseTextures() {
  if (texCache.has('warehouse_v19')) return texCache.get('warehouse_v19');
  const W = 512, H = 256;
  const cMap = makeCanvas(W, H), ctx = cMap.getContext('2d');
  const cEm = makeCanvas(W, H), ectx = cEm.getContext('2d');

  // Modern sunlit architectural light steel port terminal cladding
  const wallG = ctx.createLinearGradient(0, 0, 0, H);
  wallG.addColorStop(0, '#c2ccd6');
  wallG.addColorStop(0.6, '#9aa7b4');
  wallG.addColorStop(1, '#788593');
  ctx.fillStyle = wallG;
  ctx.fillRect(0, 0, W, H);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);

  // Standing-seam corrugated metal cladding
  for (let x = 0; x < W; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(15,24,36,0.09)';
    ctx.fillRect(x, 0, 3, H);
  }
  // Architectural maritime navy fascia + crisp ochre accent band
  ctx.fillStyle = '#1b385a';
  ctx.fillRect(0, 0, W, 34);
  ctx.fillStyle = '#e5a432';
  ctx.fillRect(0, 34, W, 5);

  // Reflective upper ribbon windows + numbered roll-up cargo loading bays
  for (let i = 0; i < 6; i++) {
    const x = 18 + i * 82;
    const wg = ctx.createLinearGradient(0, 56, 0, 80);
    wg.addColorStop(0, '#14263a');
    wg.addColorStop(0.5, '#2b4f72');
    wg.addColorStop(1, '#0e1d2c');
    ctx.fillStyle = wg;
    ctx.fillRect(x, 56, 62, 24);
    if (i % 2 === 0) {
      ectx.fillStyle = '#e0b060';
      ectx.fillRect(x + 2, 58, 58, 20);
    }
    // Steel roll-up dock bay door with horizontal slats
    ctx.fillStyle = '#334150';
    ctx.fillRect(x + 4, 126, 54, 130);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let dy = 134; dy < 252; dy += 10) ctx.fillRect(x + 6, dy, 50, 2);
    if (i % 3 === 1) {
      const bg = ctx.createLinearGradient(0, 148, 0, 256);
      bg.addColorStop(0, '#ffe4a8');
      bg.addColorStop(1, '#9c6e2c');
      ctx.fillStyle = bg;
      ctx.fillRect(x + 8, 152, 46, 104);
      ectx.fillStyle = '#d99e46';
      ectx.fillRect(x + 8, 152, 46, 104);
    }
  }

  const res = {
    map: toTex(cMap, { srgb: true, repeat: [2, 1] }),
    emissiveMap: toTex(cEm, { srgb: true, repeat: [2, 1] }),
  };
  texCache.set('warehouse_v19', res);
  return res;
}

// ============================================================================
// 9. HDR-STYLE PROCEDURAL PMREM ENVIRONMENT MAP (IBL FOR REALISTIC REFLECTIONS!)
// ============================================================================
export function createSkyEnvMap(renderer, mode = 0) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const W = 1024, H = 512;
  const c = makeCanvas(W, H), ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);

  if (mode === 1) {
    // ☀️ JOUR — Photographic Mediterranean/Atlantic HDR Sky + Deep Ocean Bounce
    g.addColorStop(0.00, '#104998');
    g.addColorStop(0.28, '#4696de');
    g.addColorStop(0.46, '#b8e0fa');
    g.addColorStop(0.50, '#eef7fd');
    g.addColorStop(0.515, '#134466');
    g.addColorStop(0.72, '#0a2b46');
    g.addColorStop(1.00, '#041220');
  } else if (mode === 2) {
    // 🌙 NUIT — Dramatic Moonlit Cinema Night HDRI
    g.addColorStop(0.00, '#040912');
    g.addColorStop(0.36, '#0b1829');
    g.addColorStop(0.49, '#1c384e');
    g.addColorStop(0.51, '#081822');
    g.addColorStop(1.00, '#02060b');
  } else {
    // 🌅 SOIR — Photographic Golden Hour Sunset HDRI (Warm Horizon + Deep Cobalt Zenith!)
    g.addColorStop(0.00, '#0c1f40');
    g.addColorStop(0.24, '#2b4470');
    g.addColorStop(0.41, '#bd6a48');
    g.addColorStop(0.485, '#ffca82');
    g.addColorStop(0.505, '#ffe0a8');
    g.addColorStop(0.52, '#22344c');
    g.addColorStop(0.74, '#0c1e30');
    g.addColorStop(1.00, '#050c16');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Paint sunlit volumetric cloud banks in upper hemisphere so glass & clearcoat hulls reflect REAL clouds!
  if (mode !== 2) {
    for (let i = 0; i < 28; i++) {
      const cx = ((i * 193 + 64) % W);
      const cy = H * (0.18 + ((i * 47) % 27) * 0.011);
      const rx = 68 + (i * 31) % 110;
      const ry = 14 + (i * 19) % 26;
      const cg = ctx.createRadialGradient(cx, cy - ry * 0.25, 2, cx, cy, rx);
      if (mode === 1) {
        cg.addColorStop(0, 'rgba(255,255,255,0.88)');
        cg.addColorStop(0.55, 'rgba(230,242,255,0.42)');
        cg.addColorStop(1, 'rgba(230,242,255,0)');
      } else {
        cg.addColorStop(0, 'rgba(255,226,178,0.82)');
        cg.addColorStop(0.55, 'rgba(220,140,92,0.36)');
        cg.addColorStop(1, 'rgba(180,100,72,0)');
      }
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Add bright sun/moon specular hotspot so PBR metallic & glass surfaces catch real photographic glints!
  const sx = mode === 1 ? W * 0.30 : W * 0.72;
  const sy = mode === 1 ? H * 0.23 : mode === 2 ? H * 0.30 : H * 0.43;
  const sr = mode === 2 ? 64 : 130;
  const sg = ctx.createRadialGradient(sx, sy, 3, sx, sy, sr);
  if (mode === 2) {
    sg.addColorStop(0, 'rgba(200,232,255,0.95)');
    sg.addColorStop(0.35, 'rgba(95,148,205,0.42)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
  } else if (mode === 1) {
    sg.addColorStop(0, 'rgba(255,255,250,1)');
    sg.addColorStop(0.24, 'rgba(255,250,228,0.82)');
    sg.addColorStop(0.55, 'rgba(255,245,215,0.35)');
    sg.addColorStop(1, 'rgba(255,245,215,0)');
  } else {
    sg.addColorStop(0, 'rgba(255,250,222,1)');
    sg.addColorStop(0.25, 'rgba(255,192,108,0.88)');
    sg.addColorStop(0.58, 'rgba(255,138,62,0.34)');
    sg.addColorStop(1, 'rgba(255,130,50,0)');
  }
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, W, H);

  const equirect = new THREE.CanvasTexture(c);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;
  const rt = pmrem.fromEquirectangular(equirect);
  equirect.dispose();
  pmrem.dispose();
  return rt.texture;
}

// ============================================================================
// 10. SOFT GLOW SPRITE TEXTURE (For Realistic Light Halos & Spray Particles!)
// ============================================================================
export function getGlowSpriteTexture() {
  if (texCache.has('glow_sprite')) return texCache.get('glow_sprite');
  const S = 128;
  const c = makeCanvas(S, S), ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 1, S / 2, S / 2, S / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.48, 'rgba(255,255,255,0.22)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set('glow_sprite', t);
  return t;
}

// ============================================================================
// 11. ALGIERS FRONT DE MER / MARSEILLE HAUSSMANNIAN ARCADED WATERFRONT FACADE
// ============================================================================
export function getHaussmannArcadeTextures() {
  if (texCache.has('haussmann_v2')) return texCache.get('haussmann_v2');
  const W = 512, H = 512;
  const cMap = makeCanvas(W, H), ctx = cMap.getContext('2d');
  const cEm = makeCanvas(W, H), ectx = cEm.getContext('2d');
  const cBump = makeCanvas(W, H), bctx = cBump.getContext('2d');

  // Photographic Sunlit Algiers Limestone with warm mineral weathering gradient
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0.0, '#f4efe6');
  g.addColorStop(0.55, '#ebe4d6');
  g.addColorStop(1.0, '#d8cebc');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);
  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, W, H);

  // Fine horizontal ashlar limestone block grain
  for (let y = 0; y < H; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? 'rgba(110,95,75,0.06)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(0, y, W, 2);
  }
  for (let i = 0; i < 1800; i++) {
    const x = (i * 197) % W, y = (i * 317) % H;
    ctx.fillStyle = i % 2 ? 'rgba(80,70,55,0.035)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(x, y, 2, 2);
  }

  const floors = 5;
  const fh = H / (floors + 1.3);
  for (let f = 0; f < floors; f++) {
    const y0 = f * fh + 14;
    // Deep carved cornice shadow line
    ctx.fillStyle = '#cfc4b2';
    ctx.fillRect(0, y0 - 5, W, 5);
    const sh = ctx.createLinearGradient(0, y0, 0, y0 + 10);
    sh.addColorStop(0, 'rgba(30,28,24,0.22)');
    sh.addColorStop(1, 'rgba(30,28,24,0)');
    ctx.fillStyle = sh;
    ctx.fillRect(0, y0, W, 10);
    bctx.fillStyle = '#cccccc';
    bctx.fillRect(0, y0 - 5, W, 5);

    const cols = 8;
    const cw = W / cols;
    for (let c = 0; c < cols; c++) {
      const wx = c * cw + cw * 0.24;
      const ww = cw * 0.50;
      const wh = fh * 0.58;
      const wy = y0 + fh * 0.18;

      // Authentic Algiers muted slate-blue louvered shutters
      ctx.fillStyle = (c + f) % 3 === 0 ? '#5c7c98' : '#7a8e9c';
      ctx.fillRect(wx - 6, wy, 5.5, wh);
      ctx.fillRect(wx + ww + 0.5, wy, 5.5, wh);

      // Realistic dark reflective glass (NEVER flat cartoon orange in daytime albedo!)
      const wg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      wg.addColorStop(0, '#1e2c3a');
      wg.addColorStop(0.5, '#344c62');
      wg.addColorStop(1, '#182430');
      ctx.fillStyle = wg;
      ctx.fillRect(wx, wy, ww, wh);
      // White French window crossbars
      ctx.fillStyle = 'rgba(235,230,220,0.65)';
      ctx.fillRect(wx + ww * 0.5 - 0.8, wy, 1.6, wh);
      ctx.fillRect(wx, wy + wh * 0.42, ww, 1.4);
      bctx.fillStyle = '#383838';
      bctx.fillRect(wx, wy, ww, wh);

      // Soft warm interior lamp glow ONLY on emissive map (~35% of apartments lit!)
      if (((c * 13 + f * 7) % 5) < 2) {
        ectx.fillStyle = '#c89552';
        ectx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
      }

      // Delicate dark iron Parisian/Algiers balcony balustrade
      ctx.fillStyle = 'rgba(28,34,42,0.85)';
      ctx.fillRect(wx - 5, wy + wh - 9, ww + 10, 2);
      ctx.fillRect(wx - 5, wy + wh - 2, ww + 10, 3);
      for (let bx = wx - 3; bx <= wx + ww + 3; bx += 6) {
        ctx.fillRect(bx, wy + wh - 9, 1.2, 9);
      }
    }
  }

  // Grand Ground-Floor Arched Colonnade (Boulevard Zighoud Youcef!)
  const archTop = floors * fh + 18;
  const archH = H - archTop;
  ctx.fillStyle = '#e2d8c6';
  ctx.fillRect(0, archTop, W, archH);
  const arches = 6;
  const aw = W / arches;
  for (let i = 0; i < arches; i++) {
    const cx = (i + 0.5) * aw;
    const rad = aw * 0.34;
    // Deep shaded stone archway
    const ag = ctx.createLinearGradient(0, archTop, 0, H);
    ag.addColorStop(0, '#1e2024');
    ag.addColorStop(1, '#3c3630');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(cx, archTop + rad + 12, rad, Math.PI, 0);
    ctx.lineTo(cx + rad, H);
    ctx.lineTo(cx - rad, H);
    ctx.closePath();
    ctx.fill();

    // Subtle warm cafe light inside arches at dusk/night
    ectx.fillStyle = '#a87236';
    ectx.beginPath();
    ectx.arc(cx, archTop + rad + 18, rad * 0.72, Math.PI, 0);
    ectx.lineTo(cx + rad * 0.72, H);
    ectx.lineTo(cx - rad * 0.72, H);
    ectx.closePath();
    ectx.fill();

    bctx.fillStyle = '#252525';
    bctx.beginPath();
    bctx.arc(cx, archTop + rad + 12, rad, Math.PI, 0);
    bctx.lineTo(cx + rad, H);
    bctx.lineTo(cx - rad, H);
    bctx.closePath();
    bctx.fill();
  }

  const res = {
    map: toTex(cMap, { srgb: true, repeat: [2, 1] }),
    emissiveMap: toTex(cEm, { srgb: true, repeat: [2, 1] }),
    bumpMap: toTex(cBump, { srgb: false, repeat: [2, 1] }),
  };
  texCache.set('haussmann_v2', res);
  return res;
}

// ============================================================================
// 12. CASBAH D'ALGER WHITEWASHED MEDITERRANEAN TERRACED FACADES (Photorealistic)
// ============================================================================
export function getCasbahTextures() {
  if (texCache.has('casbah_v2')) return texCache.get('casbah_v2');
  const W = 256, H = 256;
  const cMap = makeCanvas(W, H), ctx = cMap.getContext('2d');
  const cEm = makeCanvas(W, H), ectx = cEm.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#f7f4ee');
  g.addColorStop(0.65, '#eae2d6');
  g.addColorStop(1, '#d4c6b2');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);

  for (let i = 0; i < 900; i++) {
    const x = (i * 131) % W, y = (i * 227) % H;
    ctx.fillStyle = i % 2 ? 'rgba(90,78,62,0.04)' : 'rgba(255,255,255,0.045)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle realistic small Casbah recessed windows (no cartoon neon!)
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const x = 18 + c * 60 + ((r % 2) * 8);
      const y = 26 + r * 78;
      ctx.fillStyle = '#5c7c9a';
      ctx.fillRect(x - 2, y - 2, 18, 26);
      ctx.fillStyle = '#223344';
      ctx.fillRect(x, y, 14, 22);
      if (((r * 5 + c * 3) % 3) === 0) {
        ectx.fillStyle = '#c4924c';
        ectx.fillRect(x + 1, y + 1, 12, 20);
      }
    }
  }
  const res = {
    map: toTex(cMap, { srgb: true }),
    emissiveMap: toTex(cEm, { srgb: true }),
  };
  texCache.set('casbah_v2', res);
  return res;
}

// ============================================================================
// 12b. PORT TERMINAL ASPHALT & ROAD MARKINGS TEXTURE
// ============================================================================
export function getAsphaltPortTextures() {
  if (texCache.has('asphalt_port')) return texCache.get('asphalt_port');
  const W = 512, H = 512;
  const cMap = makeCanvas(W, H), ctx = cMap.getContext('2d');
  ctx.fillStyle = '#3d444d';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 3600; i++) {
    const x = (i * 179) % W, y = (i * 293) % H;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(x, y, 2, 2);
  }
  // White container truck road lane markings
  ctx.fillStyle = 'rgba(235,240,245,0.52)';
  ctx.fillRect(0, 36, W, 6);
  ctx.fillRect(0, H - 42, W, 6);
  for (let x = 20; x < W; x += 64) {
    ctx.fillRect(x, H * 0.5 - 3, 34, 6);
  }
  const map = toTex(cMap, { srgb: true, repeat: [4, 4] });
  texCache.set('asphalt_port', map);
  return map;
}

// ============================================================================
// 13. DJAMAA EL DJAZAÏR (GRANDE MOSQUÉE D'ALGER) CARVED MASHRABIYA MINARET
// ============================================================================
export function getMinaretTextures() {
  if (texCache.has('minaret')) return texCache.get('minaret');
  const W = 256, H = 512;
  const cMap = makeCanvas(W, H), ctx = cMap.getContext('2d');
  const cEm = makeCanvas(W, H), ectx = cEm.getContext('2d');
  const cBump = makeCanvas(W, H), bctx = cBump.getContext('2d');

  // Warm Ivory Marble Cladding
  ctx.fillStyle = '#f2ede2';
  ctx.fillRect(0, 0, W, H);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, W, H);

  // Carved Geometric Islamic Mashrabiya Vertical Glass Lattice Panel in Center!
  ctx.fillStyle = '#1d4d5c';
  ctx.fillRect(W * 0.28, 24, W * 0.44, H - 48);
  ectx.fillStyle = '#38d8a8';
  ectx.fillRect(W * 0.30, 28, W * 0.40, H - 56);

  // Crisp ivory geometric diamond lattice overlay!
  ctx.strokeStyle = '#efe8d8';
  ctx.lineWidth = 4;
  ectx.strokeStyle = '#000000';
  ectx.lineWidth = 5;
  bctx.strokeStyle = '#d8d8d8';
  bctx.lineWidth = 4;
  for (let y = 0; y < H; y += 32) {
    for (let x = W * 0.26; x <= W * 0.74; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, y - 14); ctx.lineTo(x + 14, y);
      ctx.lineTo(x, y + 14); ctx.lineTo(x - 14, y);
      ctx.closePath(); ctx.stroke();

      ectx.beginPath();
      ectx.moveTo(x, y - 14); ectx.lineTo(x + 14, y);
      ectx.lineTo(x, y + 14); ectx.lineTo(x - 14, y);
      ectx.closePath(); ectx.stroke();

      bctx.beginPath();
      bctx.moveTo(x, y - 14); bctx.lineTo(x + 14, y);
      bctx.lineTo(x, y + 14); bctx.lineTo(x - 14, y);
      bctx.closePath(); bctx.stroke();
    }
  }

  // Horizontal Recessed Observation Balconies & Gold Calligraphy Bands
  for (const by of [90, 210, 340, 440]) {
    ctx.fillStyle = '#d5b262';
    ctx.fillRect(0, by, W, 12);
    ctx.fillStyle = '#2d3a46';
    ctx.fillRect(10, by + 12, W - 20, 10);
    ectx.fillStyle = '#ffd57a';
    ectx.fillRect(14, by + 14, W - 28, 6);
  }

  const res = {
    map: toTex(cMap, { srgb: true }),
    emissiveMap: toTex(cEm, { srgb: true }),
    bumpMap: toTex(cBump, { srgb: false }),
  };
  texCache.set('minaret', res);
  return res;
}

// ============================================================================
// 14. MODERN GLASS SKYSCRAPER CURTAIN WALL (CMA CGM Tower, NY, Dubai, SG!)
// ============================================================================
export function getSkyscraperTextures(tintHex = '#234a73') {
  const key = 'sky_v2_' + tintHex;
  if (texCache.has(key)) return texCache.get(key);
  const W = 256, H = 512;
  const cMap = makeCanvas(W, H), ctx = cMap.getContext('2d');
  const cEm = makeCanvas(W, H), ectx = cEm.getContext('2d');

  // Sleek reflective architectural sky-to-horizon glass gradient
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0.0, '#4a77a3');
  g.addColorStop(0.45, tintHex);
  g.addColorStop(1.0, '#16283b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);

  const floors = 28, cols = 10;
  const fh = H / floors, cw = W / cols;
  for (let f = 0; f < floors; f++) {
    // Crisp dark metallic architectural floor slab spandrel
    ctx.fillStyle = 'rgba(18,28,40,0.72)';
    ctx.fillRect(0, f * fh, W, 3.5);
    // Subtle sky sheen reflection across glass ribbon
    const refl = ctx.createLinearGradient(0, f * fh + 3, 0, (f + 1) * fh);
    refl.addColorStop(0, 'rgba(205,232,255,0.16)');
    refl.addColorStop(1, 'rgba(15,30,45,0.08)');
    ctx.fillStyle = refl;
    ctx.fillRect(0, f * fh + 3.5, W, fh - 4);

    // Continuous lit office bands (realistic modern skyscrapers — NOT random checkerboard dots!)
    const litFloor = ((f * 7 + 3) % 4) === 0;
    const bandStart = (f * 3) % 4;
    const bandEnd = Math.min(cols, bandStart + 5);
    for (let c = 0; c < cols; c++) {
      // Fine aluminum vertical curtain-wall mullion
      ctx.fillStyle = 'rgba(210,226,242,0.22)';
      ctx.fillRect(c * cw, f * fh + 3, 1.5, fh - 3);
      if (litFloor && c >= bandStart && c < bandEnd) {
        ectx.fillStyle = f % 2 === 0 ? '#d8b478' : '#8ec4e6';
        ectx.fillRect(c * cw + 2, f * fh + 4.5, cw - 3, fh - 6);
      }
    }
  }
  const res = {
    map: toTex(cMap, { srgb: true }),
    emissiveMap: toTex(cEm, { srgb: true }),
  };
  texCache.set(key, res);
  return res;
}

// ============================================================================
// 15. MARSEILLE NEO-BYZANTINE STRIPED STONE (Notre-Dame de la Garde / La Major)
// ============================================================================
export function getCathedralStripedTextures() {
  if (texCache.has('cath_striped')) return texCache.get('cath_striped');
  const W = 256, H = 256;
  const cMap = makeCanvas(W, H), ctx = cMap.getContext('2d');
  for (let y = 0; y < H; y += 16) {
    ctx.fillStyle = (y / 16) % 2 === 0 ? '#f0e7d8' : '#5f5b52';
    ctx.fillRect(0, y, W, 16);
  }
  const map = toTex(cMap, { srgb: true, repeat: [2, 2] });
  texCache.set('cath_striped', map);
  return map;
}

// ============================================================================
// 16. MARITIME COMPANY STERN FLAGS (FR, DZ, MA, TN, EU, CAP NOIR!)
// ============================================================================
export function getFlagTexture(flagId = 'fr') {
  const key = 'flag_v20_' + (flagId || 'fr');
  if (texCache.has(key)) return texCache.get(key);
  const W = 256, H = 160;
  const c = makeCanvas(W, H), ctx = c.getContext('2d');

  if (flagId === 'dz') {
    ctx.fillStyle = '#006633';
    ctx.fillRect(0, 0, W * 0.5, H);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(W * 0.5, 0, W * 0.5, H);
    // Red crescent & star
    ctx.fillStyle = '#d21034';
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 0.5, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(W * 0.5 + 11, H * 0.5, 29, 0, Math.PI * 2);
    ctx.fill();
    // Clip green half inside crescent hole on left side
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W * 0.5, H);
    ctx.clip();
    ctx.fillStyle = '#006633';
    ctx.beginPath();
    ctx.arc(W * 0.5 + 11, H * 0.5, 29, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Star
    ctx.fillStyle = '#d21034';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 15 : 6.2;
      const a = -Math.PI * 0.5 + (i * Math.PI) / 5;
      const px = W * 0.5 + 16 + Math.cos(a) * r;
      const py = H * 0.5 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (flagId === 'ma') {
    ctx.fillStyle = '#c1272d';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#006233';
    ctx.lineWidth = 7;
    ctx.beginPath();
    const pts = [];
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI * 0.5 + (i * 2 * Math.PI) / 5;
      pts.push([W * 0.5 + Math.cos(a) * 34, H * 0.5 + Math.sin(a) * 34]);
    }
    const order = [0, 2, 4, 1, 3, 0];
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (const idx of order) ctx.lineTo(pts[idx][0], pts[idx][1]);
    ctx.stroke();
  } else if (flagId === 'tn') {
    ctx.fillStyle = '#e70013';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(W * 0.5, H * 0.5, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e70013';
    ctx.beginPath(); ctx.arc(W * 0.5, H * 0.5, 29, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(W * 0.5 + 8, H * 0.5, 23, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e70013';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 12 : 5;
      const a = -Math.PI * 0.5 + (i * Math.PI) / 5;
      const px = W * 0.5 + 12 + Math.cos(a) * r;
      const py = H * 0.5 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  } else if (flagId === 'eu') {
    ctx.fillStyle = '#003399';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffcc00';
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      const cx = W * 0.5 + Math.cos(a) * 44;
      const cy = H * 0.5 + Math.sin(a) * 44;
      ctx.beginPath(); ctx.arc(cx, cy, 5.2, 0, Math.PI * 2); ctx.fill();
    }
  } else if (flagId === 'capnoir') {
    ctx.fillStyle = '#0b192c';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, 14, W, 8);
    ctx.fillRect(0, H - 22, W, 8);
    ctx.strokeStyle = '#ffd36e';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(W * 0.5, 42); ctx.lineTo(W * 0.5, 118);
    ctx.moveTo(W * 0.5 - 22, 62); ctx.lineTo(W * 0.5 + 22, 62);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W * 0.5, 96, 26, 0.25, Math.PI - 0.25);
    ctx.stroke();
  } else if (flagId === 'lic_cmacgm') {
    ctx.fillStyle = '#0b2559';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(0, H - 26, W, 16);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('CMA CGM', W * 0.5, H * 0.44);
  } else if (flagId === 'lic_corsicalinea') {
    ctx.fillStyle = '#c81e2b';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, H * 0.68, W, 18);
    ctx.font = '900 34px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('CORSICA', W * 0.5, H * 0.36);
    ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('LINEA', W * 0.5, H * 0.56);
  } else if (flagId === 'lic_algerieferries') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#059669';
    ctx.fillRect(0, 0, W, 24);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, H - 24, W, 24);
    ctx.fillStyle = '#065f46';
    ctx.font = '900 30px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('ALGÉRIE', W * 0.5, H * 0.40);
    ctx.fillStyle = '#b91c1c';
    ctx.font = '800 24px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('FERRIES', W * 0.5, H * 0.62);
  } else if (flagId === 'lic_maersk') {
    ctx.fillStyle = '#42b0d5';
    ctx.fillRect(0, 0, W, H);
    // Iconic 7-pointed white star!
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const r = i % 2 === 0 ? 48 : 19;
      const a = -Math.PI * 0.5 + (i * Math.PI) / 7;
      const px = W * 0.5 + Math.cos(a) * r;
      const py = H * 0.5 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  } else if (flagId === 'lic_msc') {
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, W - 24, H - 24);
    ctx.fillStyle = '#facc15';
    ctx.font = '900 66px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('MSC', W * 0.5, H * 0.52);
  } else if (flagId === 'lic_hapag') {
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, H * 0.72, W, H * 0.28);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 32px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('HAPAG-LLOYD', W * 0.5, H * 0.42);
  } else if (flagId === 'lic_bourbon') {
    ctx.fillStyle = '#f97316';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, W, 28);
    ctx.fillRect(0, H - 28, W, 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 38px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('BOURBON', W * 0.5, H * 0.52);
  } else {
    // France Tricolore
    ctx.fillStyle = '#002395';
    ctx.fillRect(0, 0, W / 3, H);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(W / 3, 0, W / 3, H);
    ctx.fillStyle = '#ed2939';
    ctx.fillRect((2 * W) / 3, 0, W / 3, H);
  }

  // Subtle woven fabric shading
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, 'rgba(255,255,255,0.12)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.04)');
  g.addColorStop(1, 'rgba(0,0,0,0.14)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  texCache.set(key, tex);
  return tex;
}

// ============================================================================
// 17. WARM HARBOR APRON LIGHT POOL (Zero-PointLight Mobile GPU Floodlight!)
// ============================================================================
export function getLightPoolTexture() {
  if (texCache.has('light_pool_v20')) return texCache.get('light_pool_v20');
  const S = 256;
  const c = makeCanvas(S, S), ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S * 0.5, S * 0.5, 4, S * 0.5, S * 0.5, S * 0.5);
  g.addColorStop(0.0, 'rgba(255, 224, 152, 0.85)');
  g.addColorStop(0.35, 'rgba(255, 198, 108, 0.42)');
  g.addColorStop(0.70, 'rgba(240, 168, 72, 0.14)');
  g.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  texCache.set('light_pool_v20', tex);
  return tex;
}

// ============================================================================
// 18. REAL PORT TERMINAL SIGNAGE, PASSENGER TERMINAL GLASS & BRICK WAREHOUSE (v23!)
// ============================================================================
export function createPortSignTexture(title = 'PORT MARITIME', subtitle = 'TERMINAL', accentHex = '#38bdf8') {
  const key = `port_sign_${title}_${subtitle}_${accentHex}`;
  if (texCache.has(key)) return texCache.get(key);
  const W = 512, H = 128;
  const c = makeCanvas(W, H), ctx = c.getContext('2d');
  ctx.fillStyle = '#091829';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, W, 10);
  ctx.fillRect(0, H - 8, W, 8);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 14, W - 12, H - 26);

  const t1 = (title || 'PORT').toUpperCase().slice(0, 26);
  let fs = 38;
  ctx.font = `900 ${fs}px "Segoe UI", system-ui, sans-serif`;
  while (ctx.measureText(t1).width > W - 36 && fs > 20) {
    fs -= 2;
    ctx.font = `900 ${fs}px "Segoe UI", system-ui, sans-serif`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(t1, W * 0.5, H * 0.44);

  ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = accentHex;
  ctx.fillText((subtitle || 'TERMINAL MARITIME').toUpperCase().slice(0, 34), W * 0.5, H * 0.77);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  texCache.set(key, tex);
  return tex;
}

export function getTerminalGlassTextures() {
  if (texCache.has('term_glass_v23')) return texCache.get('term_glass_v23');
  const W = 512, H = 256;
  const cMap = makeCanvas(W, H), ctx = cMap.getContext('2d');
  const cEm = makeCanvas(W, H), ectx = cEm.getContext('2d');

  // Modern steel-and-glass cruise/ferry maritime terminal facade
  ctx.fillStyle = '#dce4ec';
  ctx.fillRect(0, 0, W, H);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);

  // Horizontal aluminum floor slabs
  for (let y = 0; y < H; y += 64) {
    ctx.fillStyle = '#c5d1dc';
    ctx.fillRect(0, y, W, 12);
    ctx.fillStyle = '#9aa8b6';
    ctx.fillRect(0, y + 12, W, 3);
  }
  // Tall curtain-wall blue-tinted glass bays with warm interior passenger halls
  for (let row = 0; row < 4; row++) {
    const y = row * 64 + 16;
    for (let x = 8; x < W - 8; x += 32) {
      const lit = ((row * 7 + x) % 5) !== 0;
      const grad = ctx.createLinearGradient(x, y, x, y + 44);
      grad.addColorStop(0, '#1e3a5f');
      grad.addColorStop(0.5, '#2b557e');
      grad.addColorStop(1, '#12263e');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, 26, 44);
      if (lit) {
        ectx.fillStyle = row >= 2 ? '#ffd280' : '#bde0fe';
        ectx.fillRect(x + 2, y + 6, 22, 32);
      }
    }
  }
  const res = {
    map: toTex(cMap, { repeatX: 2, repeatY: 1, srgb: true }),
    emissiveMap: toTex(cEm, { repeatX: 2, repeatY: 1, srgb: true }),
  };
  texCache.set('term_glass_v23', res);
  return res;
}

export function getBrickWarehouseTextures() {
  if (texCache.has('brick_wh_v23')) return texCache.get('brick_wh_v23');
  const W = 512, H = 256;
  const cMap = makeCanvas(W, H), ctx = cMap.getContext('2d');
  const cEm = makeCanvas(W, H), ectx = cEm.getContext('2d');

  // Historic Hanseatic / European red brick waterfront masonry
  ctx.fillStyle = '#7c2d23';
  ctx.fillRect(0, 0, W, H);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);

  for (let y = 0; y < H; y += 8) {
    const off = ((y / 8) % 2) * 10;
    for (let x = -10; x < W; x += 20) {
      const shade = ((x * 5 + y * 11) % 24) - 12;
      ctx.fillStyle = `rgb(${122 + shade}, ${46 + Math.floor(shade * 0.4)}, ${36 + Math.floor(shade * 0.3)})`;
      ctx.fillRect(x + off + 1, y + 1, 18, 6);
    }
  }
  // Stone cornice bands + arched industrial windows
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(0, 0, W, 10);
  ctx.fillRect(0, 126, W, 8);
  for (let row = 0; row < 2; row++) {
    const wy = row === 0 ? 32 : 154;
    for (let x = 22; x < W - 22; x += 56) {
      ctx.fillStyle = '#1b2430';
      ctx.fillRect(x, wy + 12, 28, 44);
      ctx.beginPath(); ctx.arc(x + 14, wy + 12, 14, Math.PI, 0); ctx.fill();
      if (((x + row * 17) % 3) !== 0) {
        ectx.fillStyle = '#ffcf78';
        ectx.fillRect(x + 3, wy + 14, 22, 38);
      }
    }
  }
  const res = {
    map: toTex(cMap, { repeatX: 2, repeatY: 1, srgb: true }),
    emissiveMap: toTex(cEm, { repeatX: 2, repeatY: 1, srgb: true }),
  };
  texCache.set('brick_wh_v23', res);
  return res;
}

// ============================================================================
// 14. PHOTOREALISTIC WET ATLANTIC BASALT SEA-CLIFF PBR TEXTURES (v35!)
// ============================================================================
export function getWetCliffTextures() {
  if (texCache.has('wet_cliff_v35')) return texCache.get('wet_cliff_v35');
  const W = 512, H = 512;
  const cMap = makeCanvas(W, H), ctx = cMap.getContext('2d');
  const cBump = makeCanvas(W, H), bctx = cBump.getContext('2d');
  const cRough = makeCanvas(W, H), rctx = cRough.getContext('2d');

  // Base weathered Atlantic coastal slate & granite stone (calibrated linear midtones!)
  ctx.fillStyle = '#5d6870';
  ctx.fillRect(0, 0, W, H);
  bctx.fillStyle = '#7c7c7c';
  bctx.fillRect(0, 0, W, H);
  rctx.fillStyle = '#9c9c9c';
  rctx.fillRect(0, 0, W, H);

  // Diagonal fractured coastal strata layers, weathered granite ledges & rocky fissures
  for (let i = 0; i < 190; i++) {
    const y = (i / 190) * H;
    const tilt = ((i * 37) % 44) - 22;
    const shade = 62 + ((i * 53) % 72);
    const cool = 6 + ((i * 19) % 14);
    const warmLedge = (i % 7 === 0) ? 14 : 0;
    ctx.strokeStyle = `rgba(${shade + warmLedge}, ${shade + cool + warmLedge * 0.7}, ${shade + cool + 6}, 0.62)`;
    ctx.lineWidth = 2.5 + (i % 8);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(W * 0.33, y + tilt * 0.6, W * 0.66, y - tilt * 0.5, W, y + tilt * 0.25);
    ctx.stroke();

    const bVal = 40 + ((i * 67) % 175);
    bctx.strokeStyle = `rgba(${bVal},${bVal},${bVal},0.72)`;
    bctx.lineWidth = 2 + (i % 6);
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.bezierCurveTo(W * 0.33, y + tilt * 0.6, W * 0.66, y - tilt * 0.5, W, y + tilt * 0.25);
    bctx.stroke();
  }

  // Sharp vertical basalt cracks, sunlit pale quartz/salt ledges & rainwater runoff streaks
  for (let i = 0; i < 105; i++) {
    const x = (i * 97) % W;
    const y0 = (i * 61) % H;
    const len = 60 + ((i * 43) % 190);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(26, 32, 36, 0.72)' : 'rgba(138, 150, 158, 0.34)';
    ctx.lineWidth = 1.6 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x + ((i % 2 ? 1 : -1) * (4 + (i % 12))), y0 + len);
    ctx.stroke();

    bctx.strokeStyle = i % 3 === 0 ? 'rgba(18,18,18,0.85)' : 'rgba(232,232,232,0.52)';
    bctx.lineWidth = 2.2;
    bctx.beginPath();
    bctx.moveTo(x, y0);
    bctx.lineTo(x + ((i % 2 ? 1 : -1) * (4 + (i % 12))), y0 + len);
    bctx.stroke();

    // Wet glistening vertical runoff streaks (lower roughness = wet sheen!)
    rctx.strokeStyle = 'rgba(46,46,46,0.62)';
    rctx.lineWidth = 3 + (i % 5);
    rctx.beginPath();
    rctx.moveTo(x, y0);
    rctx.lineTo(x, y0 + len * 1.15);
    rctx.stroke();
  }

  // Coarse coastal granite grain, salt-spray pale mineral flecks & subtle sea-moss ledges
  for (let i = 0; i < 4600; i++) {
    const x = (i * 193 + 17) % W;
    const y = (i * 317 + 29) % H;
    const isLight = (i % 5 === 0);
    const v = isLight ? 148 : (i % 2 ? 96 : 42);
    ctx.fillStyle = `rgba(${v},${v + 5},${v + 9},0.30)`;
    ctx.fillRect(x, y, 2 + (i % 3), 2 + ((i >> 1) % 3));
    const bv = i % 2 ? 185 : 65;
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.38)`;
    bctx.fillRect(x, y, 2, 2);
  }

  // Darker wet wave-splash tide zone at waterline (still readable slate, never crushed black!)
  const tideGrad = ctx.createLinearGradient(0, H * 0.68, 0, H);
  tideGrad.addColorStop(0, 'rgba(18,24,28,0.0)');
  tideGrad.addColorStop(1, 'rgba(18,24,28,0.48)');
  ctx.fillStyle = tideGrad;
  ctx.fillRect(0, H * 0.68, W, H * 0.32);

  const wetGrad = rctx.createLinearGradient(0, H * 0.58, 0, H);
  wetGrad.addColorStop(0, 'rgba(38,38,38,0.0)');
  wetGrad.addColorStop(1, 'rgba(30,30,30,0.88)');
  rctx.fillStyle = wetGrad;
  rctx.fillRect(0, H * 0.58, W, H * 0.42);

  const res = {
    map: toTex(cMap, { srgb: true, repeat: [3, 2] }),
    bumpMap: toTex(cBump, { srgb: false, repeat: [3, 2] }),
    roughnessMap: toTex(cRough, { srgb: false, repeat: [3, 2] }),
  };
  texCache.set('wet_cliff_v35', res);
  return res;
}

// ============================================================================
// 15. ORGANIC CLOUDY SEA-SPRAY & FOAM PLUME SPRITE (NormalBlending Mist, v35!)
// ============================================================================
export function getSeaSprayTexture() {
  if (texCache.has('sea_spray_v35')) return texCache.get('sea_spray_v35');
  const S = 256;
  const c = makeCanvas(S, S), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);

  // Soft outer misty cloud base (pure natural Atlantic white-grey sea spray!)
  const gBase = ctx.createRadialGradient(S * 0.5, S * 0.5, 4, S * 0.5, S * 0.5, S * 0.47);
  gBase.addColorStop(0.0, 'rgba(222, 232, 236, 0.62)');
  gBase.addColorStop(0.45, 'rgba(202, 216, 222, 0.36)');
  gBase.addColorStop(0.78, 'rgba(182, 198, 206, 0.10)');
  gBase.addColorStop(1.0, 'rgba(180, 198, 206, 0.0)');
  ctx.fillStyle = gBase;
  ctx.fillRect(0, 0, S, S);

  // Layered frothy billow sub-puffs for authentic irregular sea-spray mist silhouette!
  for (let i = 0; i < 34; i++) {
    const ang = (i * 2.39996) % (Math.PI * 2);
    const dist = Math.sqrt((i + 0.5) / 34) * S * 0.29;
    const px = S * 0.5 + Math.cos(ang) * dist;
    const py = S * 0.5 + Math.sin(ang) * dist;
    const rad = 20 + ((i * 19) % 30);
    const gp = ctx.createRadialGradient(px, py, 1, px, py, rad);
    gp.addColorStop(0.0, 'rgba(238, 244, 246, 0.36)');
    gp.addColorStop(0.55, 'rgba(208, 220, 226, 0.14)');
    gp.addColorStop(1.0, 'rgba(195, 212, 218, 0.0)');
    ctx.fillStyle = gp;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft diffused micro-mist wisps (no hard dotted circles!)
  for (let i = 0; i < 24; i++) {
    const ang = (i * 1.91) % (Math.PI * 2);
    const dist = (0.08 + ((i * 37) % 100) / 380) * S;
    const px = S * 0.5 + Math.cos(ang) * dist;
    const py = S * 0.5 + Math.sin(ang) * dist;
    const r = 6 + (i % 4) * 3.5;
    const gd = ctx.createRadialGradient(px, py, 0.5, px, py, r);
    gd.addColorStop(0.0, 'rgba(244, 248, 250, 0.24)');
    gd.addColorStop(1.0, 'rgba(244, 248, 250, 0.0)');
    ctx.fillStyle = gd;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  texCache.set('sea_spray_v35', tex);
  return tex;
}




