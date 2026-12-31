// ============================================================================
// CAP NOIR — True Satellite Earth Map (Web Mercator Tiles) + Real Scaled Ships
// ============================================================================
window.CAP_WORLDMAP = (() => {
  'use strict';

  const PI = Math.PI;

  // Exact Web Mercator projection: (lat, lon) -> normalized [0..1, 0..1]
  function lonToMercX(lon) {
    return (lon + 180) / 360;
  }
  function latToMercY(lat) {
    const clamped = Math.max(-82, Math.min(82, lat));
    const rad = (clamped * PI) / 180;
    return (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / PI) * 0.5;
  }

  // =========================================================================
  // REAL TOP-DOWN DETAILED SHIP RENDERER (Scaled by Actual Vessel Length!)
  // =========================================================================
  function drawTopDownShip(ctx, classId, liveryHex, pxLen, isPlayer, isMoving, time = 0) {
    const L = pxLen;
    const beamRatio = (classId === 'tug') ? 0.42
      : (classId === 'trawler') ? 0.34
      : (classId === 'psv') ? 0.30
      : (classId === 'coaster') ? 0.28
      : (classId === 'bulker' || classId === 'feeder') ? 0.26
      : 0.24;
    const B = L * beamRatio;
    const hL = L * 0.5, hB = B * 0.5;

    ctx.save();

    // 1) Animated V-Wake Foam & Propeller Wash when sailing!
    if (isMoving) {
      const pulse = 0.85 + 0.15 * Math.sin(time * 6.5);
      const wakeLen = L * (1.15 + 0.12 * pulse);
      const g = ctx.createLinearGradient(-hL, 0, -hL - wakeLen, 0);
      g.addColorStop(0, isPlayer ? 'rgba(225, 248, 255, 0.72)' : 'rgba(186, 230, 253, 0.42)');
      g.addColorStop(1, 'rgba(186, 230, 253, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-hL * 0.85, -hB * 0.55);
      ctx.lineTo(-hL - wakeLen, -hB * 2.2);
      ctx.lineTo(-hL - wakeLen, hB * 2.2);
      ctx.lineTo(-hL * 0.85, hB * 0.55);
      ctx.closePath();
      ctx.fill();
    }

    // 2) Subtle Ocean Shadow under the Hull
    ctx.fillStyle = 'rgba(0, 8, 16, 0.48)';
    ctx.beginPath();
    ctx.moveTo(hL + 1.5, 2.2);
    ctx.quadraticCurveTo(hL * 0.55, -hB + 1.8, -hL * 0.68, -hB * 0.92 + 1.8);
    ctx.lineTo(-hL + 1.5, -hB * 0.65 + 2.2);
    ctx.lineTo(-hL + 1.5, hB * 0.65 + 2.2);
    ctx.lineTo(-hL * 0.68, hB * 0.92 + 1.8);
    ctx.quadraticCurveTo(hL * 0.55, hB + 1.8, hL + 1.5, 2.2);
    ctx.closePath();
    ctx.fill();

    // 3) Sculpted Ship Hull Silhouette (Bow at +X, Stern at -X)
    const hullColor = liveryHex || (classId === 'tanker' ? '#1e293b' : (classId === 'bulker' ? '#7f1d1d' : '#1e3a5f'));
    ctx.fillStyle = hullColor;
    ctx.strokeStyle = isPlayer ? '#ffe28a' : 'rgba(226, 240, 255, 0.55)';
    ctx.lineWidth = isPlayer ? Math.max(1.2, L * 0.042) : Math.max(0.8, L * 0.028);

    ctx.beginPath();
    ctx.moveTo(hL, 0);                                     // Pointed Bow
    ctx.quadraticCurveTo(hL * 0.62, -hB, hL * 0.18, -hB);  // Port Bow Curve
    ctx.lineTo(-hL * 0.78, -hB * 0.94);                    // Port Side
    ctx.quadraticCurveTo(-hL, -hB * 0.85, -hL, -hB * 0.55);// Port Stern Corner
    ctx.lineTo(-hL, hB * 0.55);                            // Transom Stern
    ctx.quadraticCurveTo(-hL, hB * 0.85, -hL * 0.78, hB * 0.94);
    ctx.lineTo(hL * 0.18, hB);                             // Starboard Side
    ctx.quadraticCurveTo(hL * 0.62, hB, hL, 0);            // Starboard Bow Curve
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 4) Authentic Class-Specific Deck Superstructure & Cargo!
    if (classId === 'trawler') {
      // Wooden aft fishing deck + white forward wheelhouse
      ctx.fillStyle = '#92623a';
      ctx.fillRect(-hL * 0.82, -hB * 0.66, L * 0.54, B * 0.66);
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(hL * 0.05, -hB * 0.56, L * 0.24, B * 0.56);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(hL * 0.24, -hB * 0.44, L * 0.06, B * 0.44);
    } else if (classId === 'tug') {
      // Stout tugboat: orange deckhouse, twin dark funnels, aft towing drum
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(-hL * 0.22, -hB * 0.58, L * 0.46, B * 0.58);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-hL * 0.08, -hB * 0.44, L * 0.28, B * 0.44);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(-hL * 0.26, -hB * 0.26, B * 0.14, 0, PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-hL * 0.26,  hB * 0.26, B * 0.14, 0, PI * 2); ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.fillRect(-hL * 0.72, -hB * 0.34, L * 0.18, B * 0.34);
    } else if (classId === 'coaster') {
      // 2 crimson cargo hatches + aft white bridge
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(hL * 0.04, -hB * 0.66, L * 0.32, B * 0.66);
      ctx.fillRect(-hL * 0.36, -hB * 0.66, L * 0.32, B * 0.66);
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(-hL * 0.86, -hB * 0.68, L * 0.22, B * 0.68);
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.arc(-hL * 0.80, 0, B * 0.15, 0, PI * 2); ctx.fill();
    } else if (classId === 'psv') {
      // High forward white bridge + open orange offshore supply deck aft!
      ctx.fillStyle = '#c2410c';
      ctx.fillRect(-hL * 0.88, -hB * 0.68, L * 0.60, B * 0.68);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-hL * 0.78, -hB * 0.36, L * 0.44, B * 0.10);
      ctx.fillRect(-hL * 0.78,  hB * 0.26, L * 0.44, B * 0.10);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(hL * 0.18, -hB * 0.66, L * 0.24, B * 0.66);
    } else if (classId === 'bulker') {
      // 4 large steel cargo holds + 3 crane pedestals + aft bridge
      ctx.fillStyle = '#64748b';
      for (const bx of [0.34, 0.08, -0.18, -0.44]) {
        ctx.fillRect(hL * bx - L * 0.09, -hB * 0.66, L * 0.19, B * 0.66);
      }
      ctx.fillStyle = '#e2e8f0';
      for (const cx of [0.21, -0.05, -0.31]) {
        ctx.beginPath(); ctx.arc(hL * cx, 0, B * 0.13, 0, PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-hL * 0.88, -hB * 0.78, L * 0.18, B * 0.78);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(-hL * 0.94, -hB * 0.22, L * 0.08, B * 0.22);
    } else if (classId === 'feeder' || classId === 'container') {
      // Multi-color container stacks packed across deck + wide white aft bridge wings!
      const cols = ['#dc2626', '#ea580c', '#0d9488', '#2563eb', '#e2e8f0'];
      const bays = classId === 'container' ? 6 : 4;
      const startX = hL * 0.62, bayLen = (L * 0.64) / bays;
      for (let i = 0; i < bays; i++) {
        const bx = startX - (i + 1) * bayLen;
        for (let r = -1; r <= 1; r++) {
          ctx.fillStyle = cols[(i * 2 + r + 4) % cols.length];
          ctx.fillRect(bx + 0.6, r * (B * 0.26) - B * 0.11, bayLen - 1.2, B * 0.22);
        }
      }
      // Wide white bridge superstructure with wings
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-hL * 0.78, -hB * 0.96, L * 0.14, B * 0.96);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-hL * 0.92, -hB * 0.26, L * 0.10, B * 0.26);
    } else if (classId === 'roro') {
      // Sleek white-topped enclosed car carrier deck + forward panoramic bridge + stern ramp
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-hL * 0.88, -hB * 0.82, L * 0.78, B * 0.82);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(hL * 0.52, -hB * 0.68, L * 0.08, B * 0.68);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(-hL * 0.96, -hB * 0.42, L * 0.09, B * 0.42);
    } else if (classId === 'ferry') {
      // Grand white multi-deck Mediterranean passenger & car ferry + twin funnels + blue pool deck!
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-hL * 0.86, -hB * 0.80, L * 0.74, B * 0.80);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-hL * 0.62, -hB * 0.34, L * 0.22, B * 0.34);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(-hL * 0.24, -hB * 0.45, L * 0.14, B * 0.22);
      ctx.fillRect(-hL * 0.24,  hB * 0.23, L * 0.14, B * 0.22);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(hL * 0.42, -hB * 0.72, L * 0.09, B * 0.72);
    } else if (classId === 'chem') {
      // Green cargo deck + bright stainless steel pipes + aft bridge!
      ctx.fillStyle = '#047857';
      ctx.fillRect(-hL * 0.64, -hB * 0.72, L * 0.72, B * 0.72);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-hL * 0.58, -B * 0.10, L * 0.64, B * 0.20);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-hL * 0.88, -hB * 0.88, L * 0.16, B * 0.88);
    } else if (classId === 'tanker') {
      // Massive crimson oil deck + silver longitudinal pipelines + midship manifold + aft bridge!
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(-hL * 0.64, -hB * 0.76, L * 0.74, B * 0.76);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-hL * 0.60, -B * 0.08, L * 0.68, B * 0.16);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-hL * 0.06, -hB * 0.72, L * 0.08, B * 0.72); // Midship manifold
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-hL * 0.88, -hB * 0.92, L * 0.16, B * 0.92);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-hL * 0.96, -hB * 0.28, L * 0.09, B * 0.28);
    } else if (classId === 'lng') {
      // 4 unmistakable bright white 3D-shaded spherical Moss LNG tanks + catwalk + aft bridge!
      const tankR = B * 0.36;
      for (const tx of [0.46, 0.16, -0.14, -0.44]) {
        const cx = hL * tx;
        const rg = ctx.createRadialGradient(cx + tankR * 0.25, -tankR * 0.25, tankR * 0.1, cx, 0, tankR);
        rg.addColorStop(0, '#ffffff');
        rg.addColorStop(0.7, '#cbd5e1');
        rg.addColorStop(1, '#64748b');
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.arc(cx, 0, tankR, 0, PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#334155';
      ctx.fillRect(-hL * 0.62, -B * 0.05, L * 0.64, B * 0.10);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-hL * 0.88, -hB * 0.94, L * 0.16, B * 0.94);
    } else if (classId === 'fast_ferry') {
      // Sleek high-speed hydrojet ferry with racing red stripe & dark panoramic bridge!
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-hL * 0.82, -hB * 0.72, L * 0.74, B * 0.72);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-hL * 0.74, -hB * 0.16, L * 0.62, B * 0.16);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(hL * 0.22, -hB * 0.62, L * 0.12, B * 0.62);
    } else if (classId === 'icebreaker') {
      // Polar red/orange icebreaker with white bridge, dark nuclear stacks & aft yellow H helipad!
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-hL * 0.26, -hB * 0.76, L * 0.42, B * 0.76);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(-hL * 0.18, -hB * 0.42, L * 0.12, B * 0.20);
      ctx.fillRect(-hL * 0.18,  hB * 0.22, L * 0.12, B * 0.20);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(-hL * 0.66, 0, B * 0.34, 0, PI * 2); ctx.fill();
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = Math.max(1, L * 0.03);
      ctx.beginPath(); ctx.arc(-hL * 0.66, 0, B * 0.26, 0, PI * 2); ctx.stroke();
    } else if (classId === 'cable_layer') {
      // Orange offshore cable layer with forward helipad, giant yellow cable carousel & aft A-Frame!
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(hL * 0.18, -hB * 0.72, L * 0.26, B * 0.72);
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(-hL * 0.16, 0, B * 0.34, 0, PI * 2); ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(-hL * 0.16, 0, B * 0.22, 0, PI * 2); ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.fillRect(-hL * 0.88, -hB * 0.66, L * 0.10, B * 0.66);
    } else if (classId === 'cruise') {
      // Massive white multi-deck cruise ship with twin glowing cyan pools & twin funnels!
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-hL * 0.88, -hB * 0.86, L * 0.82, B * 0.86);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(hL * 0.02, -hB * 0.38, L * 0.16, B * 0.38);
      ctx.fillRect(-hL * 0.42, -hB * 0.34, L * 0.14, B * 0.34);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-hL * 0.16, -hB * 0.26, L * 0.12, B * 0.26);
      ctx.fillRect(-hL * 0.62, -hB * 0.26, L * 0.12, B * 0.26);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(hL * 0.48, -hB * 0.82, L * 0.08, B * 0.82);
    } else if (classId === 'superyacht') {
      // Sleek pearl-white & gold mega-yacht with forward helipad & turquoise infinity pool!
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-hL * 0.68, -hB * 0.68, L * 0.56, B * 0.68);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(-hL * 0.62, -hB * 0.72, L * 0.46, B * 0.06);
      ctx.fillRect(-hL * 0.62,  hB * 0.66, L * 0.46, B * 0.06);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(-hL * 0.88, -hB * 0.42, L * 0.16, B * 0.42);
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = Math.max(1, L * 0.03);
      ctx.beginPath(); ctx.arc(hL * 0.56, 0, B * 0.24, 0, PI * 2); ctx.stroke();
    } else if (classId === 'flagship_lng') {
      // Colossal 400m ULCS LNG Container Flagship with twin islands & cyan GNL bunker!
      const cols = ['#0b2559', '#dc2626', '#0ea5e9', '#eab308', '#e2e8f0'];
      const bays = 8;
      const startX = hL * 0.70, bayLen = (L * 0.76) / bays;
      for (let i = 0; i < bays; i++) {
        if (i === 2 || i === 6) continue;
        const bx = startX - (i + 1) * bayLen;
        for (let r = -1; r <= 1; r++) {
          ctx.fillStyle = cols[(i * 2 + r + 5) % cols.length];
          ctx.fillRect(bx + 0.5, r * (B * 0.28) - B * 0.12, bayLen - 1.0, B * 0.24);
        }
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(startX - 3 * bayLen, -hB * 0.98, bayLen * 0.85, B * 0.98);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(startX - 7 * bayLen, -hB * 0.56, bayLen * 0.85, B * 0.56);
    }

    ctx.restore();
  }

  // Sample exact position & heading along a multi-waypoint real ocean route!
  function sampleSeaRoute(pts, progress) {
    if (!pts || pts.length === 0) return { lat: 0, lon: 0, mx: 0.5, my: 0.5, angle: 0 };
    if (pts.length === 1) return { lat: pts[0].lat, lon: pts[0].lon, mx: lonToMercX(pts[0].lon), my: latToMercY(pts[0].lat), angle: 0 };

    // Convert to Web Mercator for smooth visual constant speed along screen path
    const mPts = pts.map((p) => ({ x: lonToMercX(p.lon), y: latToMercY(p.lat), lat: p.lat, lon: p.lon }));
    const segLens = [];
    let total = 0;
    for (let i = 1; i < mPts.length; i++) {
      const d = Math.hypot(mPts[i].x - mPts[i - 1].x, mPts[i].y - mPts[i - 1].y);
      segLens.push(d);
      total += d;
    }
    const target = Math.max(0, Math.min(1, progress)) * (total || 1);
    let acc = 0;
    for (let i = 0; i < segLens.length; i++) {
      const len = segLens[i] || 1e-6;
      if (acc + len >= target || i === segLens.length - 1) {
        const localT = Math.max(0, Math.min(1, (target - acc) / len));
        const a = mPts[i], b = mPts[i + 1];
        return {
          mx: a.x + (b.x - a.x) * localT,
          my: a.y + (b.y - a.y) * localT,
          lat: a.lat + (b.lat - a.lat) * localT,
          lon: a.lon + (b.lon - a.lon) * localT,
          angle: Math.atan2(b.y - a.y, b.x - a.x),
        };
      }
      acc += len;
    }
    const last = mPts[mPts.length - 1];
    return { mx: last.x, my: last.y, lat: last.lat, lon: last.lon, angle: 0 };
  }

  class WorldMapView {
    constructor(canvas, onSelectPort, onSelectShip) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.onSelectPort = onSelectPort;
      this.onSelectShip = onSelectShip;

      // Web Mercator Slippy-Tile Camera: centered on Europe / Mediterranean / North Africa at start!
      this.zoom = 3.6;           // Continuous Web Mercator zoom level (2.0..8.5)
      this.cx = lonToMercX(8.0); // ~Mediterranean / Central Europe longitude
      this.cy = latToMercY(36.0);
      this.layer = 'satellite';  // 'satellite' (Esri Real Earth) | 'nautical' (CARTO Dark)
      this.selectedPortId = 'marseille';
      this.time = 0;

      // LRU Tile Cache (Esri World Imagery + CARTO Dark Matter)
      this.tileCache = new Map();
      this.maxTiles = 260;

      this._bindInteractions();
      this._resize();
      window.addEventListener('resize', () => this._resize());
    }

    _resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(100, Math.floor(this.canvas.clientWidth * dpr));
      const h = Math.max(100, Math.floor(this.canvas.clientHeight * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w; this.canvas.height = h;
      }
      this.dpr = dpr;
    }

    _worldPx() {
      return 256 * Math.pow(2, this.zoom) * this.dpr;
    }

    _anchor(w, h) {
      if (w > h * 1.15) {
        const collapsed = document.getElementById('hq-drawer')?.classList.contains('collapsed');
        return [w * (collapsed ? 0.50 : 0.35), h * 0.54];
      }
      return [w * 0.5, h * 0.44];
    }

    mercToScreen(mx, my) {
      const w = this.canvas.width, h = this.canvas.height;
      const wp = this._worldPx();
      let dx = mx - this.cx;
      // Wrap shortest horizontal distance around globe
      if (dx > 0.5) dx -= 1;
      if (dx < -0.5) dx += 1;
      const [ax, ay] = this._anchor(w, h);
      return [
        ax + dx * wp,
        ay + (my - this.cy) * wp,
      ];
    }

    latLonToScreen(lat, lon) {
      return this.mercToScreen(lonToMercX(lon), latToMercY(lat));
    }

    focusOnLatLon(lat, lon, targetZoom) {
      this.cx = ((lonToMercX(lon) % 1) + 1) % 1;
      this.cy = Math.max(0.10, Math.min(0.88, latToMercY(lat)));
      if (targetZoom) this.zoom = Math.max(1.8, Math.min(8.5, targetZoom));
    }

    zoomBy(delta) {
      // Accepts multiplicative factor (e.g. 1.25 / 0.8) or additive step
      const step = delta > 1 ? 0.55 : (delta < 1 && delta > 0 ? -0.55 : delta);
      this.zoom = Math.max(1.8, Math.min(8.5, this.zoom + step));
    }

    setLayer(layerName) {
      this.layer = layerName === 'nautical' ? 'nautical' : 'satellite';
    }

    _getTile(layer, z, x, y) {
      const n = 1 << z;
      const wx = ((x % n) + n) % n;
      if (y < 0 || y >= n) return null;
      const key = `${layer}/${z}/${wx}/${y}`;
      let entry = this.tileCache.get(key);
      if (entry) return entry;

      if (this.tileCache.size >= this.maxTiles) {
        const oldestKey = this.tileCache.keys().next().value;
        this.tileCache.delete(oldestKey);
      }

      const img = new Image();
      img.crossOrigin = 'anonymous';
      entry = { img, loaded: false, err: false };
      this.tileCache.set(key, entry);

      img.onload = () => { entry.loaded = true; };
      img.onerror = () => { entry.err = true; };

      if (layer === 'satellite') {
        img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${wx}`;
      } else {
        // Real Ocean Bathymetry & Marine Chart (Esri World Ocean Base — 100% free, zero API key watermark!)
        img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/${z}/${y}/${wx}`;
      }
      return entry;
    }

    _drawEarthTiles(ctx, W, H) {
      const z = Math.max(2, Math.min(8, Math.round(this.zoom)));
      const n = 1 << z;
      const wp = this._worldPx();
      const tilePx = wp / n;

      // Deep ocean base color while tiles stream in
      ctx.fillStyle = this.layer === 'satellite' ? '#081b2c' : '#0b2238';
      ctx.fillRect(0, 0, W, H);

      const [ax, ay] = this._anchor(W, H);
      const centerTileX = this.cx * n;
      const centerTileY = this.cy * n;
      const halfCols = Math.ceil(Math.max(ax, W - ax) / tilePx) + 1;
      const halfRows = Math.ceil(Math.max(ay, H - ay) / tilePx) + 1;

      const minTX = Math.floor(centerTileX - halfCols);
      const maxTX = Math.ceil(centerTileX + halfCols);
      const minTY = Math.max(0, Math.floor(centerTileY - halfRows));
      const maxTY = Math.min(n - 1, Math.ceil(centerTileY + halfRows));

      for (let ty = minTY; ty <= maxTY; ty++) {
        const sy = ay + (ty / n - this.cy) * wp;
        for (let tx = minTX; tx <= maxTX; tx++) {
          const sx = ax + (tx / n - this.cx) * wp;
          const tile = this._getTile(this.layer, z, tx, ty);
          if (tile && tile.loaded) {
            ctx.drawImage(tile.img, sx, sy, tilePx + 0.8, tilePx + 0.8);
          } else if (z > 2) {
            // Instant parent-tile fallback while sharp child tile loads (zero flicker!)
            const pz = z - 1;
            const ptx = Math.floor(tx / 2), pty = Math.floor(ty / 2);
            const pt = this._getTile(this.layer, pz, ptx, pty);
            if (pt && pt.loaded) {
              const subX = (((tx % 2) + 2) % 2) * 128;
              const subY = (ty % 2) * 128;
              ctx.drawImage(pt.img, subX, subY, 128, 128, sx, sy, tilePx + 0.8, tilePx + 0.8);
            }
          }
        }
      }

      // Subtle maritime contrast veil so ships, sea lanes & port labels stay razor-sharp!
      ctx.fillStyle = this.layer === 'satellite' ? 'rgba(4, 15, 26, 0.24)' : 'rgba(5, 20, 36, 0.34)';
      ctx.fillRect(0, 0, W, H);
    }

    _bindInteractions() {
      const pointers = new Map();
      let dragging = false, moved = false, startX = 0, startY = 0, origCx = 0, origCy = 0;
      let pinchStartDist = 0, pinchStartZoom = 3.5;

      this.canvas.addEventListener('pointerdown', (e) => {
        this.canvas.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.size === 1) {
          dragging = true; moved = false;
          startX = e.clientX; startY = e.clientY;
          origCx = this.cx; origCy = this.cy;
        } else if (pointers.size === 2) {
          const pts = [...pointers.values()];
          pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
          pinchStartZoom = this.zoom;
        }
      });

      this.canvas.addEventListener('pointermove', (e) => {
        if (!pointers.has(e.pointerId)) return;
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.size === 2) {
          const pts = [...pointers.values()];
          const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
          this.zoom = Math.max(1.8, Math.min(8.5, pinchStartZoom + Math.log2(d / pinchStartDist)));
          moved = true;
          return;
        }
        if (dragging) {
          const dx = (e.clientX - startX) * this.dpr;
          const dy = (e.clientY - startY) * this.dpr;
          if (Math.hypot(dx, dy) > 8) moved = true;
          const wp = this._worldPx();
          this.cx = (((origCx - dx / wp) % 1) + 1) % 1;
          this.cy = Math.max(0.08, Math.min(0.90, origCy - dy / wp));
        }
      });

      const endPtr = (e) => {
        if (!moved && pointers.size === 1 && this.lastCompany) {
          const rect = this.canvas.getBoundingClientRect();
          const sx = (e.clientX - rect.left) * this.dpr;
          const sy = (e.clientY - rect.top) * this.dpr;
          this._handleTap(sx, sy);
        }
        pointers.delete(e.pointerId);
        if (pointers.size === 0) dragging = false;
      };
      this.canvas.addEventListener('pointerup', endPtr);
      this.canvas.addEventListener('pointercancel', endPtr);
      this.canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        this.zoomBy(e.deltaY > 0 ? -0.35 : 0.35);
      }, { passive: false });
    }

    _handleTap(sx, sy) {
      const D = window.CAP_DATA;
      // 1) Check player ships first (especially arrived or sailing ships!)
      for (const ship of this.lastCompany.fleet) {
        let screenPos;
        if (ship.status === 'sailing' && ship.contract) {
          const pts = D.getSeaRoute(ship.contract.from, ship.contract.to);
          const pos = sampleSeaRoute(pts, ship.progress);
          screenPos = this.mercToScreen(pos.mx, pos.my);
        } else {
          const p = D.getPort(ship.portId);
          screenPos = this.latLonToScreen(p.lat, p.lon);
        }
        if (Math.hypot(sx - screenPos[0], sy - screenPos[1]) < 28 * this.dpr) {
          if (this.onSelectShip) this.onSelectShip(ship.uid);
          return;
        }
      }
      // 2) Check Ports
      let bestPort = null, bestD = 30 * this.dpr;
      for (const p of D.PORTS) {
        const [px, py] = this.latLonToScreen(p.lat, p.lon);
        const d = Math.hypot(sx - px, sy - py);
        if (d < bestD) { bestD = d; bestPort = p; }
      }
      if (bestPort) {
        this.selectedPortId = bestPort.id;
        if (this.onSelectPort) this.onSelectPort(bestPort.id);
      }
    }

    render(company, dt) {
      this._resize();
      this.lastCompany = company;
      this.time += dt;
      const ctx = this.ctx, W = this.canvas.width, H = this.canvas.height, dpr = this.dpr;
      const D = window.CAP_DATA;

      // 1) REAL EARTH SATELLITE / NAUTICAL TILES!
      this._drawEarthTiles(ctx, W, H);

      // 2) Subtle Nautical Lat/Lon Graticule
      ctx.strokeStyle = 'rgba(148, 220, 240, 0.08)';
      ctx.lineWidth = 1 * dpr;
      for (let lon = -150; lon <= 180; lon += 30) {
        const [x] = this.latLonToScreen(0, lon);
        if (x >= 0 && x <= W) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      }
      for (let lat = -60; lat <= 60; lat += 30) {
        const [, y] = this.latLonToScreen(lat, 0);
        if (y >= 0 && y <= H) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      }

      // 3) Real Sea-Lane Network Preview (subtle glowing maritime corridors)
      const trunkPairs = [
        ['rotterdam','brest'],['brest','gibraltar'],['gibraltar','marseille'],['marseille','alger'],
        ['marseille','suez'],['suez','dubai'],['dubai','mumbai'],['mumbai','singapore'],
        ['singapore','tokyo'],['singapore','sydney'],['gibraltar','dakar'],['dakar','capetown'],
        ['capetown','singapore'],['rotterdam','newyork'],['newyork','panama'],['panama','losangeles'],['dakar','santos'],
      ];
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.20)';
      ctx.lineWidth = 1.2 * dpr;
      ctx.setLineDash([4 * dpr, 5 * dpr]);
      for (const [a, b] of trunkPairs) {
        const pts = D.getSeaRoute(a, b);
        ctx.beginPath();
        let prevX = null;
        for (let i = 0; i < pts.length; i++) {
          const [sx, sy] = this.latLonToScreen(pts[i].lat, pts[i].lon);
          if (i === 0 || (prevX !== null && Math.abs(sx - prevX) > W * 0.65)) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
          prevX = sx;
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Base pixel length for vessels (scales gently with zoom so big ships feel massive!)
      const zoomShipFactor = (0.78 + Math.max(0, this.zoom - 2.2) * 0.14) * dpr;

      // 4) Competing AI Rival Companies' REAL TOP-DOWN SCALED SHIPS sailing on open oceans!
      for (const rival of (company.rivals || [])) {
        for (const rs of rival.ships) {
          const pts = D.getSeaRoute(rs.from, rs.to);
          const pos = sampleSeaRoute(pts, rs.progress);
          const [sx, sy] = this.mercToScreen(pos.mx, pos.my);
          if (sx < -60 * dpr || sx > W + 60 * dpr || sy < -60 * dpr || sy > H + 60 * dpr) continue;
          const sc = D.getShipClass(rs.classId || 'bulker');
          const pxLen = 28 * sc.mapScale * zoomShipFactor;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(pos.angle);
          drawTopDownShip(ctx, sc.id, rival.color, pxLen, false, true, this.time);
          ctx.restore();
        }
      }

      // 5) Active Player Ship Routes & REAL TOP-DOWN SCALED SHIPS!
      for (const ship of company.fleet) {
        const sc = D.getShipClass(ship.classId);
        const livery = D.getLivery(ship.liveryId);
        const pxLen = 36 * sc.mapScale * zoomShipFactor;

        if (ship.status === 'sailing' && ship.contract) {
          const pts = D.getSeaRoute(ship.contract.from, ship.contract.to);
          // Golden route line over real ocean waypoints
          ctx.strokeStyle = 'rgba(255, 214, 102, 0.85)';
          ctx.lineWidth = 2.4 * dpr;
          ctx.beginPath();
          let prevX = null;
          for (let i = 0; i < pts.length; i++) {
            const [rx, ry] = this.latLonToScreen(pts[i].lat, pts[i].lon);
            if (i === 0 || (prevX !== null && Math.abs(rx - prevX) > W * 0.65)) ctx.moveTo(rx, ry);
            else ctx.lineTo(rx, ry);
            prevX = rx;
          }
          ctx.stroke();

          const pos = sampleSeaRoute(pts, ship.progress);
          const [sx, sy] = this.mercToScreen(pos.mx, pos.my);

          // Soft radar ring under player vessel
          const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, pxLen * 0.72);
          g.addColorStop(0, 'rgba(255, 218, 115, 0.36)'); g.addColorStop(1, 'rgba(255, 218, 115, 0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, pxLen * 0.72, 0, PI * 2); ctx.fill();

          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(pos.angle);
          drawTopDownShip(ctx, sc.id, livery.hex, pxLen, true, true, this.time);
          ctx.restore();

          // Ship Custom Name Tag + Progress %
          ctx.font = `800 ${10 * dpr}px -apple-system, sans-serif`;
          ctx.textAlign = 'center';
          const tag = `${ship.name} · ${Math.round(ship.progress * 100)}%`;
          const tw = ctx.measureText(tag).width + 10 * dpr;
          ctx.fillStyle = 'rgba(5, 14, 24, 0.84)';
          ctx.fillRect(sx - tw * 0.5, sy - pxLen * 0.45 - 16 * dpr, tw, 14 * dpr);
          ctx.fillStyle = '#ffe58f';
          ctx.fillText(tag, sx, sy - pxLen * 0.45 - 5.5 * dpr);
        }
      }

      // 6) 28 Real World Ports (Beacons + Docked Player Ships + Non-Overlapping Labels!)
      const boomRegion = company.marketEvent ? company.marketEvent.region : null;
      const orderedPorts = [...D.PORTS].sort((a, b) => {
        const prio = (p) => {
          const ships = company.fleet.filter((s) => s.portId === p.id && s.status !== 'sailing');
          if (ships.some((s) => s.status === 'arrived')) return 0;
          if (p.id === this.selectedPortId) return 1;
          if (ships.length > 0) return 2;
          return 3;
        };
        return prio(a) - prio(b);
      });

      const placedLabels = [];
      for (const p of orderedPorts) {
        const [px, py] = this.latLonToScreen(p.lat, p.lon);
        if (px < -50 * dpr || px > W + 50 * dpr || py < -30 * dpr || py > H + 30 * dpr) continue;
        const isSel = p.id === this.selectedPortId;
        const shipsHere = company.fleet.filter((s) => s.portId === p.id && s.status !== 'sailing');
        const hasArrived = shipsHere.some((s) => s.status === 'arrived');
        const isBoom = boomRegion && p.region === boomRegion;

        if (hasArrived) {
          const pulse = 11 + Math.sin(this.time * 6) * 4;
          ctx.strokeStyle = '#34d399'; ctx.lineWidth = 2.6 * dpr;
          ctx.beginPath(); ctx.arc(px, py, pulse * dpr, 0, PI * 2); ctx.stroke();
        } else if (isSel) {
          ctx.strokeStyle = '#ffd366'; ctx.lineWidth = 2.1 * dpr;
          ctx.beginPath(); ctx.arc(px, py, 9.5 * dpr, 0, PI * 2); ctx.stroke();
        } else if (isBoom) {
          ctx.strokeStyle = 'rgba(251, 146, 60, 0.65)'; ctx.lineWidth = 1.4 * dpr;
          ctx.beginPath(); ctx.arc(px, py, 7.5 * dpr, 0, PI * 2); ctx.stroke();
        }

        // Port anchor dot with dark rim for crisp visibility over satellite Earth!
        ctx.fillStyle = '#040d16';
        ctx.beginPath(); ctx.arc(px, py, (isSel ? 6.2 : 4.8) * dpr, 0, PI * 2); ctx.fill();
        ctx.fillStyle = hasArrived ? '#34d399' : (shipsHere.length > 0 ? '#ffd366' : (isBoom ? '#fb923c' : '#38bdf8'));
        ctx.beginPath(); ctx.arc(px, py, (isSel ? 4.6 : 3.3) * dpr, 0, PI * 2); ctx.fill();

        // Draw docked player ship silhouette right beside the port!
        if (shipsHere.length > 0) {
          const sh = shipsHere[0];
          const sc = D.getShipClass(sh.classId);
          const liv = D.getLivery(sh.liveryId);
          const pxLen = 30 * sc.mapScale * zoomShipFactor;
          ctx.save();
          ctx.translate(px, py - 11 * dpr);
          ctx.rotate(-0.35);
          drawTopDownShip(ctx, sc.id, liv.hex, pxLen, true, false, this.time);
          ctx.restore();
        }

        // Crisp readable port label pill (non-overlapping)
        const label = p.name.split('·')[0].trim();
        ctx.font = `${isSel ? 800 : 700} ${10 * dpr}px -apple-system, sans-serif`;
        const tw = ctx.measureText(label).width + 10 * dpr;
        const th = 14.5 * dpr;
        const lx = px - tw * 0.5, ly = py + 7 * dpr;
        const mustShow = isSel || hasArrived || shipsHere.length > 0;
        const overlaps = placedLabels.some((r) => !(lx + tw < r.x || lx > r.x + r.w || ly + th < r.y || ly > r.y + r.h));

        if (mustShow || !overlaps) {
          placedLabels.push({ x: lx - 2 * dpr, y: ly - 2 * dpr, w: tw + 4 * dpr, h: th + 4 * dpr });
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(4, 12, 22, 0.86)';
          ctx.fillRect(lx, ly, tw, th);
          ctx.strokeStyle = isSel ? 'rgba(255, 211, 102, 0.55)' : 'rgba(255, 255, 255, 0.14)';
          ctx.lineWidth = 0.9 * dpr;
          ctx.strokeRect(lx, ly, tw, th);
          ctx.fillStyle = hasArrived ? '#6ee7b7' : (isSel ? '#ffe299' : (isBoom ? '#fed7aa' : '#f1f5f9'));
          ctx.fillText(label, px, py + 17.5 * dpr);
        }
      }
    }
  }

  WorldMapView.drawTopDownShip = drawTopDownShip;
  return WorldMapView;
})();
