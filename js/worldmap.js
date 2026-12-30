// ============================================================================
// CAP NOIR — Interactive AIS World Shipping Map (Pan/Zoom, Live Fleet & Rivals)
// ============================================================================
window.CAP_WORLDMAP = (() => {
  'use strict';

  // Stylized crisp vector world continent polygons (normalized 0..1 x,y)
  const CONTINENTS = [
    // North America
    [[0.07,0.16],[0.16,0.14],[0.27,0.16],[0.32,0.22],[0.30,0.31],[0.26,0.38],[0.22,0.44],[0.20,0.49],[0.17,0.46],[0.13,0.37],[0.09,0.28]],
    // Greenland
    [[0.34,0.10],[0.42,0.09],[0.44,0.17],[0.38,0.21],[0.33,0.16]],
    // South America
    [[0.23,0.50],[0.30,0.50],[0.37,0.58],[0.38,0.68],[0.33,0.80],[0.29,0.88],[0.26,0.84],[0.26,0.70],[0.23,0.59]],
    // Europe
    [[0.46,0.36],[0.46,0.28],[0.49,0.20],[0.55,0.16],[0.62,0.18],[0.60,0.28],[0.56,0.35],[0.51,0.36]],
    // UK / Ireland
    [[0.455,0.26],[0.482,0.25],[0.486,0.29],[0.462,0.30]],
    // Africa
    [[0.46,0.38],[0.54,0.38],[0.60,0.42],[0.64,0.52],[0.60,0.66],[0.55,0.77],[0.51,0.75],[0.49,0.61],[0.44,0.52],[0.44,0.43]],
    // Middle East & Asia
    [[0.59,0.36],[0.64,0.20],[0.76,0.16],[0.91,0.19],[0.94,0.28],[0.88,0.38],[0.82,0.48],[0.78,0.55],[0.73,0.48],[0.68,0.47],[0.65,0.44],[0.61,0.42]],
    // Japan
    [[0.88,0.34],[0.905,0.33],[0.90,0.39],[0.875,0.39]],
    // Indonesia / Maritime SE Asia
    [[0.77,0.57],[0.84,0.58],[0.86,0.61],[0.78,0.61]],
    // Australia
    [[0.80,0.66],[0.91,0.65],[0.94,0.74],[0.90,0.82],[0.81,0.80],[0.78,0.73]],
  ];

  // Smooth curved sea-lane midpoint between two ports (bends gently around land)
  function routeControlPoint(pA, pB) {
    const mx = (pA.x + pB.x) * 0.5;
    const my = (pA.y + pB.y) * 0.5;
    const dx = pB.x - pA.x, dy = pB.y - pA.y;
    const dist = Math.hypot(dx, dy) || 0.01;
    // Slight southward ocean curve so Atlantic/Indian routes stay over water!
    const curve = Math.min(0.10, dist * 0.22);
    return { x: mx, y: my + curve };
  }

  function sampleRoute(pA, pB, t) {
    const c = routeControlPoint(pA, pB);
    const mt = 1 - t;
    const x = mt * mt * pA.x + 2 * mt * t * c.x + t * t * pB.x;
    const y = mt * mt * pA.y + 2 * mt * t * c.y + t * t * pB.y;
    // Tangent for ship heading icon
    const tx = 2 * mt * (c.x - pA.x) + 2 * t * (pB.x - c.x);
    const ty = 2 * mt * (c.y - pA.y) + 2 * t * (pB.y - c.y);
    return { x, y, angle: Math.atan2(ty, tx) };
  }

  class WorldMapView {
    constructor(canvas, onSelectPort, onSelectShip) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.onSelectPort = onSelectPort;
      this.onSelectShip = onSelectShip;

      // Camera view centered nicely on Europe/Med/Africa/Atlantic at start (zoomable across all 28 world cities!)
      this.zoom = 1.65;
      this.cx = 0.51;
      this.cy = 0.40;
      this.selectedPortId = 'marseille';
      this.time = 0;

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

    worldToScreen(nx, ny) {
      const w = this.canvas.width, h = this.canvas.height;
      const scale = Math.max(w, h * 1.45) * this.zoom;
      return [
        w * 0.5 + (nx - this.cx) * scale,
        h * 0.44 + (ny - this.cy) * scale * 0.72,
      ];
    }

    screenToWorld(sx, sy) {
      const w = this.canvas.width, h = this.canvas.height;
      const scale = Math.max(w, h * 1.45) * this.zoom;
      return [
        this.cx + (sx - w * 0.5) / scale,
        this.cy + (sy - h * 0.44) / (scale * 0.72),
      ];
    }

    focusOn(nx, ny, targetZoom) {
      this.cx = Math.max(0.12, Math.min(0.88, nx));
      this.cy = Math.max(0.16, Math.min(0.76, ny));
      if (targetZoom) this.zoom = Math.max(1.05, Math.min(4.2, targetZoom));
    }

    zoomBy(factor) {
      this.zoom = Math.max(1.0, Math.min(4.2, this.zoom * factor));
    }

    _bindInteractions() {
      const pointers = new Map();
      let dragging = false, moved = false, startX = 0, startY = 0, origCx = 0, origCy = 0;
      let pinchStartDist = 0, pinchStartZoom = 1;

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
          this.zoom = Math.max(1.0, Math.min(4.2, pinchStartZoom * (d / pinchStartDist)));
          moved = true;
          return;
        }
        if (dragging) {
          const dx = (e.clientX - startX) * this.dpr;
          const dy = (e.clientY - startY) * this.dpr;
          if (Math.hypot(dx, dy) > 8) moved = true;
          const scale = Math.max(this.canvas.width, this.canvas.height * 1.45) * this.zoom;
          this.cx = Math.max(0.08, Math.min(0.92, origCx - dx / scale));
          this.cy = Math.max(0.12, Math.min(0.82, origCy - dy / (scale * 0.72)));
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
        this.zoomBy(e.deltaY > 0 ? 0.88 : 1.14);
      }, { passive: false });
    }

    _handleTap(sx, sy) {
      const D = window.CAP_DATA;
      // 1) Check player ships first (especially arrived ships!)
      for (const ship of this.lastCompany.fleet) {
        let pos;
        if (ship.status === 'sailing' && ship.contract) {
          pos = sampleRoute(D.getPort(ship.contract.from), D.getPort(ship.contract.to), ship.progress);
        } else {
          const p = D.getPort(ship.portId);
          pos = { x: p.x, y: p.y };
        }
        const [px, py] = this.worldToScreen(pos.x, pos.y);
        if (Math.hypot(sx - px, sy - py) < 26 * this.dpr) {
          if (this.onSelectShip) this.onSelectShip(ship.uid);
          return;
        }
      }
      // 2) Check Ports
      let bestPort = null, bestD = 30 * this.dpr;
      for (const p of D.PORTS) {
        const [px, py] = this.worldToScreen(p.x, p.y);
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

      // 1) Deep abyssal nautical chart background
      const bg = ctx.createRadialGradient(W * 0.5, H * 0.4, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.85);
      bg.addColorStop(0, '#0a2230');
      bg.addColorStop(0.55, '#071722');
      bg.addColorStop(1, '#040d14');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // 2) Nautical Lat/Lon Grid
      ctx.strokeStyle = 'rgba(84, 175, 195, 0.08)';
      ctx.lineWidth = 1 * dpr;
      for (let gx = 0; gx <= 10; gx++) {
        const [x] = this.worldToScreen(gx / 10, 0.5);
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      for (let gy = 0; gy <= 8; gy++) {
        const [, y] = this.worldToScreen(0.5, gy / 8);
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }

      // 3) Stylized Continents with glowing coastline rim
      ctx.fillStyle = '#102836';
      ctx.strokeStyle = 'rgba(92, 188, 205, 0.28)';
      ctx.lineWidth = 1.4 * dpr;
      for (const poly of CONTINENTS) {
        ctx.beginPath();
        poly.forEach(([px, py], i) => {
          const [sx, sy] = this.worldToScreen(px, py);
          if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // 4) Global Shipping Lanes connecting all 28 world ports
      const lanes = [
        ['brest','lehavre'],['lehavre','rotterdam'],['rotterdam','hamburg'],['brest','gibraltar'],
        ['rotterdam','newyork'],['lehavre','newyork'],['gibraltar','tangier'],['tangier','marseille'],
        ['marseille','barcelona'],['marseille','genoa'],['marseille','alger'],['alger','piraeus'],
        ['genoa','piraeus'],['piraeus','suez'],['suez','jeddah'],['jeddah','dubai'],['dubai','mumbai'],
        ['mumbai','singapore'],['singapore','hongkong'],['hongkong','shanghai'],['shanghai','tokyo'],
        ['singapore','sydney'],['tokyo','sydney'],['tangier','dakar'],['dakar','abidjan'],['abidjan','capetown'],
        ['capetown','singapore'],['capetown','santos'],['dakar','santos'],['newyork','miami'],
        ['miami','panama'],['panama','losangeles'],['panama','santos'],['losangeles','tokyo'],
      ];
      ctx.strokeStyle = 'rgba(130, 210, 220, 0.13)';
      ctx.lineWidth = 1.15 * dpr;
      ctx.setLineDash([4 * dpr, 5 * dpr]);
      for (const [a, b] of lanes) {
        const pA = D.getPort(a), pB = D.getPort(b), c = routeControlPoint(pA, pB);
        const [x1, y1] = this.worldToScreen(pA.x, pA.y);
        const [cx, cy] = this.worldToScreen(c.x, c.y);
        const [x2, y2] = this.worldToScreen(pB.x, pB.y);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(cx, cy, x2, y2); ctx.stroke();
      }
      ctx.setLineDash([]);

      // 5) Competing AI Rival Companies' Ships LIVE on the oceans!
      for (const rival of (company.rivals || [])) {
        for (const rs of rival.ships) {
          const pA = D.getPort(rs.from), pB = D.getPort(rs.to);
          const pos = sampleRoute(pA, pB, rs.progress);
          const [sx, sy] = this.worldToScreen(pos.x, pos.y);
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(pos.angle);
          ctx.fillStyle = rival.color;
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.moveTo(5.2 * dpr, 0);
          ctx.lineTo(-4.2 * dpr, -3.0 * dpr);
          ctx.lineTo(-2.4 * dpr, 0);
          ctx.lineTo(-4.2 * dpr, 3.0 * dpr);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      // 6) Active Player Ship Routes & Live Ships!
      for (const ship of company.fleet) {
        if (ship.status === 'sailing' && ship.contract) {
          const pA = D.getPort(ship.contract.from), pB = D.getPort(ship.contract.to), c = routeControlPoint(pA, pB);
          const [x1, y1] = this.worldToScreen(pA.x, pA.y);
          const [cx, cy] = this.worldToScreen(c.x, c.y);
          const [x2, y2] = this.worldToScreen(pB.x, pB.y);
          ctx.strokeStyle = 'rgba(255, 211, 102, 0.72)';
          ctx.lineWidth = 2.4 * dpr;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(cx, cy, x2, y2); ctx.stroke();

          const pos = sampleRoute(pA, pB, ship.progress);
          const [sx, sy] = this.worldToScreen(pos.x, pos.y);
          const g = ctx.createRadialGradient(sx, sy, 1, sx, sy, 15 * dpr);
          g.addColorStop(0, 'rgba(255, 214, 110, 0.65)'); g.addColorStop(1, 'rgba(255, 214, 110, 0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, 15 * dpr, 0, Math.PI * 2); ctx.fill();

          ctx.save(); ctx.translate(sx, sy); ctx.rotate(pos.angle);
          ctx.fillStyle = '#ffe182'; ctx.strokeStyle = '#071018'; ctx.lineWidth = 1.6 * dpr;
          ctx.beginPath();
          ctx.moveTo(9 * dpr, 0); ctx.lineTo(-7 * dpr, -5.5 * dpr); ctx.lineTo(-4 * dpr, 0); ctx.lineTo(-7 * dpr, 5.5 * dpr);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.restore();

          ctx.font = `700 ${10 * dpr}px -apple-system, sans-serif`;
          ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'center';
          ctx.fillText(`${ship.name} · ${Math.round(ship.progress * 100)}%`, sx, sy - 11 * dpr);
        }
      }

      // 7) 28 World Ports (Beacons + Boom Highlights + Smart Non-Overlapping Labels!)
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
        const [px, py] = this.worldToScreen(p.x, p.y);
        if (px < -40 * dpr || px > W + 40 * dpr || py < -30 * dpr || py > H + 30 * dpr) continue;
        const isSel = p.id === this.selectedPortId;
        const shipsHere = company.fleet.filter((s) => s.portId === p.id && s.status !== 'sailing');
        const hasArrived = shipsHere.some((s) => s.status === 'arrived');
        const isBoom = boomRegion && p.region === boomRegion;

        if (hasArrived) {
          const pulse = 10 + Math.sin(this.time * 6) * 4;
          ctx.strokeStyle = '#34d399'; ctx.lineWidth = 2.4 * dpr;
          ctx.beginPath(); ctx.arc(px, py, pulse * dpr, 0, Math.PI * 2); ctx.stroke();
        } else if (isSel) {
          ctx.strokeStyle = 'rgba(255, 211, 102, 0.82)'; ctx.lineWidth = 1.9 * dpr;
          ctx.beginPath(); ctx.arc(px, py, 9.5 * dpr, 0, Math.PI * 2); ctx.stroke();
        } else if (isBoom) {
          ctx.strokeStyle = 'rgba(251, 146, 60, 0.45)'; ctx.lineWidth = 1.2 * dpr;
          ctx.beginPath(); ctx.arc(px, py, 7.5 * dpr, 0, Math.PI * 2); ctx.stroke();
        }

        ctx.fillStyle = hasArrived ? '#34d399' : (shipsHere.length > 0 ? '#ffd366' : (isBoom ? '#fb923c' : '#58c7d8'));
        ctx.beginPath(); ctx.arc(px, py, (isSel ? 5.0 : 3.6) * dpr, 0, Math.PI * 2); ctx.fill();

        // Smart label decluttering so crowded Europe/Med stays crisp at any zoom!
        const label = p.name.split('·')[0].trim();
        ctx.font = `${isSel ? 800 : 600} ${10 * dpr}px -apple-system, sans-serif`;
        const tw = ctx.measureText(label).width + 9 * dpr;
        const th = 14 * dpr;
        const lx = px - tw * 0.5, ly = py + 6.5 * dpr;
        const mustShow = isSel || hasArrived || shipsHere.length > 0;
        const overlaps = placedLabels.some((r) => !(lx + tw < r.x || lx > r.x + r.w || ly + th < r.y || ly > r.y + r.h));

        if (mustShow || !overlaps) {
          placedLabels.push({ x: lx - 2 * dpr, y: ly - 2 * dpr, w: tw + 4 * dpr, h: th + 4 * dpr });
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(4, 13, 20, 0.80)';
          ctx.fillRect(lx, ly, tw, th);
          ctx.fillStyle = hasArrived ? '#6ee7b7' : (isSel ? '#ffe299' : (isBoom ? '#fed7aa' : 'rgba(226, 240, 248, 0.88)'));
          ctx.fillText(label, px, py + 17 * dpr);
        }
      }
    }
  }

  return WorldMapView;
})();
