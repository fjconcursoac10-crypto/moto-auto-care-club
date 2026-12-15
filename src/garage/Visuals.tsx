import { useEffect, useId, useState } from "react";

/** Valor que "respira" com o tempo, para os painéis parecerem vivos. */
function useLive(speed = 1) {
  const [t, setT] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const loop = (now: number) => {
      setT(((now - start) / 1000) * speed);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [speed]);
  return t;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const polar = (cx: number, cy: number, r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
};
const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const s = polar(cx, cy, r, a0);
  const e = polar(cx, cy, r, a1);
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${e.x} ${e.y}`;
};

// ---------------------------------------------------------------------------
// Painel digital da moto (inspirado em LCD esportivo)
// ---------------------------------------------------------------------------
export function MotoCluster({ odometer = 0, accent = "#e11d2e", className = "" }: { odometer?: number; accent?: string; className?: string }) {
  const id = useId().replace(/:/g, "");
  const t = useLive();
  const intro = clamp(t / 1.6, 0, 1);
  const sweep = intro < 1 ? Math.sin(intro * Math.PI) : 0;
  const rpm = clamp(sweep * 12 + (intro >= 1 ? 4.2 + Math.sin(t * 0.9) * 1.6 + Math.sin(t * 2.3) * 0.4 : 1.2), 0, 12);
  const speed = Math.round(intro >= 1 ? 62 + Math.sin(t * 0.9) * 22 : sweep * 240);
  const gear = speed < 20 ? 1 : speed < 35 ? 2 : speed < 50 ? 3 : speed < 65 ? 4 : speed < 80 ? 5 : 6;
  const bars = 48;
  const lit = Math.round((rpm / 12) * bars);
  return (
    <svg viewBox="0 0 560 300" className={className} role="img" aria-label="Painel digital da moto">
      <defs>
        <linearGradient id={`lcd${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b0f14" />
          <stop offset="1" stopColor="#05070a" />
        </linearGradient>
        <linearGradient id={`rim${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3a3f47" />
          <stop offset="0.5" stopColor="#111418" />
          <stop offset="1" stopColor="#2a2e34" />
        </linearGradient>
        <filter id={`glow${id}`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <path d="M40 30 Q40 10 60 10 L500 10 Q520 10 520 30 L540 250 Q542 290 500 290 L60 290 Q18 290 20 250 Z" fill={`url(#rim${id})`} />
      <path d="M56 34 Q56 24 66 24 L494 24 Q504 24 504 34 L522 244 Q524 274 494 274 L66 274 Q36 274 38 244 Z" fill={`url(#lcd${id})`} stroke="#1f2937" />
      {Array.from({ length: bars }).map((_, i) => {
        const x = 70 + i * 8.6;
        const h = 14 + Math.pow(i / bars, 1.6) * 34;
        const on = i < lit;
        const red = i >= bars * 0.83;
        return (
          <rect
            key={i}
            x={x}
            y={92 - h}
            width={5.6}
            height={h}
            rx={1}
            fill={on ? (red ? "#ff3b3b" : accent) : "#1a2129"}
            opacity={on ? 1 : 0.9}
            filter={on ? `url(#glow${id})` : undefined}
          />
        );
      })}
      {Array.from({ length: 13 }).map((_, i) => (
        <text key={i} x={72 + i * 34.4} y={108} fill={i >= 10 ? "#ff5a5a" : "#6b7685"} fontSize="10" fontFamily="Rajdhani, sans-serif" fontWeight={600}>
          {i}
        </text>
      ))}
      <text x={292} y={196} textAnchor="end" fill="#f5f7fa" fontSize="92" fontFamily="Rajdhani, sans-serif" fontWeight={700} filter={`url(#glow${id})`}>
        {speed}
      </text>
      <text x={300} y={196} fill="#8b95a3" fontSize="18" fontFamily="Rajdhani, sans-serif" fontWeight={600}>
        km/h
      </text>
      <rect x={398} y={128} width={78} height={78} rx={10} fill="#0e141b" stroke={accent} strokeOpacity={0.6} />
      <text x={437} y={192} textAnchor="middle" fill={accent} fontSize="66" fontFamily="Rajdhani, sans-serif" fontWeight={700} filter={`url(#glow${id})`}>
        {speed < 3 ? "N" : gear}
      </text>
      <text x={437} y={124} textAnchor="middle" fill="#6b7685" fontSize="10" fontFamily="Rajdhani, sans-serif" letterSpacing="2">
        GEAR
      </text>
      <text x={84} y={150} fill="#6b7685" fontSize="11" fontFamily="Rajdhani, sans-serif" letterSpacing="2">
        x1000 r/min
      </text>
      <text x={84} y={176} fill="#cbd5e1" fontSize="22" fontFamily="Rajdhani, sans-serif" fontWeight={600}>
        {rpm.toFixed(1)}
      </text>
      {Array.from({ length: 6 }).map((_, i) => (
        <rect key={i} x={84 + i * 16} y={228} width={12} height={18} rx={2} fill={i < 5 ? "#e5e7eb" : "#1a2129"} />
      ))}
      <text x={84} y={222} fill="#6b7685" fontSize="10" fontFamily="Rajdhani, sans-serif" letterSpacing="2">
        FUEL
      </text>
      <text x={290} y={244} textAnchor="middle" fill="#9aa4b2" fontSize="12" fontFamily="Rajdhani, sans-serif" letterSpacing="2">
        ODO
      </text>
      <text x={290} y={262} textAnchor="middle" fill="#e5e7eb" fontSize="20" fontFamily="Rajdhani, sans-serif" fontWeight={600}>
        {odometer.toLocaleString("pt-BR")} km
      </text>
      <circle cx={470} cy={240} r={6} fill="#22c55e" filter={`url(#glow${id})`} />
      <text x={456} y={244} textAnchor="end" fill="#22c55e" fontSize="11" fontFamily="Rajdhani, sans-serif" letterSpacing="1">
        HSTC
      </text>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Painel analógico do carro (dois relógios + computador de bordo)
// ---------------------------------------------------------------------------
function Dial({
  cx,
  cy,
  r,
  max,
  step,
  value,
  red,
  label,
  accent,
  id,
}: {
  cx: number;
  cy: number;
  r: number;
  max: number;
  step: number;
  value: number;
  red: number;
  label: string;
  accent: string;
  id: string;
}) {
  const a0 = -135;
  const a1 = 135;
  const ang = (v: number) => a0 + (clamp(v, 0, max) / max) * (a1 - a0);
  const ticks = [];
  for (let v = 0; v <= max; v += step / 2) {
    const major = Math.abs(v / step - Math.round(v / step)) < 1e-6;
    const p1 = polar(cx, cy, r - 4, ang(v));
    const p2 = polar(cx, cy, r - (major ? 18 : 10), ang(v));
    ticks.push(
      <line key={`t${v}`} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={v >= red ? "#ef4444" : "#d1d5db"} strokeWidth={major ? 2.6 : 1.2} />,
    );
    if (major) {
      const p = polar(cx, cy, r - 34, ang(v));
      ticks.push(
        <text key={`l${v}`} x={p.x} y={p.y + 5} textAnchor="middle" fill={v >= red ? "#f87171" : "#e5e7eb"} fontSize={r > 100 ? 15 : 13} fontFamily="Rajdhani, sans-serif" fontWeight={600}>
          {max > 50 ? v : v}
        </text>,
      );
    }
  }
  const n = polar(cx, cy, r - 14, ang(value));
  const tail = polar(cx, cy, -18, ang(value));
  return (
    <g>
      <circle cx={cx} cy={cy} r={r + 10} fill="#0a0c10" stroke="#3b4048" strokeWidth={4} />
      <circle cx={cx} cy={cy} r={r + 4} fill={`url(#face${id})`} />
      <path d={arc(cx, cy, r - 2, ang(red), a1)} stroke="#ef4444" strokeWidth={6} fill="none" opacity={0.85} />
      <path d={arc(cx, cy, r + 6, a0, ang(value))} stroke={accent} strokeWidth={3} fill="none" opacity={0.75} filter={`url(#g${id})`} />
      {ticks}
      <text x={cx} y={cy + r * 0.45} textAnchor="middle" fill="#9ca3af" fontSize={11} fontFamily="Rajdhani, sans-serif" letterSpacing="2">
        {label}
      </text>
      <line x1={tail.x} y1={tail.y} x2={n.x} y2={n.y} stroke="#ff4d2e" strokeWidth={3.4} strokeLinecap="round" filter={`url(#g${id})`} />
      <circle cx={cx} cy={cy} r={11} fill="#1f2329" stroke="#4b5563" />
    </g>
  );
}

export function CarCluster({ odometer = 0, accent = "#9fb4c8", className = "" }: { odometer?: number; accent?: string; className?: string }) {
  const id = useId().replace(/:/g, "");
  const t = useLive();
  const intro = clamp(t / 1.8, 0, 1);
  const sweep = intro < 1 ? Math.sin(intro * Math.PI) : 0;
  const rpm = intro < 1 ? sweep * 8 : 2.4 + Math.sin(t * 0.8) * 0.8 + Math.sin(t * 2.1) * 0.15;
  const speed = intro < 1 ? sweep * 220 : 74 + Math.sin(t * 0.8) * 18;
  return (
    <svg viewBox="0 0 620 300" className={className} role="img" aria-label="Painel de instrumentos do carro">
      <defs>
        <radialGradient id={`face${id}`}>
          <stop offset="0" stopColor="#1b2028" />
          <stop offset="1" stopColor="#07090c" />
        </radialGradient>
        <linearGradient id={`hood${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b2f36" />
          <stop offset="1" stopColor="#0c0e12" />
        </linearGradient>
        <filter id={`g${id}`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <path d="M20 150 Q20 20 160 16 L460 16 Q600 20 600 150 Q600 284 470 288 L150 288 Q20 284 20 150 Z" fill={`url(#hood${id})`} />
      <Dial cx={168} cy={154} r={112} max={8} step={1} value={rpm} red={6.5} label="x1000 RPM" accent={accent} id={id} />
      <Dial cx={452} cy={154} r={112} max={220} step={20} value={speed} red={260} label="km/h" accent={accent} id={id} />
      <rect x={268} y={196} width={84} height={58} rx={6} fill="#020304" stroke="#374151" />
      <text x={310} y={216} textAnchor="middle" fill="#9ca3af" fontSize="9" fontFamily="Rajdhani, sans-serif" letterSpacing="1.5">
        ODÔMETRO
      </text>
      <text x={310} y={236} textAnchor="middle" fill="#f97316" fontSize="15" fontFamily="Rajdhani, sans-serif" fontWeight={700} filter={`url(#g${id})`}>
        {odometer.toLocaleString("pt-BR")}
      </text>
      <text x={310} y={249} textAnchor="middle" fill="#6b7280" fontSize="9" fontFamily="Rajdhani, sans-serif">
        km
      </text>
      <g transform="translate(310 120)">
        <path d={arc(0, 0, 34, -60, 60)} stroke="#374151" strokeWidth={6} fill="none" />
        <path d={arc(0, 0, 34, -60, 25)} stroke={accent} strokeWidth={6} fill="none" filter={`url(#g${id})`} />
        <text x={0} y={-6} textAnchor="middle" fill="#9ca3af" fontSize="9" fontFamily="Rajdhani, sans-serif">
          ⛽
        </text>
        <text x={-34} y={18} fill="#6b7280" fontSize="9" fontFamily="Rajdhani, sans-serif">
          0
        </text>
        <text x={28} y={18} fill="#6b7280" fontSize="9" fontFamily="Rajdhani, sans-serif">
          1/1
        </text>
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Silhuetas dos veículos (na cor cadastrada)
// ---------------------------------------------------------------------------
export function MotoArt({ color = "#c8102e", className = "" }: { color?: string; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 400 230" className={className} role="img" aria-label="Ilustração da moto">
      <defs>
        <linearGradient id={`b${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.45" />
          <stop offset="0.35" stopColor={color} />
          <stop offset="1" stopColor="#000" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <ellipse cx="200" cy="212" rx="170" ry="9" fill="#000" opacity="0.35" />
      {[86, 316].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy={160} r={50} fill="#0d0f12" />
          <circle cx={cx} cy={160} r={38} fill="none" stroke="#2c3138" strokeWidth={3} />
          {Array.from({ length: 5 }).map((_, i) => {
            const a = (i * 72 * Math.PI) / 180;
            return <line key={i} x1={cx} y1={160} x2={cx + Math.cos(a) * 36} y2={160 + Math.sin(a) * 36} stroke="#9aa3ad" strokeWidth={4} />;
          })}
          <circle cx={cx} cy={160} r={24} fill="none" stroke={color} strokeWidth={3} opacity={0.9} />
          <circle cx={cx} cy={160} r={7} fill="#c0c6cc" />
        </g>
      ))}
      <path d="M316 160 L262 96" stroke="#c0c6cc" strokeWidth={9} strokeLinecap="round" />
      <path d="M86 160 L150 128 L210 136" stroke="#30353c" strokeWidth={10} strokeLinecap="round" fill="none" />
      <path d="M150 124 L200 120 L238 150 L206 168 L160 160 Z" fill="#2a2e34" />
      {Array.from({ length: 4 }).map((_, i) => (
        <path key={i} d={`M${206 + i * 7} 150 Q${214 + i * 7} 178 ${188 + i * 4} 190`} stroke="#b5bcc4" strokeWidth={4} fill="none" />
      ))}
      <path d="M180 190 L120 196 Q102 196 104 186" stroke="#6b7280" strokeWidth={8} strokeLinecap="round" fill="none" />
      <path d="M150 96 Q170 66 230 70 Q262 72 268 96 L240 120 L170 122 Q150 118 150 96 Z" fill={`url(#b${id})`} />
      <path d="M96 104 L150 96 L168 118 L104 118 Q92 112 96 104 Z" fill="#16181c" />
      <path d="M60 104 L100 104 L110 118 L70 118 Z" fill={`url(#b${id})`} />
      <circle cx="282" cy="92" r="16" fill="#1b1f24" stroke="#9aa3ad" strokeWidth={3} />
      <circle cx="285" cy="92" r="9" fill="#e0f2fe" opacity="0.9" />
      <path d="M248 72 L276 60 L292 64" stroke="#1b1f24" strokeWidth={6} strokeLinecap="round" fill="none" />
      <path d="M232 120 L268 112" stroke="#c0c6cc" strokeWidth={6} strokeLinecap="round" />
    </svg>
  );
}

export function CarArt({ color = "#b8bec6", className = "" }: { color?: string; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 400 200" className={className} role="img" aria-label="Ilustração do carro">
      <defs>
        <linearGradient id={`c${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.7" />
          <stop offset="0.3" stopColor={color} />
          <stop offset="0.75" stopColor={color} />
          <stop offset="1" stopColor="#000" stopOpacity="0.6" />
        </linearGradient>
        <linearGradient id={`w${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9bb4c9" />
          <stop offset="1" stopColor="#1c2632" />
        </linearGradient>
      </defs>
      <ellipse cx="200" cy="180" rx="178" ry="9" fill="#000" opacity="0.35" />
      <path
        d="M26 140 Q22 112 52 104 L110 96 Q140 58 190 52 L262 52 Q300 56 330 96 L360 102 Q382 108 380 132 L378 148 Q376 156 366 156 L36 156 Q26 154 26 140 Z"
        fill={`url(#c${id})`}
        stroke="#00000055"
      />
      <path d="M122 98 Q148 66 190 62 L224 62 L226 98 Z" fill={`url(#w${id})`} />
      <path d="M236 62 L262 62 Q290 66 314 98 L238 98 Z" fill={`url(#w${id})`} />
      <path d="M230 62 L232 150" stroke="#00000040" strokeWidth={2} />
      <path d="M40 120 L376 120" stroke="#ffffff30" strokeWidth={2} />
      <path d="M352 112 L378 116 L378 124 L354 122 Z" fill="#fef3c7" opacity="0.9" />
      <path d="M28 112 L44 110 L44 122 L28 124 Z" fill="#dc2626" opacity="0.9" />
      {[96, 300].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy={152} r={31} fill="#0d0f12" />
          <circle cx={cx} cy={152} r={20} fill="#9aa3ad" />
          {Array.from({ length: 6 }).map((_, i) => {
            const a = (i * 60 * Math.PI) / 180;
            return <line key={i} x1={cx} y1={152} x2={cx + Math.cos(a) * 18} y2={152 + Math.sin(a) * 18} stroke="#4b5563" strokeWidth={4} />;
          })}
          <circle cx={cx} cy={152} r={5} fill="#d1d5db" />
        </g>
      ))}
    </svg>
  );
}

export function VehicleArt({ type, color, className = "" }: { type: "moto" | "carro"; color: string; className?: string }) {
  return type === "moto" ? <MotoArt color={color} className={className} /> : <CarArt color={color} className={className} />;
}

export function Cluster({ type, odometer, accent, className = "" }: { type: "moto" | "carro"; odometer: number; accent: string; className?: string }) {
  return type === "moto" ? (
    <MotoCluster odometer={odometer} accent={accent} className={className} />
  ) : (
    <CarCluster odometer={odometer} accent={accent} className={className} />
  );
}
