import { useMemo, useState, type ReactNode } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from "recharts";
import { FUEL_TYPES, KIND_META, byCategory, money, num, timeSeries, type Entry, type EntryKind, type FuelSegment, type Fueling, type Granularity } from "./lib";

export function Panel({ title, subtitle, right, children, className = "" }: { title: string; subtitle?: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-white/[0.07] bg-gradient-to-b from-zinc-900/80 to-zinc-950/80 min-w-0 p-3 sm:p-4 ${className}`}>
      <header className="mb-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold tracking-wide text-zinc-100">{title}</h3>
          {subtitle ? <p className="text-xs text-zinc-400">{subtitle}</p> : null}
        </div>
        {right}
      </header>
      {children}
    </section>
  );
}

export function Seg<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="inline-flex max-w-full flex-wrap rounded-lg border border-zinc-800 bg-black/40 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value===o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
            value === o.value ? "bg-amber-500 text-black shadow" : "text-zinc-400 hover:text-zinc-100"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const metricHelp: Record<string,string> = {
 "Consumo médio":"Distância dos trechos válidos dividida pelos litros repostos entre tanques cheios.",
 "Custo por km":"Custo dos trechos válidos dividido pela distância medida.",
 "Custo por km medido":"Custo dos trechos válidos dividido pela distância medida.",
 "Km por R$ 1":"Distância válida dividida pelo custo do trecho.",
 "Média por abastecimento":"Total pago dividido pelo número de registros.",
 "Preço médio ponderado":"Total pago por combustível líquido dividido pelos litros.",
 "Odômetro no abastecimento":"Leitura do painel na data selecionada, não distância percorrida.",
 "Distância entre registros":"Diferença entre os odômetros de referência.",
 "Média por intervalo":"Soma dos quilômetros válidos dividida pelo número de intervalos.",
 "Intervalo médio":"Soma dos dias dividida pelo número de intervalos.",
 "Média diária":"Distância acumulada dividida pelos dias dos intervalos válidos.",
 "Último consumo medido":"Último trecho válido entre tanques cheios.",
 "Autonomia nominal":"Capacidade do tanque multiplicada pelo consumo médio; estimativa, não nível atual.",
 "Média de litros":"Litros abastecidos divididos pelo número de abastecimentos líquidos.",
 "Litros":"Volume abastecido, não necessariamente consumido.",
};
export function MetricInfo({text}:{text:string}){
 const [open,setOpen]=useState(false);
 return <span className="relative inline-flex align-middle normal-case tracking-normal">
 <button type="button" aria-label="Entenda o cálculo" aria-expanded={open} title={text} onClick={e=>{e.stopPropagation();setOpen(v=>!v);}} onBlur={()=>setOpen(false)} className="inline-flex size-6 items-center justify-center rounded-full text-xs text-zinc-400 hover:bg-white/10 hover:text-amber-300 focus-visible:outline-2 focus-visible:outline-amber-400"><span className="grid size-4 place-items-center rounded-full border border-current font-serif italic">i</span></button>
 {open?<span role="status" className="absolute right-0 top-full z-50 w-52 rounded-lg border border-zinc-600 bg-zinc-950 p-2 text-left text-xs font-normal leading-relaxed text-zinc-100 shadow-xl">{text}</span>:null}
 </span>;
}
export function Kpi({label,value,hint,accent="#f59e0b",icon,onClick,info}:{label:string;value:string;hint?:string;accent?:string;icon?:ReactNode;onClick?:()=>void;info?:string}){
 const Tag=onClick?"button":"div";
 return <div className="relative min-w-0 rounded-xl border border-white/10 bg-zinc-900/70">
 <Tag onClick={onClick} className={`block h-full w-full min-w-0 rounded-xl p-2.5 text-left ${onClick?"cursor-pointer hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-amber-400":""}`}>
 <div className="flex items-center gap-1.5 pr-7 text-xs font-medium text-zinc-300">{icon}<span>{label}</span></div>
 <div className="mt-1 font-display text-xl font-bold tabular-nums text-zinc-50 sm:text-2xl" style={{borderLeft:"2px solid "+accent,paddingLeft:8}}>{value}</div>
 {hint?<div className="mt-1 text-xs text-zinc-400">{hint}</div>:null}
 {onClick?<div className="mt-1 text-xs text-amber-300">🔒 Consultar registros ›</div>:null}
 </Tag>
 {(info||metricHelp[label])?<div className="absolute right-1 top-1"><MetricInfo text={info||metricHelp[label]||""}/></div>:null}
 </div>;
}

export const tooltipStyle = {
  background: "rgba(9,9,11,0.95)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: 12,
  color: "#e4e4e7",
  fontSize: 12,
};
export const axis = { stroke: "#a1a1aa", fontSize: 11, tickLine: false, axisLine: false } as const;

/** Gastos por período (diário / mensal / anual), empilhados e interativos. */
export function SpendChart({ entries, height = 180, onInspect }: { entries: Entry[]; height?: number; onInspect?: (prefix:string, kind?:EntryKind)=>void }) {
  const [g, setG] = useState<Granularity>("mes");
  const [kind, setKind] = useState<"barra" | "area" | "linha">("barra");
  const [hidden, setHidden] = useState<Record<EntryKind, boolean>>({ combustivel: false, manutencao: false, outros: false });
  const data = useMemo(() => timeSeries(entries, g), [entries, g]);
  const total = data.reduce((s, d) => s + d.total, 0);
  const avg = data.length ? total / data.filter((d) => d.total > 0).length || 0 : 0;
  const kinds = Object.keys(KIND_META) as EntryKind[];
  const series = kinds.filter((k) => !hidden[k]);
  const common = { data, margin: { top: 4, right: 8, left: 0, bottom: 0 }, onClick: (event: {activeTooltipIndex?: number} | null) => { const index=event?.activeTooltipIndex; if(index!=null && data[index]) onInspect?.(data[index].key); } };
  const yFmt = (v: number) => (v >= 1000 ? `${num(v / 1000, 1)}k` : num(v));
  return (
    <Panel
      title="Gastos no período"
      subtitle={`${g === "dia" ? "Últimos 30 dias" : g === "semana" ? "Últimas 12 semanas" : g === "mes" ? "Últimos 12 meses" : "Por ano"} · total ${money(total)} · média ${money(avg)} por ${g === "dia" ? "dia com gasto" : g === "semana" ? "semana com gasto" : g === "mes" ? "mês com gasto" : "ano"}`}
      right={
        <div className="flex flex-wrap gap-2">
          <Seg value={g} onChange={setG} options={[{ value: "dia", label: "Diário" }, { value: "semana", label: "Semanal" }, { value: "mes", label: "Mensal" }, { value: "ano", label: "Anual" }]} />
          <Seg value={kind} onChange={setKind} options={[{ value: "barra", label: "Barras" }, { value: "area", label: "Área" }, { value: "linha", label: "Linha" }]} />
        </div>
      }
    >
      <div className="mb-3 flex flex-wrap gap-2">
        {kinds.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setHidden((h) => ({ ...h, [k]: !h[k] }))}
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition ${
              hidden[k] ? "border-zinc-800 text-zinc-600 line-through" : "border-zinc-700 text-zinc-200"
            }`}
          >
            <span className="h-2 w-2 rounded-full" style={{ background: KIND_META[k].color }} />
            {KIND_META[k].label}
          </button>
        ))}
      </div>
      <div style={{ height }} className={onInspect?"garage-chart-clickable":undefined}>
        <ResponsiveContainer width="100%" height="100%">
          {kind === "barra" ? (
            <BarChart {...common}>
              <CartesianGrid stroke="#27272a" vertical={false} />
              <XAxis dataKey="label" {...axis} interval="preserveStartEnd" />
              <YAxis {...axis} tickFormatter={yFmt} width={44} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v: number, n: string) => [money(v), KIND_META[n as EntryKind]?.label ?? n]} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
              {series.map((k, i) => (
                <Bar key={k} dataKey={k} stackId="a" maxBarSize={28} fill={KIND_META[k].color} radius={i === series.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]} animationDuration={700} />
              ))}
            </BarChart>
          ) : kind === "area" ? (
            <AreaChart {...common}>
              <defs>
                {kinds.map((k) => (
                  <linearGradient key={k} id={`ga-${k}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={KIND_META[k].color} stopOpacity={0.55} />
                    <stop offset="1" stopColor={KIND_META[k].color} stopOpacity={0.02} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid stroke="#27272a" vertical={false} />
              <XAxis dataKey="label" {...axis} interval="preserveStartEnd" />
              <YAxis {...axis} tickFormatter={yFmt} width={44} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v: number, n: string) => [money(v), KIND_META[n as EntryKind]?.label ?? n]} />
              {series.map((k) => (
                <Area key={k} type="monotone" dataKey={k} stackId="a" stroke={KIND_META[k].color} fill={`url(#ga-${k})`} strokeWidth={2} animationDuration={700} />
              ))}
            </AreaChart>
          ) : (
            <LineChart {...common}>
              <CartesianGrid stroke="#27272a" vertical={false} />
              <XAxis dataKey="label" {...axis} interval="preserveStartEnd" />
              <YAxis {...axis} tickFormatter={yFmt} width={44} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v: number, n: string) => [money(v), n === "total" ? "Total" : (KIND_META[n as EntryKind]?.label ?? n)]} />
              {series.map((k) => (
                <Line key={k} type="monotone" dataKey={k} stroke={KIND_META[k].color} strokeWidth={2.4} dot={{r:2}} activeDot={{ r: 5 }} animationDuration={700} />
              ))}
              <Line type="monotone" dataKey="total" stroke="#fafafa" strokeDasharray="4 4" strokeWidth={1.5} dot={false} />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}

/** Distribuição por categoria (rosca interativa). */
export function CategoryDonut({ entries, title = "Para onde vai o dinheiro", onInspect }: { entries: Entry[]; title?: string; onInspect?: (label:string)=>void }) {
  const data = useMemo(() => byCategory(entries), [entries]);
  const [active, setActive] = useState<number | null>(null);
  const total = data.reduce((s, d) => s + d.value, 0);
  const cur = active !== null ? data[active] : undefined;
  return (
    <Panel title={title} subtitle={onInspect?"Clique na categoria para consultar registros":"Passe o mouse ou toque nas fatias"}>
      {data.length === 0 ? (
        <Empty text="Sem gastos registrados ainda." />
      ) : (
        <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,150px)_minmax(0,1fr)]">
          <div className="relative h-[150px] garage-chart-pie-clickable">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="60%"
                  outerRadius="88%"
                  paddingAngle={2}
                  stroke="none"
                  onMouseEnter={(_, i) => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  onClick={(_, i) => {setActive(i);if(data[i])onInspect?.(data[i].name);}}
                  animationDuration={700}
                >
                  {data.map((d, i) => (
                    <Cell key={d.name} fill={d.color} opacity={active === null || active === i ? 1 : 0.35} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <div className="text-[10px] uppercase tracking-widest text-zinc-500">{cur ? cur.name : "Total"}</div>
              <div className="font-display text-xl font-bold text-zinc-50">{money(cur ? cur.value : total)}</div>
              {cur ? <div className="text-xs text-zinc-400">{num((cur.value / total) * 100, 1)}%</div> : null}
            </div>
          </div>
          <ul className="space-y-1.5">
            {data.slice(0, 8).map((d, i) => (
              <li
                key={d.name}
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                className={`flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-sm transition ${active === i ? "bg-white/5" : ""}`}
              >
                <button type="button" onClick={()=>onInspect?onInspect(d.name):setActive(i)} className="flex items-center gap-2 text-left text-zinc-300 hover:text-amber-300">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: d.color }} />
                  {d.name}
                </button>
                <span className="font-medium text-zinc-100">
                  {money(d.value)} <span className="text-xs text-zinc-400">({num((d.value / total) * 100, 0)}%)</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}

/** Evolução do consumo (km/l) e do custo por km. */
export function ConsumptionChart({ segments, accent = "#22c55e", onInspect }: { segments: FuelSegment[]; accent?: string; onInspect?: (date:string)=>void }) {
  const [metric, setMetric] = useState<"consumption" | "costPerKm">("consumption");
  const data = segments.map((s) => ({
    date:s.date,
    label: `${s.date.slice(8, 10)}/${s.date.slice(5, 7)}`,
    consumption: Number(s.consumption.toFixed(2)),
    costPerKm: Number(s.costPerKm.toFixed(3)),
    fuel: s.mixed ? "Mistura identificada" : (FUEL_TYPES[s.fuel_type]?.label ?? s.fuel_type),
    distance: s.distance,
  }));
  return (
    <Panel
      title={metric === "consumption" ? "Consumo (km/l)" : "Custo por km (R$)"}
      subtitle="Calculado de tanque cheio a tanque cheio"
      right={<Seg value={metric} onChange={setMetric} options={[{ value: "consumption", label: "km/l" }, { value: "costPerKm", label: "R$/km" }]} />}
    >
      {data.length === 0 ? (
        <Empty text="Sem trecho de consumo válido. Confira os odômetros e a confirmação de tanque cheio. A distância e os intervalos podem ser consultados mesmo sem tanque cheio." />
      ) : (
        <div className={onInspect?"h-[145px] garage-chart-clickable":"h-[145px]"}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} onClick={(e)=>{const i=e?.activeTooltipIndex;if(i!=null&&data[i])onInspect?.(data[i].date);}} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="gcons" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor={accent} stopOpacity={0.5} />
                  <stop offset="1" stopColor={accent} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#27272a" vertical={false} />
              <XAxis dataKey="label" {...axis} />
              <YAxis {...axis} width={44} domain={[0, "auto"]} />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(v: number) => (metric === "consumption" ? [`${num(v, 1)} km/l`, "Consumo"] : [money(v), "Custo/km"])}
                labelFormatter={(l, p) => {
                  const row = p?.[0]?.payload as { fuel?: string; distance?: number } | undefined;
                  return `${String(l)} · ${row?.fuel ?? ""} · ${num(row?.distance ?? 0)} km`;
                }}
              />
              <Bar dataKey={metric} fill={accent} maxBarSize={30} radius={[4,4,0,0]} animationDuration={450}/>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Panel>
  );
}

/** Preço por litro pago ao longo do tempo, por combustível. */
export function PriceChart({ fuelings }: { fuelings: Fueling[] }) {
  const types = [...new Set(fuelings.map((f) => f.fuel_type))];
  const data = [...fuelings]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((f) => ({ label: `${f.date.slice(8, 10)}/${f.date.slice(5, 7)}/${f.date.slice(2, 4)}`, [f.fuel_type]: f.price_per_liter }));
  return (
    <Panel title="Preço do litro" subtitle="Quanto você pagou em cada abastecimento">
      {data.length === 0 ? (
        <Empty text="Nenhum abastecimento registrado." />
      ) : (
        <div className="h-[160px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="#27272a" vertical={false} />
              <XAxis dataKey="label" {...axis} />
              <YAxis {...axis} width={44} domain={["auto", "auto"]} tickFormatter={(v: number) => num(v, 2)} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v: number, n: string) => [money(v), FUEL_TYPES[n as keyof typeof FUEL_TYPES]?.label ?? n]} />
              <Legend formatter={(v: string) => <span className="text-xs text-zinc-400">{FUEL_TYPES[v as keyof typeof FUEL_TYPES]?.label ?? v}</span>} />
              {types.map((t) => (
                <Line key={t} type="monotone" dataKey={t} stroke={FUEL_TYPES[t]?.color ?? "#f59e0b"} strokeWidth={2.2} connectNulls dot={{ r: 3 }} animationDuration={700} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Panel>
  );
}

/** Comparação de gastos entre veículos. */
export function VehicleCompare({ rows }: { rows: { name: string; combustivel: number; manutencao: number; outros: number; color: string }[] }) {
  return (
    <Panel title="Comparativo entre veículos" subtitle="Total gasto por tipo">
      <div className="h-[160px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 12, left: 8, bottom: 0 }}>
            <CartesianGrid stroke="#27272a" horizontal={false} />
            <XAxis type="number" {...axis} tickFormatter={(v: number) => (v >= 1000 ? `${num(v / 1000, 1)}k` : num(v))} />
            <YAxis type="category" dataKey="name" {...axis} width={110} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v: number, n: string) => [money(v), KIND_META[n as EntryKind]?.label ?? n]} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
            {(Object.keys(KIND_META) as EntryKind[]).map((k, i, arr) => (
              <Bar key={k} dataKey={k} stackId="v" maxBarSize={24} fill={KIND_META[k].color} radius={i === arr.length - 1 ? [0, 6, 6, 0] : [0, 0, 0, 0]} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}

export function Empty({ text }: { text: string }) {
  return <div className="flex min-h-20 items-center justify-center rounded-xl border border-dashed border-zinc-800 text-center text-sm px-3 py-3 text-zinc-400">{text}</div>;
}
