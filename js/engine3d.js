// ============================================================================
// CAP NOIR — WebGL2 6-Stage Maritime 3D Engine, 7 Ship Models & 3-DOF Physics
// ============================================================================
window.CAP_ENGINE = (() => {
  'use strict';

  const m4 = {
    create: () => new Float32Array(16),
    perspective(o, fovy, aspect, near, far) {
      const f = 1.0 / Math.tan(fovy * 0.5), nf = 1 / (near - far);
      o.fill(0); o[0] = f / aspect; o[5] = f; o[10] = (far + near) * nf; o[11] = -1; o[14] = 2 * far * near * nf; return o;
    },
    lookAt(o, eye, center, up) {
      let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
      let len = Math.hypot(zx, zy, zz) || 1; zx /= len; zy /= len; zz /= len;
      let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
      len = Math.hypot(xx, xy, xz) || 1; xx /= len; xy /= len; xz /= len;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      o[0] = xx; o[1] = yx; o[2] = zx; o[3] = 0; o[4] = xy; o[5] = yy; o[6] = zy; o[7] = 0;
      o[8] = xz; o[9] = yz; o[10] = zz; o[11] = 0;
      o[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
      o[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
      o[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]); o[15] = 1; return o;
    },
    mul(o, a, b) {
      const r = new Float32Array(16);
      for (let c = 0; c < 4; c++) {
        const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
        r[c * 4 + 0] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
        r[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
        r[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
        r[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
      }
      o.set(r); return o;
    },
    compose(o, pos, yaw, pitch, roll, sx = 1, sy = 1, sz = 1) {
      const cy = Math.cos(yaw), syaw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
      o[0] = (cy * cr + syaw * sp * sr) * sx; o[1] = (cp * sr) * sx; o[2] = (-syaw * cr + cy * sp * sr) * sx; o[3] = 0;
      o[4] = (-cy * sr + syaw * sp * cr) * sy; o[5] = (cp * cr) * sy; o[6] = (syaw * sr + cy * sp * cr) * sy; o[7] = 0;
      o[8] = (syaw * cp) * sz; o[9] = (-sp) * sz; o[10] = (cy * cp) * sz; o[11] = 0;
      o[12] = pos[0]; o[13] = pos[1]; o[14] = pos[2]; o[15] = 1; return o;
    },
    transformPoint(m, x, y, z) {
      return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
    },
  };

  const GERSTNER = [
    [ 0.86,  0.51, 0.24, 34.0],
    [-0.58,  0.81, 0.20, 21.5],
    [ 0.24, -0.97, 0.16, 13.8],
    [-0.92, -0.39, 0.13,  8.6],
    [ 0.45,  0.89, 0.10,  5.2],
  ];

  function harborCalmFactor(x, z, hx, hz) {
    const d = Math.hypot(x - hx, z - hz);
    const t = Math.max(0, Math.min(1, (d - 42) / 48));
    return 0.12 + 0.88 * (t * t * (3 - 2 * t));
  }

  function sampleOcean(x, z, time, waveScale, hx, hz) {
    const calm = harborCalmFactor(x, z, hx, hz);
    const sc = waveScale * calm;
    let y = 0, nx = 0, nz = 0;
    for (let i = 0; i < GERSTNER.length; i++) {
      const [dx, dz, steep, wl] = GERSTNER[i];
      const k = (2 * Math.PI) / wl, c = Math.sqrt(9.81 / k) * 0.88;
      const f = k * (dx * x + dz * z - c * time);
      const a = (steep * sc) / k;
      y += a * Math.sin(f);
      const cosf = Math.cos(f);
      nx -= dx * (steep * sc * cosf);
      nz -= dz * (steep * sc * cosf);
    }
    const inv = 1.0 / Math.hypot(nx, 1.0, nz);
    return { y, nx: nx * inv, ny: inv, nz: nz * inv, calm };
  }

  // =========================================================================
  // ENGINE CLASS
  // =========================================================================
  class MaritimeEngine3D {
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      this.cb = callbacks || {};
      this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: true, powerPreference: 'high-performance' });
      if (!this.gl) throw new Error('WebGL2 non supporté');

      this.active = false;
      this.stage = 6;
      this.cameraMode = 'chase'; // 'chase' | 'drone'
      this.time = 0;
      this.beamAngle = 1.48;
      this.lightning = 0;
      this.nextLightning = 9.0;
      this.shake = 0;
      this.invuln = 0;

      // Active Mission State
      this.mission = null;
      this.shipClass = window.CAP_DATA.getShipClass('trawler');
      this.port = window.CAP_DATA.getPort('brest');

      // 3-DOF Hydrodynamic Vessel State
      this.boat = {
        x: 0, y: 0, z: 0,
        yaw: 0, pitch: 0, roll: 0,
        u: 0, v: 0, r: 0, // surge m/s, sway m/s, yaw rate rad/s
        throttlePort: 0, // -1 .. +1
        throttleStbd: 0, // -1 .. +1
        rudderTarget: 0, // -35 .. +35 deg
        rudderDeg: 0,
        bowThruster: 0,  // -1 .. +1
        sternThruster: 0,// -1 .. +1
        hull: 100,
        damageTaken: 0,
        moored: false,
      };

      this.harbor = { x: 0, z: -185, berthX: -32, berthZ: -190, berthHalfLen: 26, colliders: [] };
      this.lighthouse = { x: 64, z: -148 };
      this.buoys = [];
      this.rocks = [];
      this.particles = []; // bow spray + thruster cavitation wash!

      this._initResources();
      this._resize();
      window.addEventListener('resize', () => this._resize());
    }

    _compile(type, src) {
      const gl = this.gl, sh = gl.createShader(type);
      gl.shaderSource(sh, src); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    }

    _program(vs, fs) {
      const gl = this.gl, p = gl.createProgram();
      gl.attachShader(p, this._compile(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, this._compile(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const info = gl.getActiveUniform(p, i);
        u[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name);
      }
      return { program: p, u };
    }

    _texFromCanvas(cvs, repeat = true) {
      const gl = this.gl, t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cvs);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      return t;
    }

    _createTextures() {
      const rng = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
      const makePaint = (c1, c2, seed, rust = true) => {
        const c = document.createElement('canvas'); c.width = c.height = 256;
        const g = c.getContext('2d'), r = rng(seed);
        const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, c1); gr.addColorStop(1, c2);
        g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
        g.strokeStyle = 'rgba(12,16,20,0.28)'; g.lineWidth = 2;
        for (let y = 20; y < 256; y += 28) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
        for (let i = 0; i < 400; i++) {
          g.fillStyle = (rust && r() > 0.5) ? `rgba(128,60,24,${0.12 + r() * 0.22})` : `rgba(220,225,230,${0.04 + r() * 0.11})`;
          g.fillRect(r() * 256, r() * 256, 3 + r() * 20, 1 + r() * 4);
        }
        return this._texFromCanvas(c, true);
      };

      const cLight = document.createElement('canvas'); cLight.width = 256; cLight.height = 512;
      const gL = cLight.getContext('2d'), r4 = rng(404);
      for (let i = 0; i < 6; i++) { gL.fillStyle = i % 2 === 0 ? '#a8231c' : '#e2dfd5'; gL.fillRect(0, i * (512 / 6), 256, 512 / 6 + 1); }
      for (let i = 0; i < 420; i++) { gL.fillStyle = `rgba(34,32,28,${0.05 + r4() * 0.14})`; gL.fillRect(r4() * 256, r4() * 512, 2 + r4() * 6, 8 + r4() * 34); }

      const cQuay = document.createElement('canvas'); cQuay.width = cQuay.height = 256;
      const gQ = cQuay.getContext('2d'), r7 = rng(707);
      const grQ = gQ.createLinearGradient(0, 0, 0, 256); grQ.addColorStop(0, '#6a6f72'); grQ.addColorStop(0.68, '#4a5054'); grQ.addColorStop(1, '#24352d');
      gQ.fillStyle = grQ; gQ.fillRect(0, 0, 256, 256);
      gQ.strokeStyle = 'rgba(18,22,26,0.45)'; gQ.lineWidth = 2;
      for (let y = 0; y < 256; y += 32) {
        gQ.beginPath(); gQ.moveTo(0, y); gQ.lineTo(256, y); gQ.stroke();
        for (let x = ((y / 32) % 2) * 28; x < 256; x += 56) { gQ.beginPath(); gQ.moveTo(x, y); gQ.lineTo(x, y + 32); gQ.stroke(); }
      }
      for (let i = 0; i < 320; i++) { const sh = 65 + Math.floor(r7() * 55); gQ.fillStyle = `rgba(${sh},${sh + 2},${sh},${0.1 + r7() * 0.16})`; gQ.fillRect(r7() * 256, r7() * 256, 4 + r7() * 14, 4 + r7() * 12); }

      const cRock = document.createElement('canvas'); cRock.width = cRock.height = 256;
      const gR = cRock.getContext('2d'), r5 = rng(505);
      gR.fillStyle = '#2a2f33'; gR.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 550; i++) { const sh = 24 + Math.floor(r5() * 45); gR.fillStyle = `rgba(${sh},${sh + 2},${sh + 4},${0.22 + r5() * 0.35})`; gR.beginPath(); gR.arc(r5() * 256, r5() * 256, 2 + r5() * 13, 0, Math.PI * 2); gR.fill(); }

      const cCont = document.createElement('canvas'); cCont.width = cCont.height = 256;
      const gC = cCont.getContext('2d');
      gC.fillStyle = '#d4d8dc'; gC.fillRect(0, 0, 256, 256);
      gC.fillStyle = 'rgba(0,0,0,0.16)';
      for (let x = 0; x < 256; x += 12) gC.fillRect(x, 0, 5, 256);
      gC.strokeStyle = 'rgba(0,0,0,0.35)'; gC.lineWidth = 4; gC.strokeRect(2, 2, 252, 252);

      return {
        hullRed: makePaint('#9d261f', '#4e1310', 101, true),
        hullNavy: makePaint('#1d354d', '#0f1d2c', 112, true),
        hullBlack: makePaint('#22282e', '#111519', 118, true),
        orange: makePaint('#d96324', '#9e3e14', 124, true),
        white: makePaint('#e0ddd4', '#bebbb2', 202, true),
        wood: makePaint('#745638', '#4c3520', 303, false),
        metal: makePaint('#414850', '#23282e', 606, true),
        container: this._texFromCanvas(cCont, true),
        lighthouse: this._texFromCanvas(cLight, true),
        quay: this._texFromCanvas(cQuay, true),
        rock: this._texFromCanvas(cRock, true),
      };
    }

    _makeBuilder() {
      const gl = this.gl;
      return {
        pos: [], nor: [], uv: [], idx: [],
        addVertex(x, y, z, nx, ny, nz, u, v) { const i = this.pos.length / 3; this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.uv.push(u, v); return i; },
        addTri(a, b, c) { this.idx.push(a, b, c); },
        addQuad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); },
        addBox(cx, cy, cz, sx, sy, sz) {
          const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
          const faces = [
            { n: [0,0,1], v: [[-hx,-hy,hz],[hx,-hy,hz],[hx,hy,hz],[-hx,hy,hz]] },
            { n: [0,0,-1], v: [[hx,-hy,-hz],[-hx,-hy,-hz],[-hx,hy,-hz],[hx,hy,-hz]] },
            { n: [1,0,0], v: [[hx,-hy,hz],[hx,-hy,-hz],[hx,hy,-hz],[hx,hy,hz]] },
            { n: [-1,0,0], v: [[-hx,-hy,-hz],[-hx,-hy,hz],[-hx,hy,hz],[-hx,hy,-hz]] },
            { n: [0,1,0], v: [[-hx,hy,hz],[hx,hy,hz],[hx,hy,-hz],[-hx,hy,-hz]] },
            { n: [0,-1,0], v: [[-hx,-hy,-hz],[hx,-hy,-hz],[hx,-hy,hz],[-hx,-hy,hz]] },
          ];
          const uvs = [[0,1],[1,1],[1,0],[0,0]];
          for (const f of faces) { const base = this.pos.length / 3; for (let i = 0; i < 4; i++) this.addVertex(cx + f.v[i][0], cy + f.v[i][1], cz + f.v[i][2], f.n[0], f.n[1], f.n[2], uvs[i][0], uvs[i][1]); this.addQuad(base, base + 1, base + 2, base + 3); }
        },
        addCylinder(cx, cy, cz, rBot, rTop, height, segs = 16, axis = 'y') {
          const hy = height * 0.5, slope = (rBot - rTop) / height, ringStart = this.pos.length / 3;
          for (let i = 0; i <= segs; i++) {
            const a = (i / segs) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), u = i / segs;
            let bx = ca * rBot, by = -hy, bz = sa * rBot, tx = ca * rTop, ty = hy, tz = sa * rTop, nx = ca, ny = slope, nz = sa;
            const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
            if (axis === 'x') { [bx, by] = [-by, bx]; [tx, ty] = [-ty, tx]; [nx, ny] = [-ny, nx]; }
            else if (axis === 'z') { [by, bz] = [bz, -by]; [ty, tz] = [tz, -ty]; [ny, nz] = [nz, -ny]; }
            this.addVertex(cx + bx, cy + by, cz + bz, nx, ny, nz, u, 1);
            this.addVertex(cx + tx, cy + ty, cz + tz, nx, ny, nz, u, 0);
          }
          for (let i = 0; i < segs; i++) { const b0 = ringStart + i * 2; this.addQuad(b0, b0 + 2, b0 + 3, b0 + 1); }
          if (rTop > 0.001) {
            const cTop = this.pos.length / 3;
            if (axis === 'y') this.addVertex(cx, cy + hy, cz, 0, 1, 0, 0.5, 0.5);
            else if (axis === 'x') this.addVertex(cx - hy, cy, cz, -1, 0, 0, 0.5, 0.5);
            else this.addVertex(cx, cy, cz - hy, 0, 0, -1, 0.5, 0.5);
            for (let i = 0; i <= segs; i++) {
              const a = (i / segs) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
              if (axis === 'y') this.addVertex(cx + ca * rTop, cy + hy, cz + sa * rTop, 0, 1, 0, 0.5 + ca * 0.5, 0.5 + sa * 0.5);
              else if (axis === 'x') this.addVertex(cx - hy, cy + ca * rTop, cz + sa * rTop, -1, 0, 0, 0.5 + ca * 0.5, 0.5 + sa * 0.5);
              else this.addVertex(cx + ca * rTop, cy + sa * rTop, cz - hy, 0, 0, -1, 0.5 + ca * 0.5, 0.5 + sa * 0.5);
            }
            for (let i = 0; i < segs; i++) this.addTri(cTop, cTop + 2 + i, cTop + 1 + i);
          }
        },
        addSphere(cx, cy, cz, r, segU = 16, segV = 12) {
          const base = this.pos.length / 3;
          for (let iv = 0; iv <= segV; iv++) {
            const phi = (iv / segV) * Math.PI, sp = Math.sin(phi), cp = Math.cos(phi);
            for (let iu = 0; iu <= segU; iu++) {
              const th = (iu / segU) * Math.PI * 2, ct = Math.cos(th), st = Math.sin(th);
              this.addVertex(cx + ct * sp * r, cy + cp * r, cz + st * sp * r, ct * sp, cp, st * sp, iu / segU, iv / segV);
            }
          }
          const stride = segU + 1;
          for (let iv = 0; iv < segV; iv++) for (let iu = 0; iu < segU; iu++) { const a = base + iv * stride + iu; this.addQuad(a, a + stride, a + stride + 1, a + 1); }
        },
        addTorus(cx, cy, cz, majorR, minorR, segU = 16, segV = 8, plane = 'xy') {
          const base = this.pos.length / 3;
          for (let i = 0; i <= segU; i++) {
            const u = (i / segU) * Math.PI * 2, cu = Math.cos(u), su = Math.sin(u);
            for (let j = 0; j <= segV; j++) {
              const v = (j / segV) * Math.PI * 2, cv = Math.cos(v), sv = Math.sin(v), r = majorR + minorR * cv;
              let x = r * cu, y = r * su, z = minorR * sv, nx = cv * cu, ny = cv * su, nz = sv;
              if (plane === 'xz') { [y, z] = [z, y]; [ny, nz] = [nz, ny]; }
              this.addVertex(cx + x, cy + y, cz + z, nx, ny, nz, i / segU, j / segV);
            }
          }
          const stride = segV + 1;
          for (let i = 0; i < segU; i++) for (let j = 0; j < segV; j++) { const a = base + i * stride + j; this.addQuad(a, a + stride, a + stride + 1, a + 1); }
        },
        addStrut(x1, y1, z1, x2, y2, z2, r = 0.06, segs = 6) {
          const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1, len = Math.hypot(dx, dy, dz) || 1;
          const ux = dx / len, uy = dy / len, uz = dz / len, ref = Math.abs(uy) < 0.9 ? [0, 1, 0] : [1, 0, 0];
          let rx = uy * ref[2] - uz * ref[1], ry = uz * ref[0] - ux * ref[2], rz = ux * ref[1] - uy * ref[0];
          const rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; ry /= rl; rz /= rl;
          const bx = uy * rz - uz * ry, by = uz * rx - ux * rz, bz = ux * ry - uy * rx, base = this.pos.length / 3;
          for (let i = 0; i <= segs; i++) {
            const a = (i / segs) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
            const nx = rx * ca + bx * sa, ny = ry * ca + by * sa, nz = rz * ca + bz * sa;
            this.addVertex(x1 + nx * r, y1 + ny * r, z1 + nz * r, nx, ny, nz, i / segs, 0);
            this.addVertex(x2 + nx * r, y2 + ny * r, z2 + nz * r, nx, ny, nz, i / segs, 1);
          }
          for (let i = 0; i < segs; i++) { const k = base + i * 2; this.addQuad(k, k + 2, k + 3, k + 1); }
        },
        addHullStations(stations) {
          // stations: [z, halfW_top, halfW_bot, y_top, y_bot] from stern (+Z) to bow (-Z)
          for (let s = 0; s < stations.length - 1; s++) {
            const A = stations[s], B = stations[s + 1], u0 = s / (stations.length - 1), u1 = (s + 1) / (stations.length - 1);
            let i0 = this.addVertex(A[2],A[4],A[0],0.9,-0.35,0,u0,1), i1 = this.addVertex(B[2],B[4],B[0],0.9,-0.35,0,u1,1), i2 = this.addVertex(B[1],B[3],B[0],0.95,0.12,0,u1,0), i3 = this.addVertex(A[1],A[3],A[0],0.95,0.12,0,u0,0); this.addQuad(i0,i1,i2,i3);
            i0 = this.addVertex(-B[2],B[4],B[0],-0.9,-0.35,0,u1,1); i1 = this.addVertex(-A[2],A[4],A[0],-0.9,-0.35,0,u0,1); i2 = this.addVertex(-A[1],A[3],A[0],-0.95,0.12,0,u0,0); i3 = this.addVertex(-B[1],B[3],B[0],-0.95,0.12,0,u1,0); this.addQuad(i0,i1,i2,i3);
            i0 = this.addVertex(-A[2],A[4],A[0],0,-1,0,u0,0); i1 = this.addVertex(A[2],A[4],A[0],0,-1,0,u0,1); i2 = this.addVertex(B[2],B[4],B[0],0,-1,0,u1,1); i3 = this.addVertex(-B[2],B[4],B[0],0,-1,0,u1,0); this.addQuad(i0,i1,i2,i3);
            // Deck cap
            i0 = this.addVertex(-A[1],A[3],A[0],0,1,0,u0,0); i1 = this.addVertex(A[1],A[3],A[0],0,1,0,u0,1); i2 = this.addVertex(B[1],B[3],B[0],0,1,0,u1,1); i3 = this.addVertex(-B[1],B[3],B[0],0,1,0,u1,0); this.addQuad(i0,i1,i2,i3);
          }
          // Stern transom cap
          const S = stations[0];
          const t0 = this.addVertex(-S[2],S[4],S[0],0,0,1,0,1), t1 = this.addVertex(S[2],S[4],S[0],0,0,1,1,1), t2 = this.addVertex(S[1],S[3],S[0],0,0,1,1,0), t3 = this.addVertex(-S[1],S[3],S[0],0,0,1,0,0);
          this.addQuad(t0,t1,t2,t3);
        },
        addRockCluster(seed, rx, ry, rz, segU = 14, segV = 9) {
          const base = this.pos.length / 3;
          for (let iv = 0; iv <= segV; iv++) {
            const v = iv / segV, phi = v * Math.PI * 0.62, sp = Math.sin(phi), cp = Math.cos(phi);
            for (let iu = 0; iu <= segU; iu++) {
              const u = iu / segU, th = u * Math.PI * 2, ct = Math.cos(th), st = Math.sin(th);
              const jag = 1 + (Math.sin(th * 3 + seed) * 0.16 + Math.cos(th * 5 - seed * 1.7) * 0.11 + Math.sin(phi * 4 + th * 2 + seed * 0.7) * 0.14) * (0.35 + 0.65 * sp);
              const x = ct * sp * rx * jag, z = st * sp * rz * jag, y = cp * ry * jag - ry * 0.25;
              const nl = Math.hypot(x / rx, Math.max(0.15, cp), z / rz) || 1;
              this.addVertex(x, y, z, (x / rx) / nl, Math.max(0.15, cp) / nl, (z / rz) / nl, u * 3, v * 2);
            }
          }
          const stride = segU + 1;
          for (let iv = 0; iv < segV; iv++) for (let iu = 0; iu < segU; iu++) { const a = base + iv * stride + iu; this.addQuad(a, a + stride, a + stride + 1, a + 1); }
        },
        build() {
          const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
          const bind = (loc, arr, sz) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, sz, gl.FLOAT, false, 0, 0); };
          bind(0, this.pos, 3); bind(1, this.nor, 3); bind(2, this.uv, 2);
          const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
          const use32 = this.pos.length / 3 > 65535;
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, use32 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), gl.STATIC_DRAW);
          gl.bindVertexArray(null);
          return { vao, count: this.idx.length, indexType: use32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
        },
      };
    }

    // =========================================================================
    // BUILD ALL 7 PROCEDURAL 3D SHIP MODELS
    // =========================================================================
    _buildAllShipModels() {
      const T = this.textures, models = {};

      // 1) TRAWLER ("CAP NOIR")
      {
        const parts = [];
        const hull = this._makeBuilder();
        hull.addHullStations([[4.4,1.75,1.50,0.95,-0.58],[2.2,1.92,1.56,1.0,-0.70],[-1.5,1.70,1.20,1.18,-0.65],[-4.8,0.18,0.06,1.65,-0.1]]);
        parts.push({ mesh: hull.build(), tex: T.hullRed, flatColor: [0.76,0.20,0.14], rough: 0.62, metal: 0.15 });
        const white = this._makeBuilder();
        white.addBox(-1.78,1.12,1.1,0.14,0.38,6.2); white.addBox(1.78,1.12,1.1,0.14,0.38,6.2); white.addBox(0,1.10,4.35,3.5,0.32,0.14);
        white.addBox(0,1.95,-0.6,2.35,2.1,2.4); white.addBox(0,3.05,-0.6,2.65,0.18,2.75); white.addTorus(-0.62,1.65,0.65,0.30,0.085,14,8,'xy');
        parts.push({ mesh: white.build(), tex: T.white, flatColor: [0.88,0.89,0.88], rough: 0.55, metal: 0.08 });
        const wood = this._makeBuilder();
        wood.addStrut(-1.58,1.25,3.3,-1.46,2.95,2.9,0.09,8); wood.addStrut(1.58,1.25,3.3,1.46,2.95,2.9,0.09,8); wood.addStrut(-1.54,2.95,2.9,1.54,2.95,2.9,0.095,8);
        wood.addCylinder(0,5.05,-0.75,0.11,0.06,4.0,10,'y'); wood.addBox(0,5.45,-0.75,2.15,0.09,0.09);
        wood.addStrut(0,6.8,-0.75,-1.45,2.95,2.9,0.024,5); wood.addStrut(0,6.8,-0.75,1.45,2.95,2.9,0.024,5); wood.addStrut(0,6.8,-0.75,0,1.7,-4.5,0.024,5);
        parts.push({ mesh: wood.build(), tex: T.wood, flatColor: [0.78,0.56,0.18], rough: 0.76, metal: 0.06 });
        const metal = this._makeBuilder();
        metal.addTorus(-1.32,0.42,4.48,0.31,0.12,14,8,'xy'); metal.addTorus(1.32,0.42,4.48,0.31,0.12,14,8,'xy');
        metal.addCylinder(0,1.25,2.55,0.46,0.46,1.75,14,'x'); metal.addCylinder(0.85,3.5,0.1,0.09,0.08,1.0,8,'y');
        parts.push({ mesh: metal.build(), tex: T.metal, flatColor: [0.22,0.25,0.28], rough: 0.45, metal: 0.65 });
        const win = this._makeBuilder();
        win.addBox(-0.6,2.42,0.63,0.65,0.54,0.06); win.addBox(0.65,2.42,0.63,0.65,0.54,0.06); win.addBox(0,2.42,-1.83,1.8,0.54,0.06);
        parts.push({ mesh: win.build(), tex: T.white, flatColor: [0.36,0.62,0.84], rough: 0.15, metal: 0.2, nightEmissive: [1.0,0.74,0.34], nightEmissiveStrength: 1.7 });
        models.trawler = { parts, lights: { deckL: [-1.25,2.85,2.9], deckR: [1.25,2.85,2.9], mast: [0,7.1,-0.75], port: [-1.35,3.15,-0.2], stbd: [1.35,3.15,-0.2] }, wakeZ: 4.4, bowZ: -3.4, sternZ: 3.4 };
      }

      // 2) HARBOR TUGBOAT ("ABEILLE BREIZH")
      {
        const parts = [];
        const hull = this._makeBuilder();
        hull.addHullStations([[5.6,2.4,2.1,1.35,-0.85],[1.5,2.6,2.3,1.4,-0.95],[-3.0,2.35,1.9,1.6,-0.9],[-5.8,0.85,0.55,1.9,-0.4]]);
        parts.push({ mesh: hull.build(), tex: T.hullBlack, flatColor: [0.16,0.19,0.22], rough: 0.52, metal: 0.35 });
        const orange = this._makeBuilder();
        orange.addBox(0,2.4,-0.8,3.2,2.1,3.6); orange.addBox(-2.45,1.55,0.2,0.22,0.45,9.5); orange.addBox(2.45,1.55,0.2,0.22,0.45,9.5);
        parts.push({ mesh: orange.build(), tex: T.orange, flatColor: [0.88,0.38,0.12], rough: 0.48, metal: 0.15 });
        const white = this._makeBuilder();
        white.addBox(0,4.25,-0.9,2.75,1.75,2.95); white.addBox(0,5.20,-0.9,3.15,0.22,3.3);
        parts.push({ mesh: white.build(), tex: T.white, flatColor: [0.90,0.90,0.88], rough: 0.5, metal: 0.1 });
        const metal = this._makeBuilder();
        // Heavy black bow pushing fender + twin exhaust stacks + aft towing winch!
        metal.addBox(0,1.55,-5.85,2.1,0.95,0.65);
        metal.addCylinder(-1.1,4.85,1.25,0.32,0.28,3.4,10,'y'); metal.addCylinder(1.1,4.85,1.25,0.32,0.28,3.4,10,'y');
        metal.addCylinder(0,1.85,3.2,0.65,0.65,2.2,14,'x');
        metal.addCylinder(0,6.65,-0.9,0.14,0.08,2.9,10,'y'); metal.addBox(0,6.9,-0.9,2.2,0.12,0.14);
        parts.push({ mesh: metal.build(), tex: T.metal, flatColor: [0.22,0.25,0.28], rough: 0.42, metal: 0.7 });
        const win = this._makeBuilder();
        win.addBox(0,4.45,-2.4,2.35,0.75,0.08); win.addBox(0,4.45,0.6,2.1,0.68,0.08); win.addBox(-1.4,4.45,-0.9,0.08,0.72,2.1); win.addBox(1.4,4.45,-0.9,0.08,0.72,2.1);
        parts.push({ mesh: win.build(), tex: T.white, flatColor: [0.4,0.68,0.88], rough: 0.15, metal: 0.2, nightEmissive: [1.0,0.76,0.36], nightEmissiveStrength: 1.8 });
        models.tug = { parts, lights: { deckL: [-1.4,3.8,1.5], deckR: [1.4,3.8,1.5], mast: [0,8.2,-0.9], port: [-1.6,5.3,-0.9], stbd: [1.6,5.3,-0.9] }, wakeZ: 5.6, bowZ: -4.4, sternZ: 4.4 };
      }

      // 3) OFFSHORE PSV ("BOURBON IROISE")
      {
        const parts = [];
        const hull = this._makeBuilder();
        hull.addHullStations([[8.8,2.6,2.3,1.55,-0.95],[3.0,2.75,2.45,1.55,-1.05],[-4.5,2.6,2.1,2.2,-1.0],[-9.0,0.35,0.15,2.8,-0.3]]);
        parts.push({ mesh: hull.build(), tex: T.hullNavy, flatColor: [0.14,0.28,0.44], rough: 0.52, metal: 0.25 });
        const orange = this._makeBuilder();
        orange.addBox(0,1.62,2.6,4.5,0.16,11.6); // orange cargo deck
        orange.addBox(-2.55,2.0,2.6,0.22,0.85,11.8); orange.addBox(2.55,2.0,2.6,0.22,0.85,11.8);
        orange.addBox(-1.15,2.25,4.2,1.6,1.2,3.4); orange.addBox(1.15,2.25,5.5,1.5,1.1,2.8); // offshore containers
        parts.push({ mesh: orange.build(), tex: T.orange, flatColor: [0.88,0.42,0.16], rough: 0.58, metal: 0.15 });
        const white = this._makeBuilder();
        white.addBox(0,3.8,-5.2,4.6,3.4,4.8); white.addBox(0,6.2,-5.4,4.2,1.6,3.8); white.addBox(0,7.15,-5.4,5.4,0.24,4.2);
        parts.push({ mesh: white.build(), tex: T.white, flatColor: [0.90,0.91,0.90], rough: 0.5, metal: 0.1 });
        const metal = this._makeBuilder();
        // Offshore pipes + deck crane + mast
        for (let i = -2; i <= 2; i++) metal.addCylinder(i * 0.42, 2.05, 0.2, 0.18, 0.18, 5.2, 8, 'z');
        metal.addCylinder(0,9.2,-5.4,0.16,0.09,4.2,10,'y'); metal.addBox(0,9.6,-5.4,2.8,0.14,0.16);
        metal.addCylinder(-1.6,7.6,-3.2,0.34,0.28,2.6,10,'y'); metal.addCylinder(1.6,7.6,-3.2,0.34,0.28,2.6,10,'y');
        parts.push({ mesh: metal.build(), tex: T.metal, flatColor: [0.35,0.38,0.42], rough: 0.45, metal: 0.65 });
        const win = this._makeBuilder();
        win.addBox(0,6.3,-7.35,3.8,0.75,0.1); win.addBox(0,6.3,-3.45,3.6,0.75,0.1); win.addBox(-2.15,6.3,-5.4,0.1,0.72,2.6); win.addBox(2.15,6.3,-5.4,0.1,0.72,2.6);
        parts.push({ mesh: win.build(), tex: T.white, flatColor: [0.42,0.68,0.88], rough: 0.15, metal: 0.2, nightEmissive: [1.0,0.76,0.36], nightEmissiveStrength: 1.8 });
        models.psv = { parts, lights: { deckL: [-1.8,5.6,-2.7], deckR: [1.8,5.6,-2.7], mast: [0,11.4,-5.4], port: [-2.6,7.2,-5.4], stbd: [2.6,7.2,-5.4] }, wakeZ: 8.8, bowZ: -7.2, sternZ: 7.4 };
      }

      // 4) BULK CARRIER ("ARMOR BULK")
      {
        const parts = [];
        const hull = this._makeBuilder();
        hull.addHullStations([[12.2,3.0,2.6,2.1,-1.2],[6.0,3.25,2.95,2.1,-1.3],[-7.5,3.25,2.9,2.2,-1.3],[-12.5,0.32,0.18,2.9,-0.4]]);
        parts.push({ mesh: hull.build(), tex: T.hullRed, flatColor: [0.58,0.18,0.15], rough: 0.64, metal: 0.25 });
        const white = this._makeBuilder();
        // Tall aft accommodation superstructure
        white.addBox(0,4.8,8.8,5.2,5.2,4.4); white.addBox(0,7.7,8.8,6.6,0.35,4.2); white.addBox(0,8.2,8.4,4.8,1.2,3.0);
        parts.push({ mesh: white.build(), tex: T.white, flatColor: [0.89,0.89,0.87], rough: 0.52, metal: 0.1 });
        const metal = this._makeBuilder();
        // 4 raised steel cargo hatches + 3 tall deck cranes!
        for (const hz of [-7.5, -3.2, 1.1, 4.8]) metal.addBox(0, 2.55, hz, 4.6, 0.9, 3.2);
        for (const cz of [-5.4, -1.0, 3.0]) {
          metal.addCylinder(0, 4.6, cz, 0.42, 0.34, 4.4, 10, 'y');
          metal.addStrut(0, 6.4, cz, 0, 8.8, cz - 3.6, 0.16, 6);
        }
        metal.addCylinder(0, 10.6, 8.4, 0.18, 0.10, 3.6, 10, 'y');
        parts.push({ mesh: metal.build(), tex: T.metal, flatColor: [0.35,0.38,0.42], rough: 0.5, metal: 0.65 });
        const funnel = this._makeBuilder(); funnel.addCylinder(0, 8.4, 10.6, 0.95, 0.78, 3.2, 12, 'y');
        parts.push({ mesh: funnel.build(), tex: T.orange, flatColor: [0.86,0.34,0.12], rough: 0.5, metal: 0.2 });
        const win = this._makeBuilder();
        win.addBox(0,8.3,6.85,4.4,0.72,0.1); win.addBox(0,8.3,9.95,4.0,0.68,0.1); win.addBox(0,5.2,6.55,3.8,0.55,0.1);
        parts.push({ mesh: win.build(), tex: T.white, flatColor: [0.4,0.66,0.86], rough: 0.15, metal: 0.2, nightEmissive: [1.0,0.76,0.36], nightEmissiveStrength: 1.9 });
        models.bulker = { parts, lights: { deckL: [-2.4,7.6,6.6], deckR: [2.4,7.6,6.6], mast: [0,12.5,8.4], port: [-3.3,8.1,8.4], stbd: [3.3,8.1,8.4] }, wakeZ: 12.2, bowZ: -9.8, sternZ: 10.2 };
      }

      // 5) CONTAINER SHIP ("BRETAGNE EXPRESS")
      {
        const parts = [];
        const hull = this._makeBuilder();
        hull.addHullStations([[14.8,3.3,2.8,2.4,-1.3],[7.5,3.55,3.2,2.4,-1.4],[-9.5,3.5,3.0,2.5,-1.4],[-15.0,0.32,0.22,3.4,-0.5]]);
        parts.push({ mesh: hull.build(), tex: T.hullNavy, flatColor: [0.12,0.22,0.34], rough: 0.55, metal: 0.3 });
        // Multi-colored Container Stacks (3 separate material groups for vivid realism!)
        const cRed = this._makeBuilder(), cOrg = this._makeBuilder(), cWhite = this._makeBuilder();
        const bays = [-10.5, -6.8, -3.1, 0.6, 4.3];
        bays.forEach((bz, bi) => {
          for (let col = -1; col <= 1; col++) {
            const h = 2 + ((bi + Math.abs(col)) % 2);
            for (let tier = 0; tier < h; tier++) {
              const target = (bi + col + tier) % 3 === 0 ? cRed : ((bi + col + tier) % 3 === 1 ? cOrg : cWhite);
              target.addBox(col * 1.88, 3.05 + tier * 1.24, bz, 1.78, 1.18, 3.35);
            }
          }
        });
        parts.push({ mesh: cRed.build(), tex: T.container, tint: [0.82,0.22,0.18], flatColor: [0.8,0.22,0.18], rough: 0.55, metal: 0.3 });
        parts.push({ mesh: cOrg.build(), tex: T.container, tint: [0.92,0.52,0.16], flatColor: [0.9,0.52,0.16], rough: 0.55, metal: 0.3 });
        parts.push({ mesh: cWhite.build(), tex: T.container, tint: [0.24,0.68,0.64], flatColor: [0.24,0.68,0.64], rough: 0.55, metal: 0.3 });
        // Towering aft white bridge superstructure with wide bridge wings!
        const bridge = this._makeBuilder();
        bridge.addBox(0,6.2,9.8,5.8,7.4,4.2); bridge.addBox(0,10.2,9.6,8.4,1.25,2.6); // wide bridge wings!
        parts.push({ mesh: bridge.build(), tex: T.white, flatColor: [0.92,0.92,0.90], rough: 0.48, metal: 0.1 });
        const metal = this._makeBuilder();
        metal.addCylinder(0,12.6,9.6,0.20,0.10,3.8,10,'y'); metal.addBox(0,13.0,9.6,3.2,0.14,0.16);
        metal.addCylinder(0,9.6,12.6,1.0,0.85,3.8,12,'y');
        parts.push({ mesh: metal.build(), tex: T.metal, flatColor: [0.26,0.30,0.34], rough: 0.45, metal: 0.65 });
        const win = this._makeBuilder();
        win.addBox(0,10.3,8.25,7.8,0.68,0.1); win.addBox(0,10.3,10.95,5.2,0.65,0.1); win.addBox(0,6.6,7.65,4.2,0.55,0.1);
        parts.push({ mesh: win.build(), tex: T.white, flatColor: [0.42,0.70,0.90], rough: 0.15, metal: 0.2, nightEmissive: [1.0,0.78,0.38], nightEmissiveStrength: 2.0 });
        models.container = { parts, lights: { deckL: [-3.4,9.8,8.4], deckR: [3.4,9.8,8.4], mast: [0,14.6,9.6], port: [-4.2,10.4,9.6], stbd: [4.2,10.4,9.6] }, wakeZ: 14.8, bowZ: -12.4, sternZ: 12.2 };
      }

      // 6) OIL TANKER VLCC ("OCÉAN TITAN")
      {
        const parts = [];
        const hull = this._makeBuilder();
        hull.addHullStations([[16.6,3.6,3.1,2.3,-1.4],[9.0,3.95,3.55,2.3,-1.5],[-11.0,3.9,3.4,2.4,-1.5],[-17.0,0.45,0.35,3.3,-0.6]]);
        parts.push({ mesh: hull.build(), tex: T.hullBlack, flatColor: [0.15,0.17,0.20], rough: 0.56, metal: 0.35 });
        const deck = this._makeBuilder();
        deck.addBox(0,2.42,-2.2,6.9,0.22,25.0); // iconic crimson oil tanker flat deck!
        parts.push({ mesh: deck.build(), tex: T.hullRed, flatColor: [0.70,0.18,0.14], rough: 0.65, metal: 0.2 });
        const metal = this._makeBuilder();
        // Silver longitudinal cargo pipelines + midship manifold + hose cranes!
        for (const px of [-0.65, 0, 0.65]) metal.addCylinder(px, 2.85, -2.5, 0.22, 0.22, 23.0, 8, 'z');
        metal.addBox(0, 3.1, -1.5, 6.4, 0.6, 2.2);
        metal.addCylinder(-2.6, 4.6, -1.5, 0.26, 0.22, 3.4, 8, 'y'); metal.addCylinder(2.6, 4.6, -1.5, 0.26, 0.22, 3.4, 8, 'y');
        metal.addCylinder(0, 12.8, 12.2, 0.22, 0.12, 4.0, 10, 'y');
        parts.push({ mesh: metal.build(), tex: T.metal, flatColor: [0.58,0.62,0.66], rough: 0.4, metal: 0.78 });
        const white = this._makeBuilder();
        white.addBox(0,6.2,12.2,6.4,7.4,4.8); white.addBox(0,10.2,11.8,8.6,1.3,2.8);
        parts.push({ mesh: white.build(), tex: T.white, flatColor: [0.91,0.91,0.89], rough: 0.5, metal: 0.1 });
        const funnel = this._makeBuilder(); funnel.addCylinder(0, 9.8, 15.0, 1.15, 0.95, 4.2, 12, 'y');
        parts.push({ mesh: funnel.build(), tex: T.hullRed, flatColor: [0.80,0.22,0.16], rough: 0.5, metal: 0.2 });
        const win = this._makeBuilder();
        win.addBox(0,10.3,10.35,8.0,0.68,0.1); win.addBox(0,10.3,13.25,5.4,0.68,0.1); win.addBox(0,6.8,9.75,4.8,0.55,0.1);
        parts.push({ mesh: win.build(), tex: T.white, flatColor: [0.4,0.68,0.88], rough: 0.15, metal: 0.2, nightEmissive: [1.0,0.78,0.38], nightEmissiveStrength: 2.0 });
        models.tanker = { parts, lights: { deckL: [-3.2,9.8,10.5], deckR: [3.2,9.8,10.5], mast: [0,14.9,12.2], port: [-4.3,10.4,11.8], stbd: [4.3,10.4,11.8] }, wakeZ: 16.6, bowZ: -13.8, sternZ: 13.8 };
      }

      // 7) LNG CARRIER ("ARMORIQUE LNG" with 4 giant spherical Moss tanks!)
      {
        const parts = [];
        const hull = this._makeBuilder();
        hull.addHullStations([[17.2,3.7,3.2,2.5,-1.4],[9.5,4.0,3.6,2.5,-1.5],[-11.5,3.9,3.4,2.6,-1.5],[-17.5,0.42,0.30,3.5,-0.6]]);
        parts.push({ mesh: hull.build(), tex: T.hullNavy, flatColor: [0.10,0.24,0.38], rough: 0.52, metal: 0.3 });
        const white = this._makeBuilder();
        // 4 iconic Moss spherical LNG tanks + aft bridge!
        for (const tz of [-11.5, -5.8, -0.1, 5.6]) white.addSphere(0, 3.85, tz, 2.72, 18, 12);
        white.addBox(0, 6.4, 12.6, 6.4, 7.6, 4.6); white.addBox(0, 10.6, 12.2, 8.8, 1.35, 2.8);
        parts.push({ mesh: white.build(), tex: T.white, flatColor: [0.92,0.93,0.94], rough: 0.38, metal: 0.15 });
        const metal = this._makeBuilder();
        metal.addBox(0, 6.72, -3.0, 0.9, 0.2, 22.0); // top tank catwalk
        metal.addCylinder(0, 13.1, 12.2, 0.22, 0.12, 4.0, 10, 'y');
        metal.addCylinder(-1.2, 10.2, 15.3, 0.72, 0.60, 4.2, 10, 'y'); metal.addCylinder(1.2, 10.2, 15.3, 0.72, 0.60, 4.2, 10, 'y');
        parts.push({ mesh: metal.build(), tex: T.metal, flatColor: [0.36,0.42,0.48], rough: 0.45, metal: 0.68 });
        const win = this._makeBuilder();
        win.addBox(0,10.7,10.75,8.2,0.68,0.1); win.addBox(0,10.7,13.65,5.6,0.68,0.1); win.addBox(0,7.0,10.25,4.8,0.55,0.1);
        parts.push({ mesh: win.build(), tex: T.white, flatColor: [0.42,0.72,0.92], rough: 0.15, metal: 0.2, nightEmissive: [1.0,0.80,0.42], nightEmissiveStrength: 2.1 });
        models.lng = { parts, lights: { deckL: [-3.3,10.2,10.9], deckR: [3.3,10.2,10.9], mast: [0,15.2,12.2], port: [-4.4,10.8,12.2], stbd: [4.4,10.8,12.2] }, wakeZ: 17.2, bowZ: -14.2, sternZ: 14.2 };
      }

      // 8) COASTAL FREIGHTER ("MEDITERRANEA" — Cargo Côtier!)
      {
        const parts = [];
        const hull = this._makeBuilder();
        hull.addHullStations([[9.0,2.45,2.1,1.75,-1.0],[4.2,2.65,2.35,1.75,-1.1],[-5.5,2.6,2.25,1.85,-1.1],[-9.2,0.28,0.16,2.4,-0.35]]);
        parts.push({ mesh: hull.build(), tex: T.hullNavy, flatColor: [0.14,0.28,0.40], rough: 0.58, metal: 0.25 });
        const white = this._makeBuilder();
        white.addBox(0,3.8,6.0,4.2,3.6,3.4); white.addBox(0,6.0,5.8,5.0,1.2,2.4);
        parts.push({ mesh: white.build(), tex: T.white, flatColor: [0.91,0.91,0.89], rough: 0.5, metal: 0.1 });
        const hatch = this._makeBuilder();
        hatch.addBox(0,2.25,-3.6,3.6,0.95,4.2); hatch.addBox(0,2.25,1.2,3.6,0.95,4.2);
        parts.push({ mesh: hatch.build(), tex: T.hullRed, flatColor: [0.68,0.24,0.18], rough: 0.62, metal: 0.2 });
        const metal = this._makeBuilder();
        metal.addCylinder(0,3.8,-1.2,0.34,0.28,3.6,10,'y'); metal.addStrut(0,5.2,-1.2,0,7.4,-4.4,0.14,6);
        metal.addCylinder(0,7.8,5.8,0.14,0.08,3.0,8,'y'); metal.addCylinder(0,6.4,7.4,0.68,0.56,2.4,10,'y');
        parts.push({ mesh: metal.build(), tex: T.metal, flatColor: [0.34,0.38,0.42], rough: 0.48, metal: 0.65 });
        const win = this._makeBuilder();
        win.addBox(0,6.1,4.55,4.4,0.66,0.1); win.addBox(0,6.1,7.05,3.4,0.62,0.1);
        parts.push({ mesh: win.build(), tex: T.white, flatColor: [0.42,0.68,0.88], rough: 0.15, metal: 0.2, nightEmissive: [1.0,0.78,0.38], nightEmissiveStrength: 1.9 });
        models.coaster = { parts, lights: { deckL: [-1.8,5.6,4.2], deckR: [1.8,5.6,4.2], mast: [0,9.5,5.8], port: [-2.5,6.1,5.8], stbd: [2.5,6.1,5.8] }, wakeZ: 9.0, bowZ: -7.4, sternZ: 7.4 };
      }

      // 9) FEEDER CONTAINER SHIP ("ATLAS FEEDER" — Mid-size Fast Container Ship!)
      {
        const parts = [];
        const hull = this._makeBuilder();
        hull.addHullStations([[11.8,2.9,2.5,2.1,-1.2],[5.8,3.15,2.8,2.1,-1.25],[-7.5,3.1,2.7,2.2,-1.25],[-12.0,0.30,0.20,2.9,-0.45]]);
        parts.push({ mesh: hull.build(), tex: T.hullRed, flatColor: [0.64,0.20,0.15], rough: 0.56, metal: 0.28 });
        const cOrg = this._makeBuilder(), cTeal = this._makeBuilder();
        const bays = [-7.8, -4.2, -0.6, 3.0];
        bays.forEach((bz, bi) => {
          for (let col = -1; col <= 1; col++) {
            for (let tier = 0; tier < 2; tier++) {
              ((bi + col + tier) % 2 === 0 ? cOrg : cTeal).addBox(col * 1.62, 2.75 + tier * 1.15, bz, 1.54, 1.08, 3.15);
            }
          }
        });
        parts.push({ mesh: cOrg.build(), tex: T.container, tint: [0.94,0.54,0.16], flatColor: [0.92,0.52,0.16], rough: 0.55, metal: 0.3 });
        parts.push({ mesh: cTeal.build(), tex: T.container, tint: [0.18,0.68,0.72], flatColor: [0.18,0.68,0.72], rough: 0.55, metal: 0.3 });
        const bridge = this._makeBuilder();
        bridge.addBox(0,5.2,7.8,5.0,5.6,3.6); bridge.addBox(0,8.4,7.6,7.0,1.2,2.4);
        parts.push({ mesh: bridge.build(), tex: T.white, flatColor: [0.92,0.92,0.90], rough: 0.48, metal: 0.1 });
        const metal = this._makeBuilder();
        metal.addCylinder(0,10.6,7.6,0.18,0.10,3.2,10,'y'); metal.addCylinder(0,7.8,10.2,0.85,0.70,3.2,10,'y');
        parts.push({ mesh: metal.build(), tex: T.metal, flatColor: [0.28,0.32,0.36], rough: 0.45, metal: 0.65 });
        const win = this._makeBuilder();
        win.addBox(0,8.5,6.35,6.4,0.66,0.1); win.addBox(0,8.5,8.85,4.4,0.62,0.1);
        parts.push({ mesh: win.build(), tex: T.white, flatColor: [0.42,0.70,0.90], rough: 0.15, metal: 0.2, nightEmissive: [1.0,0.78,0.38], nightEmissiveStrength: 2.0 });
        models.feeder = { parts, lights: { deckL: [-2.8,8.0,6.5], deckR: [2.8,8.0,6.5], mast: [0,12.4,7.6], port: [-3.5,8.5,7.6], stbd: [3.5,8.5,7.6] }, wakeZ: 11.8, bowZ: -9.8, sternZ: 9.8 };
      }

      return models;
    }

    // Authentic Per-Port 3D Waterfront Architecture & Iconic Real-World Landmarks!
    _buildHarborParts(style = 'container') {
      const T = this.textures, parts = [], extraHalos = [];

      // 1) Shared Navigational Basin Geometry (exact match to collision boxes!)
      const stone = this._makeBuilder();
      stone.addBox(-46, 1.1, -6, 16, 5.4, 98);    // West Main Quay (inner face X = -38)
      stone.addBox(  0, 1.1, -58, 108, 5.4, 14);  // North Quay (inner face Z = -51)
      stone.addBox( 44, 1.1, -6, 12, 5.4, 96);    // East Breakwater (Digue du Large / Jetée)
      stone.addBox(-34, 1.1, 41, 24, 5.4, 8);     // SW Pierhead Arm
      stone.addBox( 34, 1.1, 41, 24, 5.4, 8);     // SE Pierhead Arm
      parts.push({ mesh: stone.build(), tex: T.quay, flatColor: [0.46,0.48,0.50], rough: 0.84, metal: 0.05 });

      // Quay Fenders
      const wood = this._makeBuilder();
      wood.addBox(-37.7, 2.3, -6, 0.7, 1.6, 54);
      for (const fz of [-28, -18, -8, 2, 12, 22]) wood.addBox(-37.7, 1.3, fz, 0.65, 3.2, 0.8);
      parts.push({ mesh: wood.build(), tex: T.wood, flatColor: [0.56,0.40,0.22], rough: 0.78, metal: 0.06 });

      // Iron Mooring Bollards, Streetlamp Poles & Pierhead Entrance Towers
      const iron = this._makeBuilder();
      for (const bz of [-30, -20, -10, 0, 10, 20]) {
        iron.addCylinder(-39.0, 4.2, bz, 0.42, 0.34, 1.0, 10, 'y');
        iron.addCylinder(-39.0, 4.7, bz, 0.55, 0.55, 0.20, 10, 'y');
      }
      for (const [lx, lz] of [[-40, -26], [-40, -4], [-40, 18], [-18, -53], [16, -53]]) {
        iron.addCylinder(lx, 7.8, lz, 0.16, 0.11, 8.2, 8, 'y');
        iron.addBox(lx + (lx < -30 ? 0.9 : 0), 11.8, lz + (lz < -45 ? 0.9 : 0), 1.8, 0.2, 0.35);
      }
      iron.addCylinder(-22.5, 6.2, 41, 1.1, 0.85, 5.2, 12, 'y');
      iron.addCylinder( 22.5, 6.2, 41, 1.1, 0.85, 5.2, 12, 'y');
      parts.push({ mesh: iron.build(), tex: T.metal, flatColor: [0.24,0.28,0.32], rough: 0.5, metal: 0.65 });

      // Streetlamp Bulbs
      const warm = this._makeBuilder();
      for (const [lx, lz] of [[-39.0, -26], [-39.0, -4], [-39.0, 18], [-18, -52.2], [16, -52.2]]) warm.addBox(lx, 11.55, lz, 0.72, 0.36, 0.72);

      // Emerald Mooring Berth Strip (Z = -32..+20 on West Quay edge!)
      const berth = this._makeBuilder();
      berth.addBox(-37.5, 3.9, -6, 0.55, 0.26, 52.0);
      berth.addCylinder(-38.6, 5.4, -30, 0.34, 0.34, 0.7, 10, 'y');
      berth.addCylinder(-38.6, 5.4,  18, 0.34, 0.34, 0.7, 10, 'y');
      parts.push({ mesh: berth.build(), tex: T.white, flatColor: [0.16,0.96,0.58], rough: 0.1, metal: 0, nightEmissive: [0.16,1.0,0.56], nightEmissiveStrength: 3.6 });

      // Pierhead Entrance Beacons (Red Port / Green Starboard)
      const pRed = this._makeBuilder(); pRed.addCylinder(-22.5, 9.4, 41, 0.58, 0.58, 1.1, 12, 'y');
      parts.push({ mesh: pRed.build(), tex: T.white, flatColor: [1,0.2,0.16], rough: 0.1, metal: 0, nightEmissive: [1.0,0.16,0.12], nightEmissiveStrength: 4.5 });
      const pGrn = this._makeBuilder(); pGrn.addCylinder(22.5, 9.4, 41, 0.58, 0.58, 1.1, 12, 'y');
      parts.push({ mesh: pGrn.build(), tex: T.white, flatColor: [0.16,1,0.44], rough: 0.1, metal: 0, nightEmissive: [0.14,1.0,0.46], nightEmissiveStrength: 4.5 });

      // =====================================================================
      // 2) PORT-SPECIFIC REAL-WORLD LANDMARKS & TERMINALS
      // =====================================================================
      if (style === 'alger') {
        // PORT D'ALGER : Terraced White Casbah + Gare Maritime + Makam Echahid (3-palm monument) + Yellow Cranes!
        const hill = this._makeBuilder();
        hill.addBox(-72, 9, -20, 42, 18, 110);
        hill.addBox(-10, 11, -86, 150, 22, 46);
        hill.addBox( 22, 24, -108, 70, 26, 36); // Heights of El Madania for Makam Echahid
        parts.push({ mesh: hill.build(), tex: T.rock, tint: [0.78,0.74,0.66], flatColor: [0.46,0.43,0.38], rough: 0.88, metal: 0.02 });

        // Whitewashed Gare Maritime + Iconic Stepped White Casbah Amphitheater!
        const casbah = this._makeBuilder();
        // Gare Maritime d'Alger waterfront hall (long arched cream terminal)
        casbah.addBox(-47, 7.2, -12, 9.5, 6.8, 36);
        casbah.addBox(-47, 11.4, -12, 6.0, 2.2, 12);
        // White Mediterranean arcades along North Boulevard (Front de Mer)
        for (let bx = -36; bx <= 34; bx += 14) casbah.addBox(bx, 8.2, -62, 12.2, 8.8, 9.5);
        // Terraced Casbah tiers climbing up the hillside behind the port!
        for (let tier = 0; tier < 3; tier++) {
          const yBase = 16 + tier * 7.2, zPos = -76 - tier * 11;
          for (let bx = -44; bx <= 38; bx += 11) {
            const h = 5.5 + ((Math.abs(bx) + tier * 3) % 4);
            casbah.addBox(bx + (tier % 2) * 3, yBase + h * 0.5, zPos, 8.5, h, 8.0);
            warm.addBox(bx + (tier % 2) * 3, yBase + h * 0.55, zPos + 4.15, 2.4, 1.3, 0.2);
          }
          // West hillside Casbah houses
          for (let bz = -42; bz <= 24; bz += 13) {
            const h = 5.2 + ((Math.abs(bz) + tier * 2) % 4);
            casbah.addBox(-60 - tier * 9, 14 + tier * 6.5 + h * 0.5, bz, 8.0, h, 9.2);
            warm.addBox(-55.8 - tier * 9, 14 + tier * 6.5 + h * 0.55, bz, 0.2, 1.3, 2.6);
          }
        }
        // Iconic MAKAM ECHAHID (Mémorial du Martyr — 3 sweeping palm leaves meeting high above Algiers!)
        const mx = 18, my = 36, mz = -102;
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2 + 0.35;
          const bx = mx + Math.cos(a) * 10.5, bz = mz + Math.sin(a) * 10.5;
          casbah.addStrut(bx, my, bz, mx + Math.cos(a) * 2.2, my + 24, mz + Math.sin(a) * 2.2, 1.35, 8);
          casbah.addStrut(mx + Math.cos(a) * 2.2, my + 24, mz + Math.sin(a) * 2.2, mx, my + 32, mz, 0.95, 8);
        }
        // Lit windows along Gare Maritime & Front de Mer
        for (const wz of [-24, -16, -8, 0]) warm.addBox(-42.1, 7.2, wz, 0.22, 2.4, 4.0);
        for (const wx of [-30, -16, -2, 12, 26]) warm.addBox(wx, 8.8, -57.1, 4.2, 2.1, 0.22);
        parts.push({ mesh: casbah.build(), tex: T.white, tint: [1.0,0.97,0.90], flatColor: [0.92,0.90,0.84], rough: 0.65, metal: 0.04 });

        // Makam Echahid illuminated central lantern & summit glow
        const memGlow = this._makeBuilder(); memGlow.addCylinder(mx, my + 24, mz, 2.0, 1.6, 5.5, 12, 'y');
        parts.push({ mesh: memGlow.build(), tex: T.white, flatColor: [1,0.94,0.75], rough: 0.1, metal: 0, nightEmissive: [1.0,0.90,0.62], nightEmissiveStrength: 3.6 });
        extraHalos.push({ pos: [mx, my + 26, mz], size: 14.0, col: [1.0,0.90,0.62], inten: 1.15 });

        // Algiers Yellow/Amber Port Cranes
        const cranes = this._makeBuilder();
        for (const cz of [-18, 12]) {
          cranes.addBox(-41.5, 11, cz - 3, 1.0, 14.5, 1.0); cranes.addBox(-41.5, 11, cz + 3, 1.0, 14.5, 1.0);
          cranes.addBox(-48.5, 11, cz - 3, 1.0, 14.5, 1.0); cranes.addBox(-48.5, 11, cz + 3, 1.0, 14.5, 1.0);
          cranes.addBox(-40.5, 18.0, cz, 23.0, 1.3, 2.0);
          cranes.addStrut(-41.5, 22.5, cz, -29.5, 18.3, cz, 0.2, 6);
        }
        parts.push({ mesh: cranes.build(), tex: T.orange, tint: [1.08,0.84,0.34], flatColor: [0.92,0.72,0.22], rough: 0.5, metal: 0.45 });

      } else if (style === 'marseille') {
        // PORT DE MARSEILLE : Docks de la Joliette (ochre), MuCEM dark cube, Tour CMA CGM (blue glass skyscraper), Notre-Dame de la Garde on limestone hill!
        const hill = this._makeBuilder();
        hill.addRockCluster(3.1, 46, 26, 32, 16, 10); // Colline de la Garde
        parts.push({ mesh: hill.build(), tex: T.rock, tint: [0.88,0.84,0.76], flatColor: [0.58,0.56,0.50], rough: 0.85, metal: 0.02, offset: [22, 4, -104] });

        // Warm Provençal Ochre Docks de la Joliette along the West Quay!
        const docks = this._makeBuilder();
        docks.addBox(-49, 8.5, -14, 11, 9.6, 44);
        docks.addBox(-14, 7.6, -61, 30, 8.0, 10);
        for (const wz of [-30, -22, -14, -6, 2]) warm.addBox(-43.4, 8.5, wz, 0.22, 2.4, 3.8);
        for (const wx of [-24, -16, -8, 0]) warm.addBox(wx, 7.8, -55.9, 3.4, 2.0, 0.22);
        parts.push({ mesh: docks.build(), tex: T.white, tint: [0.96,0.82,0.62], flatColor: [0.84,0.68,0.48], rough: 0.70, metal: 0.04 });

        // Iconic MuCEM Dark Lattice Waterfront Pavilion near the south-north pier!
        const mucem = this._makeBuilder();
        mucem.addBox(24, 7.5, -59, 15, 7.6, 14);
        parts.push({ mesh: mucem.build(), tex: T.metal, tint: [0.55,0.62,0.70], flatColor: [0.22,0.26,0.30], rough: 0.45, metal: 0.65 });
        warm.addBox(24, 7.2, -51.9, 11.5, 4.2, 0.2);

        // Towering Blue-Glass TOUR CMA CGM rising behind La Joliette!
        const cma = this._makeBuilder();
        cma.addBox(-52, 27, -56, 13, 46, 11);
        cma.addBox(-52, 51, -56, 10, 4, 8);
        parts.push({ mesh: cma.build(), tex: T.hullNavy, tint: [0.75,1.15,1.55], flatColor: [0.16,0.34,0.52], rough: 0.22, metal: 0.72 });
        const cmaLit = this._makeBuilder();
        for (let ty = 12; ty <= 46; ty += 5.5) cmaLit.addBox(-45.4, ty, -56, 0.2, 1.4, 8.6);
        for (let ty = 12; ty <= 46; ty += 5.5) cmaLit.addBox(-52, ty, -50.4, 9.6, 1.4, 0.2);
        parts.push({ mesh: cmaLit.build(), tex: T.white, flatColor: [0.65,0.88,1.0], rough: 0.1, metal: 0, nightEmissive: [0.55,0.84,1.0], nightEmissiveStrength: 2.2 });
        extraHalos.push({ pos: [-52, 53.5, -56], size: 7.5, col: [0.55,0.85,1.0], inten: 1.0 });

        // NOTRE-DAME DE LA GARDE (La Bonne Mère) perched atop the limestone hill!
        const ndg = this._makeBuilder();
        ndg.addBox(22, 30, -102, 12, 7.5, 16);
        ndg.addBox(22, 40, -96, 5.2, 14.5, 5.2); // Bell tower
        ndg.addCylinder(22, 49.5, -96, 1.2, 0.4, 5.0, 10, 'y'); // Golden statue pedestal & spire
        parts.push({ mesh: ndg.build(), tex: T.white, tint: [1.0,0.96,0.86], flatColor: [0.94,0.90,0.80], rough: 0.55, metal: 0.06 });
        const ndgGold = this._makeBuilder(); ndgGold.addCylinder(22, 53.5, -96, 0.9, 0.2, 3.8, 10, 'y');
        parts.push({ mesh: ndgGold.build(), tex: T.white, flatColor: [1,0.86,0.38], rough: 0.1, metal: 0.5, nightEmissive: [1.0,0.84,0.36], nightEmissiveStrength: 4.2 });
        extraHalos.push({ pos: [22, 53.8, -96], size: 12.0, col: [1.0,0.86,0.42], inten: 1.3 });

        // Marseille Container Cranes
        const cranes = this._makeBuilder();
        for (const cz of [-22, 10]) {
          cranes.addBox(-41.5, 11.5, cz - 3.5, 1.1, 15.5, 1.1); cranes.addBox(-41.5, 11.5, cz + 3.5, 1.1, 15.5, 1.1);
          cranes.addBox(-41.0, 18.8, cz, 24.0, 1.4, 2.2);
          cranes.addStrut(-41.5, 23.5, cz, -29.0, 19.2, cz, 0.22, 6);
        }
        parts.push({ mesh: cranes.build(), tex: T.hullRed, flatColor: [0.82,0.22,0.18], rough: 0.5, metal: 0.45 });

      } else if (style === 'gibraltar') {
        // GIBRALTAR : The Towering Sheer Rock of Gibraltar looming right behind the port!
        const rock = this._makeBuilder();
        rock.addBox(8, 30, -96, 92, 62, 46);
        rock.addBox(22, 48, -92, 54, 42, 34);
        rock.addBox(-24, 22, -88, 38, 44, 34);
        parts.push({ mesh: rock.build(), tex: T.rock, tint: [0.82,0.80,0.75], flatColor: [0.48,0.47,0.44], rough: 0.90, metal: 0.02 });
        extraHalos.push({ pos: [22, 70, -92], size: 7.0, col: [1.0,0.22,0.18], inten: 1.1 });

        const bldg = this._makeBuilder();
        bldg.addBox(-49, 7.2, -14, 10, 7.0, 28); bldg.addBox(-16, 6.8, -61, 22, 6.6, 9);
        for (const wz of [-22, -14, -6]) warm.addBox(-43.9, 7.4, wz, 0.22, 2.2, 3.2);
        for (const wx of [-22, -14, -6]) warm.addBox(wx, 7.2, -56.4, 3.0, 2.0, 0.22);
        parts.push({ mesh: bldg.build(), tex: T.white, flatColor: [0.88,0.87,0.84], rough: 0.65, metal: 0.05 });

      } else if (style === 'oil') {
        // DUBAÏ · JEBEL ALI : Giant Petrochemical Tank Farm + Refinery Flare Tower + Skyline Towers!
        const tanks = this._makeBuilder();
        for (const tx of [-28, -12, 4, 20]) tanks.addCylinder(tx, 8.8, -62, 6.4, 6.4, 10.5, 18, 'y');
        tanks.addSphere(-48, 9.2, -22, 5.2, 16, 12); tanks.addSphere(-48, 9.2, -8, 5.2, 16, 12);
        parts.push({ mesh: tanks.build(), tex: T.white, flatColor: [0.92,0.92,0.90], rough: 0.42, metal: 0.22 });

        // Oil Loading Arms & Refinery Flare Stack!
        const pipe = this._makeBuilder();
        pipe.addBox(-41.5, 6.2, -4, 3.2, 5.2, 16);
        pipe.addCylinder(34, 22, -62, 0.9, 0.45, 36, 10, 'y'); // Tall refinery flare stack!
        parts.push({ mesh: pipe.build(), tex: T.metal, flatColor: [0.46,0.50,0.54], rough: 0.45, metal: 0.72 });
        const flame = this._makeBuilder(); flame.addCylinder(34, 41.5, -62, 1.4, 0.2, 4.2, 10, 'y');
        parts.push({ mesh: flame.build(), tex: T.orange, flatColor: [1,0.62,0.18], rough: 0.1, metal: 0, nightEmissive: [1.0,0.55,0.14], nightEmissiveStrength: 5.5 });
        extraHalos.push({ pos: [34, 42.5, -62], size: 15.0, col: [1.0,0.58,0.16], inten: 1.5 });

        // Gleaming Dubai Skyline Towers behind the port
        const sky = this._makeBuilder();
        sky.addBox(-24, 28, -98, 12, 52, 12); sky.addBox(4, 38, -104, 14, 72, 14); sky.addBox(28, 24, -96, 11, 44, 11);
        parts.push({ mesh: sky.build(), tex: T.hullNavy, tint: [0.9,1.15,1.4], flatColor: [0.24,0.34,0.44], rough: 0.25, metal: 0.7 });
        for (let ty = 16; ty <= 66; ty += 8) warm.addBox(4, ty, -96.8, 10, 1.6, 0.2);

      } else if (style === 'bulk') {
        // SANTOS : Tall Cylindrical Bulk Grain Silos + Overhead Conveyor + Bulk Loader Cranes!
        const silos = this._makeBuilder();
        for (const sz of [-26, -18, -10, -2, 6]) silos.addCylinder(-48, 12.5, sz, 3.6, 3.6, 18.0, 14, 'y');
        silos.addBox(-48, 22.0, -10, 6.2, 2.2, 38); // Overhead conveyor headhouse
        silos.addBox(-14, 7.2, -61, 24, 7.2, 10);
        for (const wx of [-20, -12, -4]) warm.addBox(wx, 7.2, -55.9, 3.2, 2.0, 0.22);
        parts.push({ mesh: silos.build(), tex: T.white, tint: [0.92,0.90,0.84], flatColor: [0.82,0.80,0.74], rough: 0.74, metal: 0.05 });
        const cranes = this._makeBuilder();
        for (const cz of [-16, 8]) {
          cranes.addBox(-41.5, 11.5, cz, 2.2, 15, 2.8);
          cranes.addStrut(-41.5, 17, cz, -28, 14, cz, 0.45, 6);
        }
        parts.push({ mesh: cranes.build(), tex: T.orange, flatColor: [0.88,0.42,0.14], rough: 0.52, metal: 0.45 });

      } else if (style === 'sydney') {
        // SYDNEY : White Sculptural Opera House Sails + Arched Harbour Bridge!
        const opera = this._makeBuilder();
        opera.addBox(12, 5.2, -60, 34, 3.0, 16); // Bennelong Point podium
        for (const [sx, sh, sw] of [[2, 14, 7], [10, 19, 8.5], [19, 15, 7.5], [26, 11, 6]]) {
          opera.addCylinder(sx, 6.5 + sh * 0.5, -60, sw * 0.55, 0.35, sh, 10, 'y');
        }
        parts.push({ mesh: opera.build(), tex: T.white, tint: [1.0,0.99,0.94], flatColor: [0.96,0.95,0.90], rough: 0.42, metal: 0.08 });
        extraHalos.push({ pos: [11, 20, -60], size: 14.0, col: [1.0,0.94,0.78], inten: 1.05 });

        const bridge = this._makeBuilder();
        bridge.addBox(-46, 20, -92, 7, 36, 9); bridge.addBox(46, 20, -92, 7, 36, 9); // Stone pylons
        bridge.addBox(0, 18, -92, 92, 2.2, 6); // Road deck
        for (let i = -4; i <= 4; i++) {
          const x1 = i * 10, x2 = (i + 1) * 10;
          const y1 = 19 + Math.cos((i / 4.5) * Math.PI * 0.5) * 26;
          const y2 = 19 + Math.cos(((i + 1) / 4.5) * Math.PI * 0.5) * 26;
          if (i < 4) bridge.addStrut(x1, y1, -92, x2, y2, -92, 1.1, 6);
          bridge.addStrut(x1, 18, -92, x1, y1, -92, 0.35, 5);
        }
        parts.push({ mesh: bridge.build(), tex: T.metal, flatColor: [0.34,0.38,0.42], rough: 0.55, metal: 0.65 });
        extraHalos.push({ pos: [0, 46, -92], size: 8.0, col: [1.0,0.22,0.18], inten: 1.1 });

        const bldg = this._makeBuilder(); bldg.addBox(-49, 7.6, -12, 10, 7.6, 30);
        for (const wz of [-22, -12, -2]) warm.addBox(-43.9, 7.8, wz, 0.22, 2.2, 3.4);
        parts.push({ mesh: bldg.build(), tex: T.white, flatColor: [0.88,0.88,0.86], rough: 0.62, metal: 0.06 });

      } else if (style === 'capetown') {
        // LE CAP : Iconic Towering Flat-Topped Table Mountain + Waterfront Cranes!
        const mtn = this._makeBuilder();
        mtn.addBox(4, 30, -104, 128, 56, 38); // Sheer flat plateau of Table Mountain!
        mtn.addBox(-52, 22, -98, 44, 42, 32); // Signal Hill / Lion's Head flank
        mtn.addBox(56, 26, -100, 38, 48, 34); // Devil's Peak flank
        parts.push({ mesh: mtn.build(), tex: T.rock, tint: [0.76,0.74,0.70], flatColor: [0.46,0.45,0.43], rough: 0.90, metal: 0.02 });
        const bldg = this._makeBuilder();
        bldg.addBox(-49, 7.4, -12, 10, 7.2, 30); bldg.addBox(-12, 6.8, -61, 28, 6.6, 9);
        for (const wz of [-22, -12, -2]) warm.addBox(-43.9, 7.4, wz, 0.22, 2.2, 3.2);
        for (const wx of [-22, -12, -2]) warm.addBox(wx, 7.2, -56.4, 3.2, 2.0, 0.22);
        parts.push({ mesh: bldg.build(), tex: T.white, flatColor: [0.90,0.88,0.84], rough: 0.65, metal: 0.06 });
        const cranes = this._makeBuilder();
        for (const cz of [-18, 10]) {
          cranes.addBox(-41.5, 11.5, cz - 3.5, 1.1, 15.5, 1.1); cranes.addBox(-41.5, 11.5, cz + 3.5, 1.1, 15.5, 1.1);
          cranes.addBox(-41.0, 18.8, cz, 24.0, 1.4, 2.2);
        }
        parts.push({ mesh: cranes.build(), tex: T.orange, flatColor: [0.88,0.40,0.14], rough: 0.5, metal: 0.45 });

      } else if (style === 'singapore') {
        // SINGAPOUR : Iconic Marina Bay Sands (3 Towers + Sweeping SkyPark Boat Roof) + Container Hub!
        const mbs = this._makeBuilder();
        for (const tx of [-14, 4, 22]) mbs.addBox(tx, 27, -92, 9.5, 50, 9.5);
        mbs.addBox(6, 53.5, -92, 56, 3.4, 11.5); // Iconic SkyPark roof spanning all 3 towers!
        parts.push({ mesh: mbs.build(), tex: T.hullNavy, tint: [0.85,1.15,1.45], flatColor: [0.22,0.34,0.46], rough: 0.25, metal: 0.72 });
        const mbsLit = this._makeBuilder();
        for (const tx of [-14, 4, 22]) for (let ty = 12; ty <= 46; ty += 6.5) mbsLit.addBox(tx, ty, -87.1, 7.2, 1.4, 0.2);
        mbsLit.addBox(6, 55.4, -86.2, 52, 1.2, 0.2);
        parts.push({ mesh: mbsLit.build(), tex: T.white, flatColor: [1,0.92,0.68], rough: 0.1, metal: 0, nightEmissive: [1.0,0.88,0.58], nightEmissiveStrength: 2.8 });
        extraHalos.push({ pos: [6, 56, -90], size: 15.0, col: [1.0,0.90,0.60], inten: 1.15 });

        const cranes = this._makeBuilder();
        for (const cz of [-22, 6]) {
          cranes.addBox(-41.5, 11.5, cz - 3.5, 1.1, 15.5, 1.1); cranes.addBox(-41.5, 11.5, cz + 3.5, 1.1, 15.5, 1.1);
          cranes.addBox(-41.0, 18.8, cz, 26.0, 1.4, 2.2);
          cranes.addStrut(-41.5, 23.5, cz, -29.0, 19.2, cz, 0.22, 6);
        }
        parts.push({ mesh: cranes.build(), tex: T.orange, flatColor: [0.88,0.34,0.14], rough: 0.5, metal: 0.45 });

      } else if (style === 'shanghai') {
        // SHANGHAI / TOKYO / HONG KONG : Oriental Pearl Tower + Illuminated Futuristic Skyline + Mega Cranes!
        const sky = this._makeBuilder();
        sky.addBox(-24, 30, -96, 12, 56, 12); sky.addBox(26, 36, -100, 13, 68, 13);
        sky.addCylinder(2, 26, -94, 2.6, 1.4, 48, 12, 'y'); // Pearl Tower shaft
        parts.push({ mesh: sky.build(), tex: T.hullNavy, tint: [0.85,1.05,1.35], flatColor: [0.22,0.30,0.42], rough: 0.26, metal: 0.72 });
        const pearl = this._makeBuilder();
        pearl.addSphere(2, 22, -94, 5.2, 14, 10); pearl.addSphere(2, 42, -94, 3.8, 14, 10);
        pearl.addCylinder(2, 54, -94, 0.6, 0.12, 16, 8, 'y');
        parts.push({ mesh: pearl.build(), tex: T.white, flatColor: [1,0.55,0.75], rough: 0.15, metal: 0.2, nightEmissive: [1.0,0.42,0.68], nightEmissiveStrength: 3.4 });
        extraHalos.push({ pos: [2, 42, -94], size: 14.0, col: [1.0,0.45,0.72], inten: 1.25 });
        for (let ty = 14; ty <= 56; ty += 7) { warm.addBox(-24, ty, -89.8, 9, 1.5, 0.2); warm.addBox(26, ty, -93.3, 9.5, 1.5, 0.2); }

        const cranes = this._makeBuilder();
        for (const cz of [-22, 8]) {
          cranes.addBox(-41.5, 11.5, cz - 3.5, 1.1, 15.5, 1.1); cranes.addBox(-41.5, 11.5, cz + 3.5, 1.1, 15.5, 1.1);
          cranes.addBox(-41.0, 18.8, cz, 26.0, 1.4, 2.2);
          cranes.addStrut(-41.5, 23.5, cz, -29.0, 19.2, cz, 0.22, 6);
        }
        parts.push({ mesh: cranes.build(), tex: T.hullRed, flatColor: [0.84,0.22,0.18], rough: 0.5, metal: 0.45 });

      } else if (style === 'newyork') {
        // NEW YORK / MIAMI / LOS ANGELES : Towering Manhattan Skyline + Illuminated One WTC Spire + STS Cranes!
        const sky = this._makeBuilder();
        sky.addBox(-34, 24, -96, 12, 44, 12); sky.addBox(-16, 32, -98, 12, 60, 12);
        sky.addBox(4, 38, -100, 13, 72, 13); // One WTC
        sky.addBox(24, 28, -96, 12, 52, 12); sky.addBox(42, 20, -94, 11, 36, 11);
        sky.addCylinder(4, 80, -100, 0.9, 0.15, 14, 8, 'y'); // Spire
        parts.push({ mesh: sky.build(), tex: T.hullNavy, tint: [0.78,1.10,1.42], flatColor: [0.20,0.32,0.44], rough: 0.24, metal: 0.72 });
        const nyLit = this._makeBuilder();
        for (const [bx, h] of [[-34,38],[-16,54],[4,66],[24,46]]) {
          for (let ty = 12; ty <= h; ty += 6.5) nyLit.addBox(bx, ty, -89.8, 9.0, 1.4, 0.2);
        }
        parts.push({ mesh: nyLit.build(), tex: T.white, flatColor: [0.85,0.92,1.0], rough: 0.1, metal: 0, nightEmissive: [0.76,0.88,1.0], nightEmissiveStrength: 2.2 });
        extraHalos.push({ pos: [4, 86, -100], size: 12.0, col: [0.72,0.90,1.0], inten: 1.35 });

        const cranes = this._makeBuilder();
        for (const cz of [-22, 8]) {
          cranes.addBox(-41.5, 11.5, cz - 3.5, 1.1, 15.5, 1.1); cranes.addBox(-41.5, 11.5, cz + 3.5, 1.1, 15.5, 1.1);
          cranes.addBox(-41.0, 18.8, cz, 26.0, 1.4, 2.2);
        }
        parts.push({ mesh: cranes.build(), tex: T.orange, flatColor: [0.88,0.38,0.14], rough: 0.5, metal: 0.45 });

      } else if (style === 'med') {
        // BARCELONE / GÊNES / LE PIRÉE : Warm Ochre Mediterranean Waterfront + Modern Sail Tower + Hills!
        const bldg = this._makeBuilder();
        bldg.addBox(-49, 8.2, -12, 10, 8.8, 36); bldg.addBox(-14, 7.6, -61, 28, 7.8, 10);
        for (const wz of [-24, -14, -4, 6]) warm.addBox(-43.9, 8.2, wz, 0.22, 2.3, 3.4);
        for (const wx of [-24, -14, -4]) warm.addBox(wx, 7.8, -55.9, 3.4, 2.0, 0.22);
        parts.push({ mesh: bldg.build(), tex: T.white, tint: [1.0,0.88,0.72], flatColor: [0.90,0.76,0.58], rough: 0.68, metal: 0.04 });
        // Iconic Sail-Shaped Glass Hotel (like W Barcelona)
        const sail = this._makeBuilder();
        sail.addBox(24, 24, -64, 15, 40, 6);
        parts.push({ mesh: sail.build(), tex: T.hullNavy, tint: [0.82,1.18,1.50], flatColor: [0.22,0.40,0.56], rough: 0.2, metal: 0.75 });
        for (let ty = 10; ty <= 40; ty += 5.5) warm.addBox(24, ty, -60.8, 11.5, 1.4, 0.2);
        extraHalos.push({ pos: [24, 45, -64], size: 10.0, col: [0.65,0.88,1.0], inten: 1.1 });

      } else if (style === 'brest') {
        // BREST : Authentic Breton Granite Harbor + Slate-Roofed La Criée + Rocky Atlantic Cliffs!
        const bldg = this._makeBuilder();
        bldg.addBox(-49, 7.2, -14, 10, 7.0, 28);
        bldg.addBox(-18, 6.8, -61, 20, 6.6, 9);
        bldg.addBox( 16, 6.4, -61, 16, 5.8, 9);
        for (const wz of [-22, -14, -6]) warm.addBox(-43.9, 7.4, wz, 0.22, 2.2, 3.2);
        for (const wx of [-24, -18, -12, 12, 20]) warm.addBox(wx, 7.2, -56.4, 3.0, 2.0, 0.22);
        parts.push({ mesh: bldg.build(), tex: T.white, flatColor: [0.86,0.86,0.84], rough: 0.68, metal: 0.05 });
        const roofs = this._makeBuilder();
        roofs.addBox(-49, 11.2, -14, 11, 1.2, 29); roofs.addBox(-18, 10.6, -61, 21, 1.2, 10); roofs.addBox(16, 9.8, -61, 17, 1.2, 10);
        parts.push({ mesh: roofs.build(), tex: T.metal, flatColor: [0.22,0.26,0.32], rough: 0.55, metal: 0.4 });

      } else {
        // CONTAINER MEGAHUB (Rotterdam / Singapour / New York / Tokyo / Suez) : Giant STS Cranes + Stacked Container Yards + City Towers!
        const bldg = this._makeBuilder();
        bldg.addBox(-20, 6.8, -61, 20, 6.6, 9); bldg.addBox(16, 6.4, -61, 16, 5.8, 9);
        for (const wx of [-26, -20, -14, 12, 20]) warm.addBox(wx, 7.2, -56.4, 3.0, 2.0, 0.22);
        parts.push({ mesh: bldg.build(), tex: T.white, flatColor: [0.85,0.85,0.82], rough: 0.65, metal: 0.06 });

        // Stacked Container Yards along West Quay!
        const c1 = this._makeBuilder(), c2 = this._makeBuilder();
        for (let iz = -28; iz <= 18; iz += 6.5) {
          c1.addBox(-48, 5.4, iz, 3.0, 2.8, 5.4);
          c2.addBox(-52, 6.8, iz + 2, 3.0, 5.4, 5.4);
        }
        parts.push({ mesh: c1.build(), tex: T.container, tint: [0.86,0.26,0.20], flatColor: [0.82,0.26,0.20], rough: 0.55, metal: 0.3 });
        parts.push({ mesh: c2.build(), tex: T.container, tint: [0.22,0.68,0.65], flatColor: [0.22,0.68,0.65], rough: 0.55, metal: 0.3 });

        // Giant Ship-to-Shore Container Gantry Cranes!
        const cranes = this._makeBuilder();
        for (const cz of [-22, 6]) {
          cranes.addBox(-41.5, 11.5, cz - 3.5, 1.1, 15.5, 1.1); cranes.addBox(-41.5, 11.5, cz + 3.5, 1.1, 15.5, 1.1);
          cranes.addBox(-49.5, 11.5, cz - 3.5, 1.1, 15.5, 1.1); cranes.addBox(-49.5, 11.5, cz + 3.5, 1.1, 15.5, 1.1);
          cranes.addBox(-41.0, 18.8, cz, 26.0, 1.4, 2.2);
          cranes.addStrut(-41.5, 23.5, cz, -29.0, 19.2, cz, 0.22, 6);
          cranes.addStrut(-41.5, 23.5, cz, -52.0, 19.2, cz, 0.22, 6);
          cranes.addBox(-41.5, 21.5, cz, 1.4, 4.5, 7.6);
        }
        parts.push({ mesh: cranes.build(), tex: T.orange, flatColor: [0.86,0.34,0.14], rough: 0.52, metal: 0.45 });
      }

      parts.push({ mesh: warm.build(), tex: T.white, flatColor: [1,0.88,0.55], rough: 0.15, metal: 0, nightEmissive: [1.0,0.78,0.38], nightEmissiveStrength: 3.1 });
      return { parts, extraHalos };
    }

    _buildLighthouseParts() {
      const T = this.textures, parts = [];
      const isl = this._makeBuilder(); isl.addRockCluster(1.2, 22, 6.2, 16, 18, 10); isl.addRockCluster(4.8, 12, 4.4, 10, 12, 8);
      parts.push({ mesh: isl.build(), tex: T.rock, flatColor: [0.35,0.38,0.42], rough: 0.82, metal: 0.05 });
      const tower = this._makeBuilder(); tower.addCylinder(0, 18.2, 0, 4.3, 2.75, 29, 22, 'y');
      parts.push({ mesh: tower.build(), tex: T.lighthouse, flatColor: [0.85,0.22,0.18], rough: 0.68, metal: 0.06 });
      const iron = this._makeBuilder(); iron.addCylinder(0, 32.8, 0, 3.45, 3.45, 0.65, 20, 'y'); iron.addTorus(0, 33.7, 0, 3.35, 0.12, 18, 6, 'xz');
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; iron.addStrut(Math.cos(a) * 2.55, 33, Math.sin(a) * 2.55, Math.cos(a) * 2.55, 36.2, Math.sin(a) * 2.55, 0.12, 5); }
      parts.push({ mesh: iron.build(), tex: T.metal, flatColor: [0.22,0.24,0.26], rough: 0.48, metal: 0.6 });
      const dome = this._makeBuilder(); dome.addCylinder(0, 37.6, 0, 2.95, 0.18, 2.8, 18, 'y'); dome.addBox(-8.6, 9.8, 2.2, 7.6, 0.65, 5.8);
      parts.push({ mesh: dome.build(), tex: T.hullRed, flatColor: [0.76,0.18,0.14], rough: 0.6, metal: 0.1 });
      const cot = this._makeBuilder(); cot.addBox(-8.6, 7.3, 2.2, 7.0, 4.6, 5.2);
      parts.push({ mesh: cot.build(), tex: T.white, flatColor: [0.88,0.88,0.86], rough: 0.65, metal: 0.05 });
      const lant = this._makeBuilder(); lant.addCylinder(0, 34.7, 0, 2.38, 2.38, 3.2, 18, 'y');
      parts.push({ mesh: lant.build(), tex: T.white, flatColor: [1,0.92,0.55], rough: 0.1, metal: 0, nightEmissive: [1.0,0.94,0.72], nightEmissiveStrength: 7.0 });
      const win = this._makeBuilder(); win.addBox(-9.5,7.6,4.85,1.35,1.45,0.15); win.addBox(-7.1,7.6,4.85,1.35,1.45,0.15); win.addBox(0,22,3.55,1.0,1.5,0.25); win.addBox(0,14.5,3.92,1.0,1.5,0.25);
      parts.push({ mesh: win.build(), tex: T.white, flatColor: [0.28,0.36,0.44], rough: 0.2, metal: 0.1, nightEmissive: [1.0,0.76,0.34], nightEmissiveStrength: 3.4 });
      return parts;
    }

    _buildBuoyAsset() {
      const body = this._makeBuilder(), bulb = this._makeBuilder(), simple = this._makeBuilder();
      body.addCylinder(0, 0, 0, 1.35, 1.25, 0.95, 12, 'y');
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25, a2 = ((i + 1) / 4) * Math.PI * 2 + Math.PI * 0.25;
        body.addStrut(Math.cos(a) * 0.92, 0.4, Math.sin(a) * 0.92, Math.cos(a) * 0.3, 3.4, Math.sin(a) * 0.3, 0.08, 5);
        body.addStrut(Math.cos(a) * 0.65, 1.75, Math.sin(a) * 0.65, Math.cos(a2) * 0.65, 1.75, Math.sin(a2) * 0.65, 0.06, 5);
      }
      body.addCylinder(0, 3.5, 0, 0.45, 0.38, 0.24, 10, 'y');
      bulb.addCylinder(0, 3.85, 0, 0.26, 0.24, 0.5, 10, 'y');
      simple.addCylinder(0, 1.5, 0, 1.2, 0.08, 3.4, 8, 'y');
      return { body: body.build(), bulb: bulb.build(), simple: simple.build() };
    }

    _getHarborForStyle(style) {
      const key = style || 'container';
      if (!this.harborCache[key]) this.harborCache[key] = this._buildHarborParts(key);
      return this.harborCache[key];
    }

    _initResources() {
      const gl = this.gl;
      this.textures = this._createTextures();
      this.shipModels = this._buildAllShipModels();
      this.harborCache = {};
      this.activeHarbor = this._getHarborForStyle('marseille');
      this.lighthouseParts = this._buildLighthouseParts();
      this.buoyAsset = this._buildBuoyAsset();

      // Unit box for dynamic 3D mooring ropes
      const rb = this._makeBuilder(); rb.addBox(0, 0, 0, 1, 1, 1); this.unitBox = rb.build();

      // Rocks
      this.rockMeshes = [0, 1, 2].map((i) => {
        const mb = this._makeBuilder(); mb.addRockCluster(2.3 + i * 3.1, 4.8 + i, 3.8 + i * 0.8, 4.4 + i * 0.7, 12, 8); return mb.build();
      });

      // Ocean grid
      {
        const N = 128, pos = [], idx = [];
        for (let iz = 0; iz <= N; iz++) {
          const tz = (iz / N) * 2 - 1, wz = Math.sign(tz) * Math.pow(Math.abs(tz), 1.85) * 420.0;
          for (let ix = 0; ix <= N; ix++) {
            const tx = (ix / N) * 2 - 1, wx = Math.sign(tx) * Math.pow(Math.abs(tx), 1.85) * 420.0;
            pos.push(wx, 0, wz);
          }
        }
        const st = N + 1;
        for (let iz = 0; iz < N; iz++) for (let ix = 0; ix < N; ix++) { const a = iz * st + ix; idx.push(a, a + st, a + st + 1, a, a + st + 1, a + 1); }
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
        const pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
        const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
        gl.bindVertexArray(null);
        this.oceanMesh = { vao, count: idx.length, indexType: gl.UNSIGNED_INT };
      }

      // Volumetric beam
      {
        const mb = this._makeBuilder(), len = 220, r0 = 2.1, r1 = 28, segs = 24;
        for (const dir of [1, -1]) {
          const base = mb.pos.length / 3;
          for (let i = 0; i <= segs; i++) {
            const a = (i / segs) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
            mb.addVertex(ca * r0, sa * r0, dir, ca, sa, 0, i / segs, 0);
            mb.addVertex(ca * r1, sa * r1, dir * len, ca, sa, 0, i / segs, 1);
          }
          for (let i = 0; i < segs; i++) { const k = base + i * 2; mb.addQuad(k, k + 2, k + 3, k + 1); }
        }
        this.beamMesh = mb.build();
      }

      // Rain
      {
        const count = 760, pos = [], meta = [], idx = []; let s = 918273;
        const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
        for (let i = 0; i < count; i++) {
          const ox = (rnd() * 2 - 1) * 36, oy = rnd() * 28, oz = (rnd() * 2 - 1) * 40, seed = rnd(), base = i * 4;
          for (const [cu, cv] of [[-1,0],[1,0],[1,1],[-1,1]]) { pos.push(ox, oy, oz); meta.push(seed, 0.6 + rnd() * 0.7, cu, cv); }
          idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
        const b0 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b0); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
        const b1 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b1); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(meta), gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
        const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
        gl.bindVertexArray(null);
        this.rainMesh = { vao, count: idx.length };
      }

      // Quad
      {
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
        const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
        this.quadVAO = vao;
      }

      // Shaders
      this.skyProg = this._program(
        `#version 300 es\nlayout(location=0) in vec2 aPos; out vec2 vUv; void main(){vUv=aPos*0.5+0.5; gl_Position=vec4(aPos,0.999,1.0);}`,
        `#version 300 es
        precision highp float; in vec2 vUv; out vec4 fragColor;
        uniform float uTime, uAspect, uLightning; uniform int uStage; uniform vec3 uCamFwd, uCamRight, uCamUp;
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
        float fbm(vec2 p){float v=0.0,a=0.5;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.04+vec2(13.1,7.7);a*=0.5;}return v;}
        void main() {
          vec2 ndc = vUv * 2.0 - 1.0;
          vec3 rd = normalize(uCamFwd + ndc.x * uAspect * 0.62 * uCamRight + ndc.y * 0.62 * uCamUp);
          float elev = clamp(rd.y, -0.2, 1.0);
          if (uStage == 1) { fragColor = vec4(mix(vec3(0.30,0.37,0.42), vec3(0.11,0.16,0.21), smoothstep(-0.02,0.45,elev)), 1.0); return; }
          vec2 cloudUV = rd.xz / (max(elev, 0.04) + 0.22) * 1.4 + vec2(uTime * 0.015, uTime * 0.008);
          float clouds = smoothstep(0.28, 0.82, fbm(cloudUV * 1.25) * 0.65 + fbm(cloudUV * 2.6 - vec2(uTime * 0.022, 0.0)) * 0.35);
          vec3 col;
          if (uStage <= 3) {
            col = mix(vec3(0.42,0.44,0.43), vec3(0.08,0.11,0.13), smoothstep(-0.02,0.52,elev));
            col = mix(col, vec3(0.20,0.23,0.25), clouds * 0.55 * smoothstep(-0.02,0.25,elev));
          } else {
            col = mix(vec3(0.045,0.082,0.105), vec3(0.012,0.024,0.036), smoothstep(-0.02,0.50,elev));
            col += vec3(0.035,0.055,0.068) * clouds * smoothstep(-0.02,0.32,elev) + vec3(0.32,0.42,0.55) * uLightning * (0.35 + 0.65 * clouds);
          }
          fragColor = vec4(col, 1.0);
        }`
      );

      this.oceanProg = this._program(
        `#version 300 es
        layout(location=0) in vec3 aPos;
        uniform mat4 uViewProj; uniform vec2 uCenter, uHarborPos; uniform float uTime, uWaveScale;
        out vec3 vWorldPos, vNormal; out float vCrest, vCalm;
        const vec4 W[5] = vec4[5](vec4(0.86,0.51,0.24,34.0),vec4(-0.58,0.81,0.20,21.5),vec4(0.24,-0.97,0.16,13.8),vec4(-0.92,-0.39,0.13,8.6),vec4(0.45,0.89,0.10,5.2));
        void main() {
          vec3 p = vec3(aPos.x + uCenter.x, 0.0, aPos.z + uCenter.y);
          float calm = 0.12 + 0.88 * smoothstep(42.0, 90.0, length(p.xz - uHarborPos));
          float sc = uWaveScale * calm;
          vec3 disp = vec3(0.0), tang = vec3(1,0,0), bino = vec3(0,0,1); float crest = 0.0;
          for (int i = 0; i < 5; i++) {
            vec2 d = W[i].xy; float steep = W[i].z * sc, k = 6.2831853 / W[i].w, c = sqrt(9.81 / k) * 0.88;
            float f = k * (dot(d, p.xz) - c * uTime), a = steep / k, sf = sin(f), cf = cos(f);
            disp += vec3(d.x * a * cf * 0.55, a * sf, d.y * a * cf * 0.55);
            tang += vec3(-d.x * d.x * steep * sf * 0.55, d.x * steep * cf, -d.x * d.y * steep * sf * 0.55);
            bino += vec3(-d.x * d.y * steep * sf * 0.55, d.y * steep * cf, -d.y * d.y * steep * sf * 0.55);
            crest += max(0.0, sf) * steep;
          }
          vWorldPos = p + disp; vNormal = normalize(cross(bino, tang)); vCrest = crest; vCalm = calm;
          gl_Position = uViewProj * vec4(vWorldPos, 1.0);
        }`,
        `#version 300 es
        precision highp float;
        in vec3 vWorldPos, vNormal; in float vCrest, vCalm; out vec4 fragColor;
        uniform float uTime, uBoatSpeed, uBeamAngle, uLightning, uWakeScale; uniform int uStage;
        uniform vec3 uCamPos, uBoatPos, uLhPos, uLightPos[12], uLightCol[12]; uniform vec2 uBoatFwd, uBerthPos, uBerthHalf;
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
        vec3 rippleNormal(vec2 xz, float t, float df, float calm) {
          float eps = 0.22; vec2 p1 = xz * 0.42 + vec2(t * 0.55, -t * 0.38), p2 = xz * 1.15 + vec2(-t * 0.72, t * 0.61), p3 = xz * 2.65 + vec2(t * 1.1, t * 0.85);
          float h0 = noise(p1) * 0.55 + noise(p2) * 0.30 + noise(p3) * 0.15;
          float hx = noise(p1 + vec2(eps, 0)) * 0.55 + noise(p2 + vec2(eps * 2.2, 0)) * 0.30 + noise(p3 + vec2(eps * 4.0, 0)) * 0.15;
          float hz = noise(p1 + vec2(0, eps)) * 0.55 + noise(p2 + vec2(0, eps * 2.2)) * 0.30 + noise(p3 + vec2(0, eps * 4.0)) * 0.15;
          float str = mix(0.45, 0.12, df) * mix(0.40, 1.0, calm);
          return normalize(vec3((h0 - hx) * str * 4.5, 1.0, (h0 - hz) * str * 4.5));
        }
        void main() {
          vec3 toCam = uCamPos - vWorldPos; float dist = length(toCam); vec3 V = toCam / max(dist, 0.001);
          float distFade = smoothstep(22.0, 280.0, dist);
          if (uStage == 1) {
            vec3 fn = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos))); if (fn.y < 0.0) fn = -fn;
            float ndl = max(dot(fn, normalize(vec3(0.4, 0.8, 0.3))), 0.0);
            vec3 base = mix(vec3(0.14,0.27,0.33), vec3(0.32,0.48,0.54), ndl * 0.75 + clamp(vCrest * 0.5, 0.0, 0.4));
            fragColor = vec4(mix(base, vec3(0.26,0.33,0.38), clamp(1.0 - exp(-dist * 0.0045), 0.0, 1.0)), 1.0); return;
          }
          vec3 rn = rippleNormal(vWorldPos.xz, uTime, distFade, vCalm);
          vec3 N = normalize(vec3(vNormal.x + rn.x * 0.75, max(0.35, vNormal.y), vNormal.z + rn.z * 0.75));
          float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.02), 4.2);

          vec2 rel = vWorldPos.xz - uBoatPos.xz, fwd = normalize(uBoatFwd), right = vec2(-fwd.y, fwd.x);
          float along = dot(rel, fwd), across = abs(dot(rel, right)), wakeFoam = 0.0;
          float spdFactor = clamp(abs(uBoatSpeed) / 9.0, 0.0, 1.35);
          if (spdFactor > 0.04 && along < uWakeScale * 2.5 && along > -72.0) {
            float behind = max(0.0, -along + uWakeScale * 1.2), ww = uWakeScale * 1.4 + behind * 0.24;
            float core = exp(-pow(across / max(0.8, ww * 0.48), 2.0)), edgeV = exp(-pow((across - ww * 0.88) / (0.9 + behind * 0.06), 2.0));
            float lenFade = exp(-behind * 0.036) * smoothstep(uWakeScale * 2.6, 0.0, along);
            float fn1 = noise(vec2(across * 1.1, along * 0.45 - uTime * 3.6)), fn2 = noise(vec2(across * 2.6, along * 1.0 - uTime * 4.8));
            wakeFoam = (core * 0.82 + edgeV * 0.70) * lenFade * smoothstep(0.24, 0.78, fn1 * 0.65 + fn2 * 0.35) * spdFactor;
          }
          float crestFoam = smoothstep(0.42, 0.88, vCrest * 1.15 + noise(vWorldPos.xz * 0.45 + vec2(uTime * 0.4, -uTime * 0.3)) * 0.35) * 0.55 * (1.0 - distFade * 0.65) * vCalm;
          float surfFoam = smoothstep(24.0, 16.5, length(vWorldPos.xz - uLhPos.xz)) * smoothstep(0.3, 0.8, noise(vWorldPos.xz * 0.4 - uTime * 0.6)) * 0.70;
          float totalFoam = clamp(wakeFoam + crestFoam + surfFoam, 0.0, 1.0);

          // Glowing emerald docking zone rectangle beside the West Quay!
          vec2 bRel = vWorldPos.xz - uBerthPos;
          float berthBox = max(abs(bRel.x) / max(3.0, uBerthHalf.x), abs(bRel.y) / max(6.0, uBerthHalf.y));
          float berthRing = (smoothstep(1.06, 0.97, berthBox) - smoothstep(0.90, 0.81, berthBox)) * (0.68 + 0.32 * sin(uTime * 3.5));

          vec3 col = vec3(0.0);
          if (uStage < 4) {
            vec3 waterBase = mix(vec3(0.07,0.14,0.16), vec3(0.16,0.27,0.28), clamp(vCrest * 0.85 + 0.15, 0.0, 1.0));
            vec3 sunDir = normalize(vec3(0.35, 0.65, -0.55));
            col = waterBase * (0.52 + 0.58 * max(dot(N, sunDir), 0.0));
            if (uStage >= 3) {
              vec3 R = reflect(-V, N);
              vec3 skyRef = mix(vec3(0.38,0.42,0.43), vec3(0.13,0.17,0.20), clamp(R.y * 2.2, 0.0, 1.0));
              col = mix(col, skyRef, fresnel * 0.88) + vec3(0.75,0.80,0.82) * pow(max(dot(N, normalize(sunDir + V)), 0.0), 140.0) * 0.85;
            } else { col += vec3(0.18,0.22,0.24) * fresnel * 0.38; }
            col = mix(col, vec3(0.78,0.84,0.85), totalFoam * 0.82);
            col += vec3(0.12, 0.88, 0.54) * max(0.0, berthRing) * 0.9;
            col = mix(col, vec3(0.32,0.36,0.37), clamp(1.0 - exp(-dist * 0.0040), 0.0, 1.0));
          } else {
            col = mix(vec3(0.012,0.026,0.036), vec3(0.028,0.055,0.068), clamp(vCrest * 0.7, 0.0, 1.0));
            vec3 R = reflect(-V, N);
            vec3 skyRef = mix(vec3(0.065,0.11,0.135), vec3(0.018,0.032,0.048), clamp(R.y * 2.5, 0.0, 1.0)) + vec3(0.18,0.24,0.32) * uLightning;
            col = mix(col, skyRef, fresnel * 0.82);
            for (int i = 0; i < 12; i++) {
              vec3 lc = uLightCol[i]; if (lc.r + lc.g + lc.b < 0.01) continue;
              vec3 Lv = uLightPos[i] - vWorldPos; float ld = length(Lv); vec3 L = Lv / max(ld, 0.001), H = normalize(L + V);
              float specSharp = pow(max(dot(N, H), 0.0), i == 0 ? 112.0 : 76.0);
              float specBroad = pow(max(dot(N, H), 0.0), i == 0 ? 26.0 : 22.0);
              float atten = (i == 0) ? 1.0 / (1.0 + ld * 0.0032 + ld * ld * 0.000010)
                          : (i == 1) ? 1.0 / (1.0 + ld * 0.048 + ld * ld * 0.0065)
                          : 1.0 / (1.0 + ld * 0.022 + ld * ld * 0.0010);
              col += lc * (specSharp * 2.5 + specBroad * 0.22 + max(dot(N, L), 0.0) * 0.08) * atten * (0.45 + 0.55 * fresnel);
            }
            if (uStage >= 5) {
              vec2 fromLh = vWorldPos.xz - uLhPos.xz; float dLh = length(fromLh);
              if (dLh > 6.0 && dLh < 260.0) {
                float align = abs(dot(normalize(fromLh), vec2(sin(uBeamAngle), cos(uBeamAngle))));
                col += vec3(0.55,0.50,0.34) * smoothstep(0.94, 0.998, align) * exp(-dLh * 0.0075) * (0.35 + 0.65 * fresnel);
              }
            }
            float bd = length(vWorldPos.xz - uBoatPos.xz);
            col = mix(col, vec3(0.18,0.24,0.28) + vec3(0.65,0.45,0.22) / (1.0 + bd * bd * 0.008), totalFoam * 0.84);
            col += vec3(0.16, 1.0, 0.58) * max(0.0, berthRing) * 1.25;
            float fog = 1.0 - exp(-dist * ((uStage >= 5) ? 0.0030 : 0.0022));
            vec3 fogCol = ((uStage >= 5) ? vec3(0.030,0.052,0.066) : vec3(0.018,0.034,0.046)) + vec3(0.12,0.16,0.22) * uLightning;
            col = mix(col, fogCol, clamp(fog, 0.0, 0.90));
          }
          fragColor = vec4(col, 1.0);
        }`
      );

      this.objProg = this._program(
        `#version 300 es
        layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUv;
        uniform mat4 uModel, uViewProj; out vec3 vWorldPos, vNormal; out vec2 vUv;
        void main() { vec4 wp = uModel * vec4(aPos, 1.0); vWorldPos = wp.xyz; vNormal = normalize(mat3(uModel) * aNor); vUv = aUv; gl_Position = uViewProj * wp; }`,
        `#version 300 es
        precision highp float; in vec3 vWorldPos, vNormal; in vec2 vUv; out vec4 fragColor;
        uniform sampler2D uTex; uniform vec3 uFlatColor, uTint, uEmissive, uCamPos, uBoatLightPos[2], uLhLightPos, uQuayLightPos[3];
        uniform float uRoughness, uMetalness, uEmissiveStrength, uLightning; uniform int uStage;
        void main() {
          vec3 N = normalize(vNormal), toCam = uCamPos - vWorldPos; float dist = length(toCam); vec3 V = toCam / max(dist, 0.001);
          if (uStage == 1) {
            vec3 col = uFlatColor * (0.48 + 0.56 * max(dot(N, normalize(vec3(0.4,0.85,0.35))), 0.0));
            fragColor = vec4(mix(col, vec3(0.26,0.33,0.38), clamp(1.0 - exp(-dist * 0.0024), 0.0, 0.85)), 1.0); return;
          }
          vec3 albedo = texture(uTex, vUv).rgb * uTint, col = vec3(0.0);
          if (uStage < 4) {
            vec3 sunDir = normalize(vec3(0.35,0.72,-0.45)), hemi = mix(vec3(0.18,0.22,0.24), vec3(0.55,0.58,0.58), N.y * 0.5 + 0.5);
            float spec = pow(max(dot(N, normalize(sunDir + V)), 0.0), mix(90.0, 10.0, uRoughness)) * mix(0.65, 0.08, uRoughness);
            col = albedo * (hemi * 0.65 + vec3(0.75,0.78,0.76) * max(dot(N, sunDir), 0.0) * 0.72) + vec3(spec);
            col = mix(col, vec3(0.32,0.36,0.37), clamp(1.0 - exp(-dist * 0.0024), 0.0, 0.85));
          } else {
            vec3 hemi = mix(vec3(0.042,0.064,0.078), vec3(0.14,0.19,0.23), N.y * 0.5 + 0.5) + vec3(0.16,0.21,0.28) * uLightning;
            col = albedo * hemi;
            for (int i = 0; i < 2; i++) {
              vec3 Lv = uBoatLightPos[i] - vWorldPos; float ld = length(Lv); vec3 L = Lv / max(ld, 0.001);
              float atten = 1.0 / (1.0 + ld * 0.24 + ld * ld * 0.08);
              float spec = pow(max(dot(N, normalize(L + V)), 0.0), mix(56.0, 10.0, uRoughness)) * (1.0 - uRoughness) * 0.42;
              col += (albedo * max(0.0, (dot(N, L) + 0.35) / 1.35) * 1.12 + vec3(spec)) * vec3(1.0,0.75,0.38) * atten * 0.88;
            }
            for (int i = 0; i < 3; i++) {
              vec3 Qv = uQuayLightPos[i] - vWorldPos; float qd = length(Qv); vec3 QL = Qv / max(qd, 0.001);
              float qAtt = 1.0 / (1.0 + qd * 0.036 + qd * qd * 0.0032);
              col += albedo * max(0.0, (dot(N, QL) + 0.38) / 1.38) * vec3(1.0,0.80,0.44) * qAtt * 1.45;
            }
            vec3 LvL = uLhLightPos - vWorldPos; float ldL = length(LvL); vec3 LL = LvL / max(ldL, 0.001);
            col += albedo * max(0.0, (dot(N, LL) + 0.45) / 1.45) * vec3(1.0,0.88,0.62) * (1.0 / (1.0 + ldL * 0.016 + ldL * ldL * 0.00038)) * 2.1;
            col += uEmissive * uEmissiveStrength;
            float fog = 1.0 - exp(-dist * ((uStage >= 5) ? 0.0024 : 0.0018));
            vec3 fogCol = (uStage >= 5) ? vec3(0.032,0.055,0.068) : vec3(0.020,0.036,0.048);
            col = mix(col, fogCol, clamp(fog * (1.0 - clamp(uEmissiveStrength * 0.22, 0.0, 0.90)), 0.0, 0.85));
          }
          fragColor = vec4(col, 1.0);
        }`
      );

      this.beamProg = this._program(
        `#version 300 es\nlayout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUv; uniform mat4 uModel, uViewProj; out vec3 vWorldPos, vNormal; out vec2 vUv;\nvoid main(){vec4 wp=uModel*vec4(aPos,1); vWorldPos=wp.xyz; vNormal=normalize(mat3(uModel)*aNor); vUv=aUv; gl_Position=uViewProj*wp;}`,
        `#version 300 es\nprecision highp float; in vec3 vWorldPos, vNormal; in vec2 vUv; out vec4 fragColor; uniform vec3 uCamPos; uniform float uTime;\nvoid main(){vec3 V=normalize(uCamPos-vWorldPos); float e=pow(abs(dot(normalize(vNormal),V)),1.35), al=pow(1.0-clamp(vUv.y,0.0,1.0),1.15); float m=0.84+0.16*sin(vUv.y*24.0-uTime*2.2+vUv.x*10.0); float a=e*al*smoothstep(0.0,0.03,vUv.y)*m*0.56; fragColor=vec4(vec3(1.0,0.93,0.74)*a*2.2,a);}`
      );

      this.rainProg = this._program(
        `#version 300 es\nlayout(location=0) in vec3 aBase; layout(location=1) in vec4 aMeta; uniform mat4 uViewProj; uniform vec3 uCamPos, uCamRight, uBoatPos; uniform float uTime; out float vAlpha; out vec3 vTint;
        void main(){vec3 p=aBase; p.x=mod(p.x-uTime*5.2-uCamPos.x+36.0,72.0)-36.0+uCamPos.x; p.y=mod(p.y-(uTime*(24.0+aMeta.y*12.0)+aMeta.x*40.0)-uCamPos.y+12.0,28.0)-6.0+uCamPos.y; p.z=mod(p.z-uCamPos.z+40.0,80.0)-40.0+uCamPos.z;
        vec3 wp=p+uCamRight*(aMeta.z*0.025)+normalize(vec3(-0.22,-1.0,0.04))*(aMeta.w*(1.25+aMeta.y*0.6)); float warm=exp(-length(wp-(uBoatPos+vec3(0,4,0)))*0.06), dCam=length(wp-uCamPos);
        vTint=mix(vec3(0.72,0.82,0.90),vec3(1.0,0.85,0.56),warm); vAlpha=(0.17+warm*0.32)*smoothstep(2.5,7.0,dCam)*smoothstep(54.0,12.0,dCam)*(1.0-abs(aMeta.w-0.5)*1.3); gl_Position=uViewProj*vec4(wp,1.0);}`,
        `#version 300 es\nprecision mediump float; in float vAlpha; in vec3 vTint; out vec4 fragColor; void main(){fragColor=vec4(vTint*vAlpha,vAlpha);}`
      );

      this.spriteProg = this._program(
        `#version 300 es\nlayout(location=0) in vec2 aQuad; uniform mat4 uViewProj; uniform vec3 uWorldPos, uCamRight, uCamUp; uniform float uSize; out vec2 vUv; void main(){vUv=aQuad; gl_Position=uViewProj*vec4(uWorldPos+uCamRight*(aQuad.x*uSize)+uCamUp*(aQuad.y*uSize),1.0);}`,
        `#version 300 es\nprecision mediump float; in vec2 vUv; out vec4 fragColor; uniform vec3 uColor; uniform float uIntensity; void main(){float r=length(vUv); float a=(exp(-r*r*18.0)+exp(-r*3.8)*0.38*smoothstep(1.0,0.12,r))*uIntensity; fragColor=vec4(uColor*a,a);}`
      );

      const qVS = `#version 300 es\nlayout(location=0) in vec2 aPos; out vec2 vUv; void main(){vUv=aPos*0.5+0.5; gl_Position=vec4(aPos,0,1);}`;
      this.brightProg = this._program(qVS, `#version 300 es\nprecision highp float; in vec2 vUv; out vec4 fragColor; uniform sampler2D uScene; uniform float uThreshold;\nvoid main(){vec3 c=texture(uScene,vUv).rgb; float l=dot(c,vec3(0.2126,0.7152,0.0722)); fragColor=vec4(c*smoothstep(uThreshold,uThreshold+0.75,l),1.0);}`);
      this.blurProg = this._program(qVS, `#version 300 es\nprecision highp float; in vec2 vUv; out vec4 fragColor; uniform sampler2D uTex; uniform vec2 uDir;\nvoid main(){const float w[5]=float[5](0.227027,0.1945946,0.1216216,0.054054,0.016216); vec3 s=texture(uTex,vUv).rgb*w[0]; for(int i=1;i<5;i++){vec2 o=uDir*float(i)*1.55; s+=texture(uTex,vUv+o).rgb*w[i]+texture(uTex,vUv-o).rgb*w[i];} fragColor=vec4(s,1.0);}`);
      this.compositeProg = this._program(qVS, `#version 300 es
        precision highp float; in vec2 vUv; out vec4 fragColor; uniform sampler2D uScene, uBloom; uniform int uStage; uniform float uTime;
        vec3 acesFilm(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0);}
        void main() {
          vec3 col = texture(uScene, vUv).rgb;
          if (uStage >= 4) col += texture(uBloom, vUv).rgb * ((uStage == 6) ? 0.68 : 0.62);
          if (uStage == 6) {
            col = acesFilm(col * 1.15);
            float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
            col *= mix(vec3(0.84, 0.99, 1.08), vec3(1.12, 1.02, 0.86), smoothstep(0.14, 0.76, luma));
            col = mix(col, smoothstep(0.0, 1.0, col), 0.20);
            vec2 p = vUv * 2.0 - 1.0;
            col *= clamp(1.0 - dot(p * vec2(0.75, 0.9), p * vec2(0.75, 0.9)) * 0.24, 0.60, 1.0);
            col += (fract(sin(dot(vUv * 512.0 + uTime * 17.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.020;
          } else if (uStage >= 4) { col = pow(clamp(col / (col + vec3(0.88)), 0.0, 1.0), vec3(0.95)); }
          fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }`
      );

      this.hasFloatFBO = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
      this.sceneFBO = null; this.bloomFBO = [null, null]; this.renderW = 1; this.renderH = 1;
      this.matProj = m4.create(); this.matView = m4.create(); this.matViewProj = m4.create();
      this.matModel = m4.create(); this.matBoat = m4.create();
    }

    _createFBO(w, h, withDepth, tryHDR) {
      const gl = this.gl, fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      const useHDR = tryHDR && this.hasFloatFBO;
      gl.texImage2D(gl.TEXTURE_2D, 0, useHDR ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, useHDR ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      let rb = null;
      if (withDepth) { rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); }
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (!ok && useHDR) { gl.deleteFramebuffer(fbo); gl.deleteTexture(tex); if (rb) gl.deleteRenderbuffer(rb); return this._createFBO(w, h, withDepth, false); }
      return { fbo, tex, rb, w, h, hdr: useHDR };
    }

    _resize() {
      const gl = this.gl;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const w = Math.max(2, Math.floor(this.canvas.clientWidth * dpr));
      const h = Math.max(2, Math.floor(this.canvas.clientHeight * dpr));
      if (w === this.renderW && h === this.renderH && this.sceneFBO) return;
      this.renderW = w; this.renderH = h; this.canvas.width = w; this.canvas.height = h;
      const kill = (o) => { if (!o) return; gl.deleteFramebuffer(o.fbo); gl.deleteTexture(o.tex); if (o.rb) gl.deleteRenderbuffer(o.rb); };
      kill(this.sceneFBO); kill(this.bloomFBO[0]); kill(this.bloomFBO[1]);
      this.sceneFBO = this._createFBO(w, h, true, true);
      const bw = Math.max(2, Math.floor(w * 0.35)), bh = Math.max(2, Math.floor(h * 0.35));
      this.bloomFBO[0] = this._createFBO(bw, bh, false, true); this.bloomFBO[1] = this._createFBO(bw, bh, false, true);
    }

    // =========================================================================
    // START A 3D PORT APPROACH & DOCKING SESSION
    // =========================================================================
    startDockingSession({ ship, shipClass, port, contract }) {
      this.mission = { ship, shipClass, port, contract };
      this.shipClass = shipClass;
      this.port = port;
      this.activeHarbor = this._getHarborForStyle((port && port.style) || 'container');
      this.active = true;
      this.cameraMode = 'chase';
      this.particles = [];
      this.shake = 0; this.invuln = 0;

      // Harbor basin centered at (0, -160): approach channel from Z = 0 to Z = -120!
      const hx = 0, hz = -165;
      const berthOffsetX = -38 + shipClass.beam * 0.5 + 1.8;
      this.harbor = {
        x: hx, z: hz,
        berthX: hx + berthOffsetX,
        berthZ: hz - 6,
        berthHalfX: Math.max(3.6, shipClass.beam * 0.65),
        berthHalfZ: Math.max(9.0, shipClass.length * 0.58),
        colliders: [
          { minX: hx - 54, maxX: hx - 38, minZ: hz - 55, maxZ: hz + 43 }, // West Quay
          { minX: hx - 54, maxX: hx + 54, minZ: hz - 65, maxZ: hz - 51 }, // North Quay
          { minX: hx + 38, maxX: hx + 50, minZ: hz - 54, maxZ: hz + 42 }, // East Breakwater
          { minX: hx - 46, maxX: hx - 22, minZ: hz + 37, maxZ: hz + 45 }, // SW Arm
          { minX: hx + 22, maxX: hx + 46, minZ: hz + 37, maxZ: hz + 45 }, // SE Arm
        ],
      };
      this.lighthouse = { x: hx + 64, z: hz + 42 };

      // Approach channel buoys leading cleanly to the harbor entrance!
      this.buoys = [];
      for (let i = 1; i <= 3; i++) {
        const bz = -i * 34;
        const hw = 24;
        this.buoys.push({ x: -hw, z: bz, isPort: true, phase: i * 0.8 });
        this.buoys.push({ x:  hw, z: bz, isPort: false, phase: i * 0.8 + 1.5 });
      }
      // Coastal basalt rocks outside the channel
      this.rocks = [
        { x: -58, z: -45, r: 5.5, rot: 0.4, v: 0 },
        { x: -64, z: -95, r: 6.2, rot: 1.9, v: 1 },
        { x:  56, z: -38, r: 5.2, rot: 2.3, v: 2 },
        { x:  66, z: -86, r: 6.0, rot: 0.9, v: 0 },
      ];

      // Start ship cleanly on approach heading straight for the harbor entrance!
      this.boat = {
        x: 4.0, y: 0, z: 12.0,
        yaw: 0.04, pitch: 0, roll: 0,
        u: 4.2, v: 0, r: 0,
        throttlePort: 0.35, throttleStbd: 0.35,
        rudderTarget: 0, rudderDeg: 0,
        bowThruster: 0, sternThruster: 0,
        hull: ship ? ship.hull : 100,
        damageTaken: 0,
        moored: false,
      };
    }

    stopSession() {
      this.active = false;
      window.CAP_AUDIO.setSilence();
    }

    // =========================================================================
    // 3-DOF REALISTIC SHIP-HANDLING PHYSICS (Twin Engines + Rudder + Thrusters + Wind!)
    // =========================================================================
    update(dt) {
      if (!this.active) return;
      this.time += dt;
      this.beamAngle += dt * 0.52;
      this.shake = Math.max(0, this.shake - dt * 2.2);
      this.invuln = Math.max(0, this.invuln - dt);

      this.nextLightning -= dt;
      if (this.nextLightning <= 0) {
        this.lightning = this.stage >= 4 ? (0.45 + Math.random() * 0.55) : 0;
        this.nextLightning = 8.0 + Math.random() * 12.0;
      }
      this.lightning = Math.max(0, this.lightning - dt * 2.8);

      const b = this.boat, sc = this.shipClass, port = this.port;
      const hx = this.harbor.x, hz = this.harbor.z;
      const calm = harborCalmFactor(b.x, b.z, hx, hz);

      if (!b.moored) {
        // 1) Hydraulic rudder response (smooth realistic degrees -35..+35)
        const rudderSpeed = 48.0 / Math.sqrt(sc.inertia);
        const rDiff = b.rudderTarget - b.rudderDeg;
        b.rudderDeg += Math.sign(rDiff) * Math.min(Math.abs(rDiff), rudderSpeed * dt);
        const rudRad = (b.rudderDeg * Math.PI) / 180;

        // 2) Twin Engine Thrust & Differential Yaw Torque (includes Engine Upgrade +18%!)
        const engBoost = (this.mission && this.mission.ship && this.mission.ship.upgrades && this.mission.ship.upgrades.engine) ? 1.18 : 1.0;
        const avgTh = (b.throttlePort + b.throttleStbd) * 0.5;
        const diffTh = b.throttlePort - b.throttleStbd; // + means Port Ahead / Stbd Astern -> turns RIGHT (negative yaw!)
        const maxU = sc.maxKnots * 0.5144 * engBoost;
        const maxRevU = sc.maxRevKnots * 0.5144 * engBoost;
        const thrustForce = (avgTh >= 0 ? avgTh * sc.accel * 1.45 : avgTh * sc.accel * 1.15) * engBoost;

        // Longitudinal drag (scales smoothly so top speed matches ship class maxKnots!)
        const dragLong = (avgTh >= 0 ? (sc.accel * 1.45) / maxU : (sc.accel * 1.15) / maxRevU);
        b.u += (thrustForce - b.u * dragLong * (0.42 + 0.58 * Math.min(1.5, Math.abs(b.u) / Math.max(1, maxU * 0.4)))) * dt;
        if (Math.abs(avgTh) < 0.01 && Math.abs(b.u) < 0.04) b.u = 0;

        // 3) Bow & Stern Thrusters (Lateral Sway + Rotational Torque!)
        const bowF = sc.hasBowThruster ? b.bowThruster * sc.bowThrustPower : 0;
        const sternF = sc.hasSternThruster ? b.sternThruster * sc.sternThrustPower : 0;
        const lateralThrust = (bowF + sternF) / sc.mass;
        const thrusterYawTorque = ((sternF - bowF) * 0.34) / sc.inertia;

        // 4) Rudder Hydrodynamic Turning (needs water flow from speed OR propeller wash!)
        const propWash = Math.max(0, avgTh) * 2.4;
        const flow = b.u >= -0.15 ? (Math.abs(b.u) + propWash) : -Math.abs(b.u) * 0.72;
        const rudderTorque = (-Math.sin(rudRad) * flow * 0.145 * sc.rudderTurn) / Math.sqrt(sc.inertia);

        // Twin-screw differential pivoting torque (works even at 0 knots — real twin-screw magic!)
        const twinTorque = sc.twinScrew ? (-diffTh * 0.58) / Math.sqrt(sc.inertia) : 0;

        // 5) Environmental Crosswind & Harbor Current (damped inside sheltered harbor!)
        const envFactor = 0.25 + 0.75 * calm;
        const wKnots = Number.isFinite(port.windKnots) ? port.windKnots : 12;
        const wDir = Number.isFinite(port.windDir) ? port.windDir : 1.15;
        const windSpeed = (wKnots * 0.045) * sc.windage * envFactor / Math.sqrt(sc.mass);
        const wx = Math.sin(wDir) * windSpeed;
        const wz = Math.cos(wDir) * windSpeed;
        // Project world wind into ship local axes (forward = (-sin yaw, -cos yaw), right = (cos yaw, -sin yaw))
        const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
        const rx = Math.cos(b.yaw), rz = -Math.sin(b.yaw);
        const windLateral = wx * rx + wz * rz;

        // Sway acceleration & high lateral keel drag
        b.v += (lateralThrust + windLateral - b.v * 1.65) * dt;
        if (Math.abs(lateralThrust) < 0.01 && Math.abs(b.v) < 0.02 && envFactor < 0.35) b.v *= 0.92;

        // Angular yaw acceleration & rotational water damping
        b.r += (rudderTorque + twinTorque + thrusterYawTorque - b.r * 2.15) * dt;
        b.yaw += b.r * dt;

        // Integrate world position from Surge (forward) + Sway (starboard)
        b.x += (fx * b.u + rx * b.v) * dt;
        b.z += (fz * b.u + rz * b.v) * dt;

        // 6) Collisions: Harbor Stone Quays (Soft Fender Cushioning vs Hard Ramming!)
        const halfB = sc.beam * 0.52;
        const halfL = sc.length * 0.48;
        // Check bow, midship & stern collision circles for realistic long-hull quay contact!
        const checkPts = [
          [b.x + fx * (halfL * 0.72), b.z + fz * (halfL * 0.72), halfB * 0.95],
          [b.x, b.z, halfB],
          [b.x - fx * (halfL * 0.72), b.z - fz * (halfL * 0.72), halfB * 0.95],
        ];
        for (const box of this.harbor.colliders) {
          for (const [px, pz, pr] of checkPts) {
            const cx = Math.max(box.minX, Math.min(px, box.maxX));
            const cz = Math.max(box.minZ, Math.min(pz, box.maxZ));
            const dx = px - cx, dz = pz - cz, d = Math.hypot(dx, dz);
            if (d < pr) {
              const nx = d > 0.001 ? dx / d : 1, nz = d > 0.001 ? dz / d : 0;
              const overlap = pr - d + 0.04;
              b.x += nx * overlap; b.z += nz * overlap;
              const impactSpeedKnots = Math.hypot(b.u, b.v) / 0.5144;
              // Gently dampen velocity into quay
              b.u *= 0.65; b.v *= 0.25; b.r *= 0.5;
              if (impactSpeedKnots > 3.2 && this.invuln <= 0) {
                const dmg = Math.min(24, Math.round((impactSpeedKnots - 2.6) * 3.8));
                this._applyDamage(dmg, impactSpeedKnots > 6.5);
              }
            }
          }
        }

        // Lighthouse island & reef rocks
        const lhD = Math.hypot(b.x - this.lighthouse.x, b.z - this.lighthouse.z);
        if (lhD < 22 + halfB) {
          const nx = (b.x - this.lighthouse.x) / (lhD || 1), nz = (b.z - this.lighthouse.z) / (lhD || 1);
          b.x += nx * (22 + halfB - lhD + 0.4); b.z += nz * (22 + halfB - lhD + 0.4);
          if (Math.hypot(b.u, b.v) > 1.4 && this.invuln <= 0) this._applyDamage(18, true);
          b.u *= 0.3; b.v *= 0.3;
        }
        for (const rk of this.rocks) {
          const d = Math.hypot(b.x - rk.x, b.z - rk.z), hitR = rk.r + halfB;
          if (d < hitR) {
            b.x += ((b.x - rk.x) / (d || 1)) * (hitR - d + 0.4); b.z += ((b.z - rk.z) / (d || 1)) * (hitR - d + 0.4);
            if (Math.hypot(b.u, b.v) > 1.4 && this.invuln <= 0) this._applyDamage(16, true);
            b.u *= 0.35; b.v *= 0.35;
          }
        }

        // Spawn 3D Thruster Lateral Cavitation Water-Wash Jets!
        const model = this.shipModels[sc.id] || this.shipModels.trawler;
        if (Math.abs(b.bowThruster) > 0.12 && sc.hasBowThruster && Math.random() < dt * 36) {
          // Pushing boat right (+1) jets water to port (-1)!
          const jetSide = -Math.sign(b.bowThruster);
          this.particles.push({
            x: b.x + fx * (-model.bowZ) + rx * jetSide * (halfB + 0.3),
            y: b.y + 0.15,
            z: b.z + fz * (-model.bowZ) + rz * jetSide * (halfB + 0.3),
            vx: rx * jetSide * (4.5 + Math.random() * 3.5),
            vy: 0.25 + Math.random() * 0.4,
            vz: rz * jetSide * (4.5 + Math.random() * 3.5),
            life: 0, maxLife: 0.45 + Math.random() * 0.25, size: 1.0 + Math.random() * 0.8, isWash: true,
          });
        }
        if (Math.abs(b.sternThruster) > 0.12 && sc.hasSternThruster && Math.random() < dt * 36) {
          const jetSide = -Math.sign(b.sternThruster);
          this.particles.push({
            x: b.x + fx * (-model.sternZ) + rx * jetSide * (halfB + 0.3),
            y: b.y + 0.15,
            z: b.z + fz * (-model.sternZ) + rz * jetSide * (halfB + 0.3),
            vx: rx * jetSide * (4.5 + Math.random() * 3.5),
            vy: 0.25 + Math.random() * 0.4,
            vz: rz * jetSide * (4.5 + Math.random() * 3.5),
            life: 0, maxLife: 0.45 + Math.random() * 0.25, size: 1.0 + Math.random() * 0.8, isWash: true,
          });
        }
        // Bow wave spray at speed in rough seas
        if (b.u > 3.5 && calm > 0.35 && Math.random() < dt * 20) {
          const side = Math.random() > 0.5 ? 1 : -1;
          this.particles.push({
            x: b.x + fx * (halfL * 0.85) + rx * side * (halfB * 0.7),
            y: b.y + 0.7,
            z: b.z + fz * (halfL * 0.85) + rz * side * (halfB * 0.7),
            vx: rx * side * (2.5 + Math.random() * 2.5), vy: 2.0 + Math.random() * 2.2, vz: rz * side * (2.5 + Math.random() * 2.5),
            life: 0, maxLife: 0.45 + Math.random() * 0.35, size: 0.8 + Math.random() * 0.7, isWash: false,
          });
        }
      }

      // 4-point wave buoyancy (smoothly damped for heavy tonnage ships & calm harbor!)
      const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw), rx = Math.cos(b.yaw), rz = -Math.sin(b.yaw);
      const halfL = sc.length * 0.45, halfB = sc.beam * 0.45;
      const bow   = sampleOcean(b.x + fx * halfL, b.z + fz * halfL, this.time, port.waveScale, hx, hz);
      const stern = sampleOcean(b.x - fx * halfL, b.z - fz * halfL, this.time, port.waveScale, hx, hz);
      const pSide = sampleOcean(b.x - rx * halfB, b.z - rz * halfB, this.time, port.waveScale, hx, hz);
      const sSide = sampleOcean(b.x + rx * halfB, b.z + rz * halfB, this.time, port.waveScale, hx, hz);
      const damp = 1.0 / Math.pow(sc.mass, 0.35);
      b.y += (((bow.y + stern.y + pSide.y + sSide.y) * 0.25 + 0.1) - b.y) * Math.min(1, dt * 6.5);
      b.pitch += ((Math.atan2(bow.y - stern.y, halfL * 2) * 0.82 * damp) - b.pitch) * Math.min(1, dt * 4.5);
      b.roll += ((Math.atan2(pSide.y - sSide.y, halfB * 2) * 0.86 * damp - b.r * 0.22) - b.roll) * Math.min(1, dt * 4.5);

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i]; p.life += dt;
        if (p.life >= p.maxLife) { this.particles.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (!p.isWash) p.vy -= 6.8 * dt;
      }

      // Audio update
      const thLoad = (Math.abs(b.throttlePort) + Math.abs(b.throttleStbd)) * 0.5;
      const trLoad = Math.max(Math.abs(b.bowThruster), Math.abs(b.sternThruster));
      window.CAP_AUDIO.update3D(thLoad, trLoad, sc.engineFreq, port.waveScale, this.stage, calm);
    }

    _applyDamage(dmg, heavy) {
      this.boat.hull = Math.max(10, this.boat.hull - dmg);
      this.boat.damageTaken += dmg;
      this.invuln = heavy ? 1.1 : 0.7;
      this.shake = Math.max(this.shake, heavy ? 0.85 : 0.42);
      window.CAP_AUDIO.playImpact(heavy);
      if (this.cb.onDamage) this.cb.onDamage(dmg);
    }

    getDockingTelemetry() {
      const b = this.boat, h = this.harbor, sc = this.shipClass;
      const distQuay = Math.max(0, (b.x - (-38 + h.x)) - sc.beam * 0.5);
      const alongZ = Math.abs(b.z - h.berthZ);
      const inBerthZ = alongZ < (26 - sc.length * 0.22 + 8);
      // Alignment angle relative to quay (north-south: yaw ~ 0 or PI)
      let ang = Math.abs(((b.yaw % Math.PI) + Math.PI) % Math.PI);
      if (ang > Math.PI * 0.5) ang = Math.PI - ang;
      const angleDeg = Math.round((ang * 180) / Math.PI);
      const speedKnots = Math.hypot(b.u, b.v) / 0.5144;
      const surgeKnots = b.u / 0.5144;
      const swayKnots = b.v / 0.5144;
      const distToBerthCenter = Math.hypot(b.x - h.berthX, b.z - h.berthZ);

      const nearZone = inBerthZ && distQuay < 16;
      const ready = inBerthZ && distQuay < 6.8 && angleDeg <= 22 && speedKnots <= 2.8;
      return {
        distQuay: Math.round(distQuay * 10) / 10,
        distToBerth: Math.round(distToBerthCenter),
        angleDeg,
        speedKnots,
        surgeKnots,
        swayKnots,
        nearZone,
        ready,
      };
    }

    engageMooring() {
      const b = this.boat;
      b.moored = true;
      b.u = 0; b.v = 0; b.r = 0;
      b.throttlePort = 0; b.throttleStbd = 0;
      b.bowThruster = 0; b.sternThruster = 0;
      // Snap cleanly parallel to the quay fenders
      b.x = this.harbor.x - 38 + this.shipClass.beam * 0.5 + 0.8;
      b.z = Math.max(this.harbor.z - 26, Math.min(this.harbor.z + 14, b.z));
      let a = ((b.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      b.yaw = (a > Math.PI * 0.5 && a < Math.PI * 1.5) ? Math.PI : 0;
      window.CAP_AUDIO.playBell();
      window.CAP_AUDIO.playHorn(this.shipClass.hornFreq, 1.8);
    }

    // =========================================================================
    // RENDER 6-STAGE WEBGL2 SCENE
    // =========================================================================
    _drawMesh(prog, mesh, tex, opts) {
      const gl = this.gl;
      gl.uniformMatrix4fv(prog.u.uModel, false, this.matModel);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(prog.u.uTex, 0);
      gl.uniform3fv(prog.u.uFlatColor, opts.flatColor || [0.7,0.7,0.7]);
      gl.uniform3fv(prog.u.uTint, opts.tint || [1,1,1]);
      gl.uniform1f(prog.u.uRoughness, opts.rough ?? 0.6);
      gl.uniform1f(prog.u.uMetalness, opts.metal ?? 0.1);
      gl.uniform3fv(prog.u.uEmissive, opts.emissive || [0,0,0]);
      gl.uniform1f(prog.u.uEmissiveStrength, opts.emissiveStrength || 0);
      gl.bindVertexArray(mesh.vao);
      gl.drawElements(gl.TRIANGLES, mesh.count, mesh.indexType, 0);
    }

    _drawRope(p1, p2) {
      const dx = p2[0] - p1[0], dy = p2[1] - p1[1], dz = p2[2] - p1[2];
      const len = Math.hypot(dx, dy, dz) || 0.1;
      const mx = (p1[0] + p2[0]) * 0.5, my = (p1[1] + p2[1]) * 0.5, mz = (p1[2] + p2[2]) * 0.5;
      const yaw = Math.atan2(dx, dz), pitch = -Math.atan2(dy, Math.hypot(dx, dz));
      m4.compose(this.matModel, [mx, my, mz], yaw, pitch, 0, 0.18, 0.18, len);
      this._drawMesh(this.objProg, this.unitBox, this.textures.white, {
        flatColor: [0.95, 0.85, 0.5], rough: 0.6, metal: 0,
        emissive: [0.9, 0.82, 0.45], emissiveStrength: this.stage >= 4 ? 1.2 : 0,
      });
    }

    render() {
      if (!this.active) return;
      this._resize();
      const gl = this.gl, b = this.boat, sc = this.shipClass, h = this.harbor;
      const aspect = this.renderW / this.renderH, isPortrait = aspect < 0.85;
      const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);

      let camPos, camTarget, camUpVec = [0, 1, 0];
      if (this.cameraMode === 'drone') {
        // High angled Drone / Quay Alignment Camera!
        const alt = Math.max(32, sc.length * 1.45);
        camPos = [b.x + 12, b.y + alt, b.z + 18];
        camTarget = [b.x - 4, b.y + 1.5, b.z - 2];
      } else {
        const back = sc.camDist * (isPortrait ? 1.15 : 0.92);
        const high = sc.camHeight * (isPortrait ? 1.10 : 0.94);
        camPos = [
          b.x - fx * back + Math.sin(this.time * 43) * 0.25 * this.shake,
          b.y + high + Math.cos(this.time * 37) * 0.22 * this.shake,
          b.z - fz * back,
        ];
        camTarget = [b.x + fx * (sc.length * 1.4), b.y + sc.camHeight * 0.45, b.z + fz * (sc.length * 1.4)];
        camUpVec = [Math.sin(b.roll) * 0.06, 1, 0];
      }

      m4.perspective(this.matProj, (isPortrait ? 55 : 46) * Math.PI / 180, aspect, 0.5, 1200.0);
      m4.lookAt(this.matView, camPos, camTarget, camUpVec);
      m4.mul(this.matViewProj, this.matProj, this.matView);
      const camRight = [this.matView[0], this.matView[4], this.matView[8]];
      const camUp = [this.matView[1], this.matView[5], this.matView[9]];
      const camFwd = [-this.matView[2], -this.matView[6], -this.matView[10]];

      m4.compose(this.matBoat, [b.x, b.y, b.z], b.yaw, b.pitch, b.roll, sc.scale, sc.scale, sc.scale);

      const shipModel = this.shipModels[sc.id] || this.shipModels.trawler;
      const L = shipModel.lights;
      const boatLightL = m4.transformPoint(this.matBoat, ...L.deckL);
      const boatLightR = m4.transformPoint(this.matBoat, ...L.deckR);
      const boatDeckC  = [(boatLightL[0] + boatLightR[0]) * 0.5, (boatLightL[1] + boatLightR[1]) * 0.5, (boatLightL[2] + boatLightR[2]) * 0.5];
      const boatMast   = m4.transformPoint(this.matBoat, ...L.mast);
      const boatPort   = m4.transformPoint(this.matBoat, ...L.port);
      const boatStbd   = m4.transformPoint(this.matBoat, ...L.stbd);

      const lhScale = 1.35, lhLantern = [this.lighthouse.x, 34.8 * lhScale - 0.4, this.lighthouse.z];
      const qL1 = [h.x - 39, 11.55, h.z - 26], qL2 = [h.x - 39, 11.55, h.z - 4], qL3 = [h.x - 39, 11.55, h.z + 18];
      const qL4 = [h.x - 18, 11.55, h.z - 52.2], qL5 = [h.x + 16, 11.55, h.z - 52.2];
      const pierRed = [h.x - 22.5, 9.4, h.z + 41], pierGrn = [h.x + 22.5, 9.4, h.z + 41];

      const lightPos = new Float32Array(36), lightCol = new Float32Array(36);
      lightPos.set(lhLantern, 0); lightCol.set([3.6, 3.05, 1.95], 0);
      lightPos.set(boatDeckC, 3); lightCol.set([1.5, 1.0, 0.46], 3);
      lightPos.set(qL1, 6);  lightCol.set([2.3, 1.7, 0.8], 6);
      lightPos.set(qL2, 9);  lightCol.set([2.3, 1.7, 0.8], 9);
      lightPos.set(qL3, 12); lightCol.set([2.3, 1.7, 0.8], 12);
      lightPos.set(pierRed, 15); lightCol.set([2.4, 0.22, 0.14], 15);
      lightPos.set(pierGrn, 18); lightCol.set([0.2, 2.2, 0.68], 18);
      for (let i = 0; i < 5 && i < this.buoys.length; i++) {
        const bu = this.buoys[i], wv = sampleOcean(bu.x, bu.z, this.time, this.port.waveScale, h.x, h.z);
        const blink = 0.68 + 0.32 * Math.sin(this.time * 3.1 + bu.phase);
        lightPos.set([bu.x, wv.y + 3.8, bu.z], (i + 7) * 3);
        lightCol.set(bu.isPort ? [2.0 * blink, 0.22 * blink, 0.14 * blink] : [0.2 * blink, 1.9 * blink, 0.62 * blink], (i + 7) * 3);
      }

      // PASS 1: Scene FBO
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFBO.fbo);
      gl.viewport(0, 0, this.renderW, this.renderH);
      gl.clearColor(0.02, 0.04, 0.06, 1.0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // Sky
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(this.skyProg.program);
      gl.uniform1f(this.skyProg.u.uTime, this.time); gl.uniform1i(this.skyProg.u.uStage, this.stage);
      gl.uniform1f(this.skyProg.u.uAspect, aspect); gl.uniform3fv(this.skyProg.u.uCamFwd, camFwd);
      gl.uniform3fv(this.skyProg.u.uCamRight, camRight); gl.uniform3fv(this.skyProg.u.uCamUp, camUp);
      gl.uniform1f(this.skyProg.u.uLightning, this.lightning);
      gl.bindVertexArray(this.quadVAO); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // Ocean
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.useProgram(this.oceanProg.program);
      gl.uniformMatrix4fv(this.oceanProg.u.uViewProj, false, this.matViewProj);
      gl.uniform2f(this.oceanProg.u.uCenter, Math.floor(b.x * 0.5) * 2.0, Math.floor((b.z - 35) * 0.5) * 2.0);
      gl.uniform2f(this.oceanProg.u.uHarborPos, h.x, h.z);
      gl.uniform2f(this.oceanProg.u.uBerthPos, h.berthX, h.berthZ);
      gl.uniform2f(this.oceanProg.u.uBerthHalf, h.berthHalfX, h.berthHalfZ);
      gl.uniform1f(this.oceanProg.u.uTime, this.time); gl.uniform1f(this.oceanProg.u.uWaveScale, this.port.waveScale);
      gl.uniform1i(this.oceanProg.u.uStage, this.stage); gl.uniform3fv(this.oceanProg.u.uCamPos, camPos);
      gl.uniform3f(this.oceanProg.u.uBoatPos, b.x, b.y, b.z); gl.uniform2f(this.oceanProg.u.uBoatFwd, fx, fz);
      gl.uniform1f(this.oceanProg.u.uBoatSpeed, b.u / 0.5144); gl.uniform1f(this.oceanProg.u.uWakeScale, sc.beam * 0.42);
      gl.uniform3fv(this.oceanProg.u.uLightPos, lightPos); gl.uniform3fv(this.oceanProg.u.uLightCol, lightCol);
      gl.uniform1f(this.oceanProg.u.uBeamAngle, this.beamAngle); gl.uniform3f(this.oceanProg.u.uLhPos, this.lighthouse.x, 0, this.lighthouse.z);
      gl.uniform1f(this.oceanProg.u.uLightning, this.lightning);
      gl.bindVertexArray(this.oceanMesh.vao); gl.drawElements(gl.TRIANGLES, this.oceanMesh.count, this.oceanMesh.indexType, 0);

      // 3D Objects
      gl.useProgram(this.objProg.program);
      gl.uniformMatrix4fv(this.objProg.u.uViewProj, false, this.matViewProj);
      gl.uniform1i(this.objProg.u.uStage, this.stage); gl.uniform3fv(this.objProg.u.uCamPos, camPos);
      gl.uniform3fv(this.objProg.u.uBoatLightPos, new Float32Array([...boatLightL, ...boatLightR]));
      gl.uniform3fv(this.objProg.u.uQuayLightPos, new Float32Array([...qL1, ...qL2, ...qL3]));
      gl.uniform3fv(this.objProg.u.uLhLightPos, lhLantern); gl.uniform1f(this.objProg.u.uLightning, this.lightning);

      // Active Ship (with player's chosen custom hull livery!)
      this.matModel.set(this.matBoat);
      const customLivery = (this.mission && this.mission.ship && this.mission.ship.liveryId && window.CAP_DATA)
        ? window.CAP_DATA.getLivery(this.mission.ship.liveryId).rgb : null;
      shipModel.parts.forEach((p, idx) => {
        this._drawMesh(this.objProg, p.mesh, p.tex, {
          flatColor: p.flatColor, tint: (idx === 0 && customLivery) ? customLivery : p.tint, rough: p.rough, metal: p.metal,
          emissive: p.nightEmissive || [0,0,0], emissiveStrength: this.stage >= 4 ? (p.nightEmissiveStrength || 0) : 0,
        });
      });

      // 3D Mooring Lines when Moored!
      if (b.moored) {
        const bowPt = m4.transformPoint(this.matBoat, -sc.beam * 0.4, 2.2, -sc.length * 0.42);
        const sternPt = m4.transformPoint(this.matBoat, -sc.beam * 0.4, 2.0, sc.length * 0.42);
        this._drawRope(bowPt, [h.x - 39.0, 4.4, bowPt[2] - 2.5]);
        this._drawRope(sternPt, [h.x - 39.0, 4.4, sternPt[2] + 2.5]);
      }

      // Harbor Terminal (bespoke per port: Marseille, Alger, Brest, Gibraltar, Dubai, Santos, Megahubs)
      const harborModel = this.activeHarbor || this._getHarborForStyle('marseille');
      for (const p of harborModel.parts) {
        const ox = p.offset ? p.offset[0] : 0, oy = p.offset ? p.offset[1] : 0, oz = p.offset ? p.offset[2] : 0;
        m4.compose(this.matModel, [h.x + ox, oy, h.z + oz], 0, 0, 0);
        this._drawMesh(this.objProg, p.mesh, p.tex, {
          flatColor: p.flatColor, tint: p.tint, rough: p.rough, metal: p.metal,
          emissive: p.nightEmissive || [0,0,0], emissiveStrength: this.stage >= 4 ? (p.nightEmissiveStrength || 0) : 0,
        });
      }

      // Lighthouse
      m4.compose(this.matModel, [this.lighthouse.x, -0.4, this.lighthouse.z], -0.22, 0, 0, lhScale, lhScale, lhScale);
      for (const p of this.lighthouseParts) {
        this._drawMesh(this.objProg, p.mesh, p.tex, {
          flatColor: p.flatColor, rough: p.rough, metal: p.metal,
          emissive: p.nightEmissive || [0,0,0], emissiveStrength: this.stage >= 4 ? (p.nightEmissiveStrength || 0) : 0,
        });
      }

      // Approach Buoys
      for (const bu of this.buoys) {
        const wv = sampleOcean(bu.x, bu.z, this.time, this.port.waveScale, h.x, h.z);
        const blink = 0.68 + 0.32 * Math.sin(this.time * 3.1 + bu.phase);
        m4.compose(this.matModel, [bu.x, wv.y + 0.05, bu.z], 0, Math.atan2(wv.nz, 1) * 0.7, Math.atan2(-wv.nx, 1) * 0.7);
        const col = bu.isPort ? [0.92,0.20,0.16] : [0.16,0.72,0.34], em = bu.isPort ? [1.0,0.16,0.12] : [0.14,1.0,0.42];
        if (this.stage === 1) this._drawMesh(this.objProg, this.buoyAsset.simple, this.textures.white, { flatColor: col });
        else {
          this._drawMesh(this.objProg, this.buoyAsset.body, this.textures.metal, { flatColor: col, tint: bu.isPort ? [1.15,0.48,0.42] : [0.45,0.92,0.58], rough: 0.55, metal: 0.55 });
          this._drawMesh(this.objProg, this.buoyAsset.bulb, this.textures.white, { flatColor: em, rough: 0.1, metal: 0, emissive: em, emissiveStrength: this.stage >= 4 ? (3.6 * blink) : 0 });
        }
      }

      // Rocks
      for (const rk of this.rocks) {
        const s = rk.r / 5.0; m4.compose(this.matModel, [rk.x, -0.5, rk.z], rk.rot, 0, 0, s, s, s);
        this._drawMesh(this.objProg, this.rockMeshes[rk.v], this.textures.rock, { flatColor: [0.34,0.37,0.40], rough: 0.85, metal: 0.05 });
      }

      // Volumetric Lighthouse Beam
      if (this.stage >= 5) {
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false); gl.useProgram(this.beamProg.program);
        gl.uniformMatrix4fv(this.beamProg.u.uViewProj, false, this.matViewProj);
        gl.uniform3fv(this.beamProg.u.uCamPos, camPos); gl.uniform1f(this.beamProg.u.uTime, this.time);
        m4.compose(this.matModel, lhLantern, this.beamAngle, -0.025, 0, 1.3, 1.15, 1.35);
        gl.uniformMatrix4fv(this.beamProg.u.uModel, false, this.matModel);
        gl.bindVertexArray(this.beamMesh.vao); gl.drawElements(gl.TRIANGLES, this.beamMesh.count, this.beamMesh.indexType, 0);
      }

      // Additive Light Halos, Thruster Jets & Spray
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);
      gl.useProgram(this.spriteProg.program);
      gl.uniformMatrix4fv(this.spriteProg.u.uViewProj, false, this.matViewProj);
      gl.uniform3fv(this.spriteProg.u.uCamRight, camRight); gl.uniform3fv(this.spriteProg.u.uCamUp, camUp);
      gl.bindVertexArray(this.quadVAO);
      const sp = (pos, sz, col, inten) => { gl.uniform3fv(this.spriteProg.u.uWorldPos, pos); gl.uniform1f(this.spriteProg.u.uSize, sz); gl.uniform3fv(this.spriteProg.u.uColor, col); gl.uniform1f(this.spriteProg.u.uIntensity, inten); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };

      if (this.stage >= 4) {
        sp(lhLantern, 18.0, [1.0,0.90,0.62], 1.55);
        [qL1, qL2, qL3, qL4, qL5].forEach((p) => sp(p, 5.2, [1.0,0.82,0.44], 1.0));
        sp(pierRed, 3.6, [1.0,0.18,0.14], 1.3); sp(pierGrn, 3.6, [0.18,1.0,0.48], 1.3);
        sp([h.x - 38.6, 5.6, h.z - 30], 2.8, [0.18,1.0,0.58], 1.15);
        sp([h.x - 38.6, 5.6, h.z + 18], 2.8, [0.18,1.0,0.58], 1.15);
        sp(boatLightL, 1.35, [1.0,0.80,0.40], 0.92); sp(boatLightR, 1.35, [1.0,0.80,0.40], 0.92);
        sp(boatMast, 1.05, [1.0,0.98,0.92], 1.05); sp(boatPort, 0.85, [1.0,0.18,0.14], 0.9); sp(boatStbd, 0.85, [0.16,1.0,0.44], 0.9);
        for (const eh of (harborModel.extraHalos || [])) {
          sp([h.x + eh.pos[0], eh.pos[1], h.z + eh.pos[2]], eh.size, eh.col, eh.inten);
        }
        for (const bu of this.buoys) {
          const wv = sampleOcean(bu.x, bu.z, this.time, this.port.waveScale, h.x, h.z);
          const blink = 0.68 + 0.32 * Math.sin(this.time * 3.1 + bu.phase);
          sp([bu.x, wv.y + 3.9, bu.z], 2.1, bu.isPort ? [1.0,0.18,0.14] : [0.18,1.0,0.46], 1.12 * blink);
        }
      }

      if (this.stage >= 2) {
        for (const p of this.particles) {
          const a = Math.sin((p.life / p.maxLife) * Math.PI) * (p.isWash ? 0.42 : 0.28);
          sp([p.x, p.y, p.z], p.size, p.isWash ? [0.68,0.88,0.96] : [0.55,0.64,0.70], a);
        }
      }

      if (this.stage >= 5) {
        gl.useProgram(this.rainProg.program);
        gl.uniformMatrix4fv(this.rainProg.u.uViewProj, false, this.matViewProj);
        gl.uniform3fv(this.rainProg.u.uCamPos, camPos); gl.uniform3fv(this.rainProg.u.uCamRight, camRight);
        gl.uniform1f(this.rainProg.u.uTime, this.time); gl.uniform3f(this.rainProg.u.uBoatPos, b.x, b.y, b.z);
        gl.bindVertexArray(this.rainMesh.vao); gl.drawElements(gl.TRIANGLES, this.rainMesh.count, gl.UNSIGNED_SHORT, 0);
      }

      gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);

      // PASS 2: Multi-Pass Optical Bloom
      if (this.stage >= 4) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFBO[0].fbo);
        gl.viewport(0, 0, this.bloomFBO[0].w, this.bloomFBO[0].h);
        gl.useProgram(this.brightProg.program);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sceneFBO.tex);
        gl.uniform1i(this.brightProg.u.uScene, 0); gl.uniform1f(this.brightProg.u.uThreshold, this.sceneFBO.hdr ? 0.96 : 0.74);
        gl.bindVertexArray(this.quadVAO); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        gl.useProgram(this.blurProg.program); gl.uniform1i(this.blurProg.u.uTex, 0);
        for (let pass = 0; pass < 2; pass++) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFBO[1].fbo); gl.bindTexture(gl.TEXTURE_2D, this.bloomFBO[0].tex);
          gl.uniform2f(this.blurProg.u.uDir, (1.4 + pass * 0.9) / this.bloomFBO[0].w, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFBO[0].fbo); gl.bindTexture(gl.TEXTURE_2D, this.bloomFBO[1].tex);
          gl.uniform2f(this.blurProg.u.uDir, 0, (1.4 + pass * 0.9) / this.bloomFBO[0].h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      }

      // PASS 3: Final Composite & ACES Filmic Grading
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.renderW, this.renderH);
      gl.useProgram(this.compositeProg.program);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sceneFBO.tex); gl.uniform1i(this.compositeProg.u.uScene, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.bloomFBO[0].tex); gl.uniform1i(this.compositeProg.u.uBloom, 1);
      gl.uniform1i(this.compositeProg.u.uStage, this.stage); gl.uniform1f(this.compositeProg.u.uTime, this.time);
      gl.bindVertexArray(this.quadVAO); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  return MaritimeEngine3D;
})();
