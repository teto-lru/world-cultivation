const COLONY_SPOTS = [[170, 130, 170, '#9db04a'], [30, 60, 84, '#c4533f'], [300, 30, 62, '#d4a23a'], [300, 250, 118, '#7a5aa0'], [90, 310, 76, '#9db04a'], [235, 365, 44, '#c4533f'], [10, 200, 38, '#d4a23a']];

/** 画面の飾り:培養皿で育つコロニー */
export default function Colonies() {
  return (
    <div className="colonies" aria-hidden="true">
      {COLONY_SPOTS.map(([x, y, s, c], i) => (
        <i key={i} className="col" style={{ left: x, top: y, width: s, height: s * (0.86 + (i % 3) * 0.08), '--c': c, '--d': i * 1.1 + 's' }} />
      ))}
    </div>
  );
}
