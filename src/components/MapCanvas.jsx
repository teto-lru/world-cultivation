import { useEffect, useRef } from 'react';
import { LAND, LINKS } from '../data/world.js';
import { clamp, launch, popBubble, reportedI } from '../game/engine.js';

/* 大陸の簡易ポリゴンを点描の地図に変換する(最初に1度だけ) */
let DOTS = null;
function landDots() {
  if (DOTS) return DOTS;
  DOTS = [];
  const m = document.createElement('canvas');
  m.width = 100; m.height = 50;
  const c = m.getContext('2d');
  c.fillStyle = '#fff';
  for (const poly of LAND) {
    c.beginPath();
    poly.forEach(([x, y], i) => (i ? c.lineTo(x / 10, y / 10) : c.moveTo(x / 10, y / 10)));
    c.fill();
  }
  const d = c.getImageData(0, 0, 100, 50).data;
  for (let j = 0; j < 50; j++) for (let i = 0; i < 100; i++) if (d[(j * 100 + i) * 4 + 3] > 128) DOTS.push([i * 10 + 5 + Math.sin(i * 7 + j) * 2, j * 10 + 5 + Math.cos(j * 5 + i) * 2]);
  return DOTS;
}

const nodeR = (d, k) => Math.max(9, (7 + Math.sqrt(d.pop0) * 0.4) * k);
const bubblePos = (G, b, k) => {
  const d = G.regs[b.i].d, rad = nodeR(d, k) + 16;
  return [d.x * k + Math.cos(b.a) * rad, d.y * k + Math.sin(b.a) * rad];
};

/** 色(#rrggbb)に透明度を付けて返す */
function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** 色(#rrggbb)を、明るさを変えて返す */
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.round(clamp(v * f, 0, 255));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

/** 不規則な縁をもつコロニーの形(ゆっくり揺らぐ) */
function colonyPath(cx, x, y, r, seed, t) {
  const n = 26;
  cx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const wob = 1 + 0.16 * Math.sin(a * 3 + seed + t * 0.4) + 0.1 * Math.sin(a * 7 - seed * 2 + t * 0.7) + 0.05 * Math.sin(a * 13 + seed * 3);
    const px = x + Math.cos(a) * r * wob, py = y + Math.sin(a) * r * wob;
    if (i) cx.lineTo(px, py); else cx.moveTo(px, py);
  }
  cx.closePath();
}

/** 世界地図。シャーレの上で菌が広がるように描く。状態 G は毎フレーム直接読み、操作時は onChange で画面全体を更新する */
export default function MapCanvas({ G, onSelect, onChange }) {
  const ref = useRef(null);
  const hover = useRef(-1);

  useEffect(() => {
    const cv = ref.current, cx = cv.getContext('2d'), dots = landDots();
    let W = 0, H = 0, dpr = 1, raf = 0;

    const fit = () => {
      const r = cv.getBoundingClientRect();
      dpr = window.devicePixelRatio || 1;
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    };

    const draw = (ts) => {
      raf = requestAnimationFrame(draw);
      const w = cv.getBoundingClientRect().width;
      if (Math.abs(w - W) > 0.5 || !cv.width) fit();
      const k = W / 1000, col = G.o.col, t = ts / 1000;
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx.clearRect(0, 0, W, H);

      // 寒天培地のような地の色と、縁の暗がり
      const bg = cx.createRadialGradient(W * 0.5, H * 0.5, H * 0.1, W * 0.5, H * 0.5, W * 0.62);
      bg.addColorStop(0, '#2b2716'); bg.addColorStop(1, '#17140c');
      cx.fillStyle = bg; cx.fillRect(0, 0, W, H);

      // 感染の広がり:感染地域のまわりの陸地が、じわじわと菌の色に染まる。死者の多い地域は黒ずむ
      const src = [];
      for (const r of G.regs) {
        const sh = reportedI(G, r), f = sh / r.d.pop, df = r.D / r.d.pop;
        if (sh > 1e-7 * r.d.pop || df > 0.0005) {
          src.push({ x: r.d.x * k, y: r.d.y * k, R: nodeR(r.d, k) * (2.4 + 10 * Math.sqrt(clamp(f * 3, 0, 1))), s: sh > 1e-7 * r.d.pop ? clamp(0.4 + f * 30, 0, 1) : 0, dead: clamp(df * 7, 0, 1) });
        }
      }
      for (const s of src) { // 地面ににじむ、うすい染み
        if (s.s <= 0) continue;
        const g = cx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.R);
        g.addColorStop(0, rgba(col, 0.2 * s.s)); g.addColorStop(1, rgba(col, 0));
        cx.fillStyle = g; cx.beginPath(); cx.arc(s.x, s.y, s.R, 0, 6.283); cx.fill();
      }
      const base = Math.max(1, 1.7 * k);
      dots.forEach(([dx, dy], di) => {
        const x = dx * k, y = dy * k;
        let inf = 0, dead = 0;
        for (const s of src) {
          const d = Math.hypot(x - s.x, y - s.y);
          if (d < s.R) { const w = (1 - d / s.R) ** 1.3; inf = Math.max(inf, w * s.s); dead = Math.max(dead, w * s.dead); }
        }
        if (inf < 0.02 && dead < 0.02) { cx.fillStyle = 'rgba(214,200,160,.24)'; cx.beginPath(); cx.arc(x, y, base, 0, 6.283); cx.fill(); return; }
        const pulse = 1 + 0.3 * Math.sin(t * 2 + di * 0.37) * inf;
        cx.fillStyle = dead > inf * 0.7 ? 'rgba(120,42,32,' + (0.35 + dead * 0.5) + ')' : rgba(col, 0.3 + inf * 0.65);
        cx.beginPath(); cx.arc(x, y, base * (1 + inf * 1.6) * pulse, 0, 6.283); cx.fill();
      });

      // 地域間の道。感染がつながると菌糸のように伸びる
      cx.lineCap = 'round';
      for (const [a, b, w2] of LINKS) {
        const A = G.regs[a], B = G.regs[b], cl = A.closed || B.closed;
        const infected = reportedI(G, A) > 1e-7 * A.d.pop || reportedI(G, B) > 1e-7 * B.d.pop;
        const x1 = A.d.x * k, y1 = A.d.y * k, x2 = B.d.x * k, y2 = B.d.y * k;
        if (cl) { cx.setLineDash([4, 5]); cx.strokeStyle = 'rgba(196,83,63,.6)'; cx.lineWidth = 1.2; }
        else if (infected) {
          cx.setLineDash([]); cx.strokeStyle = col + '88'; cx.lineWidth = 1.6;
        } else { cx.setLineDash([]); cx.strokeStyle = 'rgba(214,200,160,' + (0.06 + w2 * 0.1) + ')'; cx.lineWidth = 1; }
        cx.beginPath();
        if (infected && !cl) {
          const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, off = Math.sin(t * 0.6 + a + b) * 6 * k;
          cx.moveTo(x1, y1); cx.quadraticCurveTo(mx - (y2 - y1) * 0.08 + off, my + (x2 - x1) * 0.08 + off, x2, y2);
        } else { cx.moveTo(x1, y1); cx.lineTo(x2, y2); }
        cx.stroke();
      }
      cx.setLineDash([]);

      G.regs.forEach((r, i) => {
        const d = r.d, x = d.x * k, y = d.y * k, rad = nodeR(d, k), pop = d.pop;
        const shown = reportedI(G, r);
        const inf = shown / pop, dead = r.D / pop, imm = (r.R + r.V) / pop;

        // 土台:まだ感染していない人々(薄い紙色)
        cx.fillStyle = 'rgba(30,26,18,.9)'; cx.beginPath(); cx.arc(x, y, rad, 0, 6.283); cx.fill();
        if (r.S > 0) { cx.fillStyle = 'rgba(120,108,80,.55)'; cx.beginPath(); cx.arc(x, y, rad * Math.sqrt(clamp(r.S / pop, 0, 1)), 0, 6.283); cx.fill(); }
        // 免疫を得た人々(青みのある灰)
        if (imm > 0) { cx.strokeStyle = 'rgba(110,155,176,.75)'; cx.lineWidth = Math.max(2, rad * 0.18 * Math.sqrt(clamp(imm, 0, 1))); cx.beginPath(); cx.arc(x, y, rad * 0.86, 0, 6.283 * clamp(imm, 0, 1)); cx.stroke(); }

        // 感染:不規則に広がるコロニー、菌糸、胞子
        if (shown > 1e-7 * pop) {
          const cr = Math.max(4.5, rad * (0.3 + 1.0 * Math.sqrt(clamp(inf * 2.6, 0, 1))));
          // にじみ
          const halo = cx.createRadialGradient(x, y, cr * 0.5, x, y, cr * 2.1);
          halo.addColorStop(0, col + '66'); halo.addColorStop(1, col + '00');
          cx.fillStyle = halo; cx.beginPath(); cx.arc(x, y, cr * 2.1, 0, 6.283); cx.fill();
          // 菌糸
          cx.strokeStyle = col + '99'; cx.lineWidth = 1;
          const nh = Math.min(14, 4 + Math.round(inf * 60));
          for (let h = 0; h < nh; h++) {
            const a = (h / nh) * 6.283 + i + Math.sin(t * 0.3 + h) * 0.1, len = cr * (1.15 + 0.5 * Math.abs(Math.sin(h * 2.3 + i)) + 0.12 * Math.sin(t * 0.8 + h));
            cx.beginPath(); cx.moveTo(x + Math.cos(a) * cr * 0.9, y + Math.sin(a) * cr * 0.9);
            cx.quadraticCurveTo(x + Math.cos(a + 0.25) * len * 0.9, y + Math.sin(a + 0.25) * len * 0.9, x + Math.cos(a) * len, y + Math.sin(a) * len); cx.stroke();
          }
          // 本体
          colonyPath(cx, x, y, cr, i * 1.7, t); cx.fillStyle = col + 'e6'; cx.fill();
          colonyPath(cx, x, y, cr * 0.55, i * 2.3 + 1, t * 1.3); cx.fillStyle = shade(col, 0.62); cx.fill();
          cx.strokeStyle = shade(col, 1.25); cx.lineWidth = 1; colonyPath(cx, x, y, cr, i * 1.7, t); cx.stroke();
          // 漂う胞子
          const ns = Math.min(10, Math.ceil(inf * 80));
          cx.fillStyle = col + 'bb';
          for (let s = 0; s < ns; s++) {
            const ph = (t * 0.25 + s * 0.137 + i * 0.31) % 1, a = s * 2.4 + i, dist = cr * (1 + ph * 1.1);
            cx.globalAlpha = 1 - ph; cx.beginPath(); cx.arc(x + Math.cos(a) * dist, y + Math.sin(a) * dist, 1.2 + (s % 3) * 0.5, 0, 6.283); cx.fill();
          }
          cx.globalAlpha = 1;
        }

        // 縁取りと、死者(黒ずんだ壊死の弧)
        cx.lineWidth = 2.5; cx.strokeStyle = 'rgba(88,76,52,.9)'; cx.beginPath(); cx.arc(x, y, rad, 0, 6.283); cx.stroke();
        if (dead > 0) {
          cx.strokeStyle = '#7d2e25'; cx.lineWidth = 3.5;
          cx.beginPath(); cx.arc(x, y, rad, -1.5708, -1.5708 + 6.283 * clamp(dead * 1.4, 0, 1)); cx.stroke();
        }
        if (G.sel === i || (G.phase === 'pick' && hover.current === i)) {
          cx.strokeStyle = G.sel === i ? '#ebe3d0' : col; cx.lineWidth = 1.5; cx.setLineDash([5, 4]);
          cx.beginPath(); cx.arc(x, y, rad + 6, 0, 6.283); cx.stroke(); cx.setLineDash([]);
        }
        if (r.closed) {
          cx.setLineDash([3, 3]); cx.strokeStyle = '#c4533f'; cx.lineWidth = 1.5;
          cx.beginPath(); cx.arc(x, y, rad + 10, 0, 6.283); cx.stroke(); cx.setLineDash([]);
        }
        if (r.lock > 0) {
          cx.strokeStyle = 'rgba(212,162,58,.9)'; cx.lineWidth = 1.5;
          for (let l = 0; l < r.lock; l++) { cx.beginPath(); cx.arc(x, y, rad + 14 + l * 3.5, 0.6, 2.5); cx.stroke(); }
        }
        if (W > 520 || G.sel === i || hover.current === i) {
          cx.font = '700 ' + Math.max(11, 12.5 * k + 1.5) + 'px "Zen Kaku Gothic New",sans-serif'; cx.textAlign = 'center';
          cx.lineJoin = 'round'; cx.lineWidth = 3.5; cx.strokeStyle = 'rgba(14,11,7,.95)'; cx.strokeText(d.n, x, y + rad + 17);
          cx.fillStyle = '#f3ecd9'; cx.fillText(d.n, x, y + rad + 17);
        }
      });

      // DNAの泡(胞子のような粒)
      for (const b of G.bubbles) {
        const [x, y] = bubblePos(G, b, k), pr = 11 + Math.sin(t * 5 + b.a) * 1.4;
        cx.fillStyle = col + '30'; cx.strokeStyle = col; cx.lineWidth = 1.5;
        cx.beginPath(); cx.arc(x, y, pr, 0, 6.283); cx.fill(); cx.stroke();
        cx.fillStyle = '#ebe3d0'; cx.font = '600 11px "IBM Plex Mono",monospace'; cx.textAlign = 'center';
        cx.fillText('+' + b.v, x, y + 4);
      }
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [G]);

  /* クリック位置から、泡か地域かを判定する */
  const hit = (ev) => {
    const r = ref.current.getBoundingClientRect(), px = ev.clientX - r.left, py = ev.clientY - r.top, k = r.width / 1000;
    if (G.mode === 'out' && G.phase === 'run') {
      for (let n = G.bubbles.length - 1; n >= 0; n--) {
        const [x, y] = bubblePos(G, G.bubbles[n], k);
        if (Math.hypot(px - x, py - y) < 18) return { bubble: n };
      }
    }
    let best = -1, bd = 1e9;
    G.regs.forEach((rg, i) => {
      const dd = Math.hypot(px - rg.d.x * k, py - rg.d.y * k);
      if (dd < nodeR(rg.d, k) + 8 && dd < bd) { bd = dd; best = i; }
    });
    return { i: best };
  };

  const onPointerDown = (ev) => {
    const h = hit(ev);
    if (h.bubble != null) { popBubble(G, h.bubble); onChange(); return; }
    if (h.i < 0) return;
    if (G.phase === 'pick') { launch(G, h.i); onChange(); return; }
    G.sel = h.i; onSelect(h.i);
  };

  const onPointerMove = (ev) => {
    if (G.phase !== 'pick') return;
    const h = hit(ev);
    hover.current = h.i == null ? -1 : h.i;
  };

  return <canvas id="map" ref={ref} aria-label="世界地図" onPointerDown={onPointerDown} onPointerMove={onPointerMove} />;
}
