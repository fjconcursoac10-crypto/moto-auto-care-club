import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { periodKey, periodKeys, periodLabel } from "./periodos";

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------
export type VehicleType = "moto" | "carro";

export interface Vehicle {
  id: string;
  user_id: string;
  type: VehicleType;
  brand: string;
  model: string;
  version: string | null;
  year: number;
  color: string;
  color_hex: string | null;
  plate: string;
  owner_name: string;
  current_km: number;
  fuel_tank: number | null;
  purchase_date: string | null;
  photo_url: string | null;
  notes: string | null;
  created_at: string;
}

export interface Fueling {
  id: string;
  vehicle_id: string;
  date: string;
  km: number;
  liters: number;
  price_per_liter: number;
  total: number;
  fuel_type: FuelType;
  full_tank: boolean;
  station: string | null;
  notes: string | null;
  created_at: string;
}

export interface Maintenance {
  id: string;
  vehicle_id: string;
  date: string;
  km: number;
  category: MaintenanceCategory;
  item_key: string | null;
  title: string;
  description: string | null;
  cost: number;
  shop: string | null;
  next_km: number | null;
  next_date: string | null;
  created_at: string;
}

export interface Expense {
  id: string;
  vehicle_id: string | null;
  date: string;
  category: ExpenseCategory;
  description: string | null;
  amount: number;
  created_at: string;
}

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  role: "admin" | "user";
  is_test: boolean;
  active: boolean;
  expires_at: string | null;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Catálogos
// ---------------------------------------------------------------------------
export const FUEL_TYPES = {
  gasolina_comum: { label: "Gasolina comum", color: "#f59e0b" },
  gasolina_aditivada: { label: "Gasolina aditivada", color: "#ef4444" },
  gasolina_premium: { label: "Gasolina premium", color: "#a855f7" },
  etanol: { label: "Etanol", color: "#22c55e" },
  etanol_aditivado: { label: "Etanol aditivado", color: "#14b8a6" },
  diesel: { label: "Diesel", color: "#64748b" },
  gnv: { label: "GNV", color: "#38bdf8" },
} as const;
export type FuelType = keyof typeof FUEL_TYPES;

export const MAINTENANCE_CATEGORIES = {
  oleo: { label: "Troca de óleo", color: "#f59e0b" },
  filtro: { label: "Filtros", color: "#eab308" },
  revisao: { label: "Revisão", color: "#3b82f6" },
  peca: { label: "Peças", color: "#8b5cf6" },
  pneu: { label: "Pneus", color: "#64748b" },
  freio: { label: "Freios", color: "#ef4444" },
  transmissao: { label: "Corrente / correia", color: "#f97316" },
  eletrica: { label: "Elétrica / bateria", color: "#06b6d4" },
  acessorio: { label: "Acessórios", color: "#ec4899" },
  servico: { label: "Mão de obra / serviço", color: "#10b981" },
  outro: { label: "Outros", color: "#94a3b8" },
} as const;
export type MaintenanceCategory = keyof typeof MAINTENANCE_CATEGORIES;

export const EXPENSE_CATEGORIES = {
  ipva: { label: "IPVA", color: "#f43f5e" },
  seguro: { label: "Seguro", color: "#6366f1" },
  licenciamento: { label: "Licenciamento", color: "#0ea5e9" },
  multa: { label: "Multa", color: "#dc2626" },
  lavagem: { label: "Lavagem / estética", color: "#22d3ee" },
  estacionamento: { label: "Estacionamento", color: "#a3a3a3" },
  pedagio: { label: "Pedágio", color: "#84cc16" },
  financiamento: { label: "Financiamento", color: "#d946ef" },
  outro: { label: "Outros", color: "#94a3b8" },
} as const;
export type ExpenseCategory = keyof typeof EXPENSE_CATEGORIES;

// ---------------------------------------------------------------------------
// Formatadores
// ---------------------------------------------------------------------------
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const money = (v: number) => brl.format(Number.isFinite(v) ? v : 0);
export const num = (v: number, d = 0) =>
  new Intl.NumberFormat("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }).format(
    Number.isFinite(v) ? v : 0,
  );
export const km = (v: number) => `${num(v)} km`;
export const dateBR = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
};
export const todayISO = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};
export const vehicleName = (v: Pick<Vehicle, "brand" | "model" | "year">) =>
  `${v.brand} ${v.model} ${v.year}`;
export const plateFmt = (p: string) => (p ? p.toUpperCase() : "Sem placa");

// ---------------------------------------------------------------------------
// Métricas de combustível (método tanque cheio a tanque cheio)
// ---------------------------------------------------------------------------
export interface FuelSegment {
  date: string;
  km: number;
  distance: number;
  liters: number;
  cost: number;
  consumption: number; // km/l
  costPerKm: number;
  fuel_type: FuelType;
  mixed?: boolean;
}

export interface FuelStats {
  segments: FuelSegment[];
  rejectedSegments: number;
  mixedSegments: number;
  totalSpent: number;
  totalLiters: number;
  distance: number;
  avgConsumption: number;
  bestConsumption: number;
  worstConsumption: number;
  costPerKm: number;
  avgPrice: number;
  lastPrice: number;
  fills: number;
  kmPerReal: number; // km rodados com R$ 1
  avgDistance: number; // km médios entre abastecimentos
  avgLitersPerFill: number;
  avgSpendPerFill: number;
  lastConsumption: number;
  estimatedConsumption: number;
  estimatedCostPerKm: number;
  estimatedDistance: number;
  estimatedLiters: number;
  lastEstimatedConsumption: number;
  lastVsAvg: number; // variação do último trecho em relação à média (ex.: 0,05 = 5% melhor)
  byFuel: { fuel_type: FuelType; consumption: number; costPerKm: number; distance: number; liters:number; cost:number; count:number }[];
}

export function fuelStats(list: Fueling[], from = "", until = ""): FuelStats {
  const history = [...list].filter(f=>!until||f.date<=until).sort((a, b) => a.date.localeCompare(b.date) || Number(a.km)-Number(b.km) || a.created_at.localeCompare(b.created_at));
  const sorted = history.filter(f=>!from||f.date>=from);
  const segments: FuelSegment[] = [];
  let anchor: Fueling | null = null;
  let accL = 0, accC = 0, invalid = false, rejectedSegments = 0;
  let previous: Fueling | null = null;
  const types = new Set<FuelType>();
  for (const f of history) {
    const km = Number(f.km), l = Number(f.liters), cost = Number(f.total);
    if (previous && km < Number(previous.km)) {
      if(anchor&&(!from||f.date>=from)) rejectedSegments++;
      anchor = null; accL = 0; accC = 0; invalid = false; types.clear();
    }
    previous = f;
    if (!anchor) {
      if (f.full_tank && Number.isFinite(km) && km >= 0) { anchor = f; types.add(f.fuel_type); }
      continue;
    }
    if (!Number.isFinite(km) || !Number.isFinite(l) || l <= 0 || !Number.isFinite(cost) || cost < 0 || f.fuel_type === "gnv") invalid = true;
    accL += l; accC += cost; types.add(f.fuel_type);
    if (f.full_tank) {
      const distance = km - Number(anchor.km);
      const consumption = distance / accL;
      // Conservative data-quality screen, not a manufacturer specification.
      if (!invalid && !types.has("gnv") && distance > 0 && Number.isFinite(consumption) && consumption <= 80 && consumption >= 1) {
        if(!from||f.date>=from) segments.push({date:f.date,km,distance,liters:accL,cost:accC,consumption,costPerKm:accC/distance,fuel_type:f.fuel_type,mixed:types.size>1});
      } else if(!from||f.date>=from) { rejectedSegments++; }
      anchor = Number.isFinite(km) && km>=0 ? f : null;
      accL=0;accC=0;invalid=false;types.clear();if(anchor)types.add(f.fuel_type);
    }
  }
  const totalSpent = sorted.reduce((s, f) => s + Number(f.total), 0);
  const totalLiters = sorted.filter(f=>f.fuel_type!=="gnv").reduce((s, f) => s + Number(f.liters), 0);
  const segDist = segments.reduce((s, x) => s + x.distance, 0);
  const segL = segments.reduce((s, x) => s + x.liters, 0);
  const segC = segments.reduce((s, x) => s + x.cost, 0);
  const last = sorted[sorted.length - 1];
  const byFuelMap = new Map<FuelType, { d: number; l: number; c: number; count:number }>();
  for (const s of segments) {
    if(s.mixed) continue;
    const cur = byFuelMap.get(s.fuel_type) ?? { d: 0, l: 0, c: 0, count:0 };
    cur.count++;
    cur.d += s.distance;
    cur.l += s.liters;
    cur.c += s.cost;
    byFuelMap.set(s.fuel_type, cur);
  }
  const cons = segments.map((s) => s.consumption);
  const lastSeg = segments[segments.length - 1];
  const avgCons = segL > 0 ? segDist / segL : 0;
  const gaps = history.slice(1).flatMap((f,i)=>{const prev=history[i];const d=Number(f.km)-Number(prev?.km);return (!from||f.date>=from)&&Number.isFinite(d)&&d>=0?[d]:[];});
  // Partial refills are a proxy only, never a measured tank-to-tank result.
  // Exclude intervals already measured and suspicious odometer/volume ratios.
  const proxies = history.slice(1).flatMap((f,i)=>{
    const prev=history[i]!;
    if((from&&f.date<from)||f.full_tank||f.fuel_type==="gnv"||prev.fuel_type!==f.fuel_type) return [];
    const d=Number(f.km)-Number(prev.km), l=Number(f.liters), c=Number(f.total);
    if(!Number.isFinite(d)||!Number.isFinite(l)||!Number.isFinite(c)||d<=0||l<=0||c<=0||d/l<1||d/l>80)return [];
    return [{d,l,c}];
  });
  const proxyD=proxies.reduce((n,x)=>n+x.d,0), proxyL=proxies.reduce((n,x)=>n+x.l,0), proxyC=proxies.reduce((n,x)=>n+x.c,0);
  const proxyLast=proxies[proxies.length-1];
  return {
    segments,
    estimatedConsumption:proxyL>0?proxyD/proxyL:0,
    estimatedCostPerKm:proxyD>0?proxyC/proxyD:0,
    estimatedDistance:proxyD, estimatedLiters:proxyL,
    lastEstimatedConsumption:proxyLast?proxyLast.d/proxyLast.l:0,
    rejectedSegments,
    mixedSegments: segments.filter(s=>s.mixed).length,
    totalSpent,
    totalLiters,
    distance: gaps.reduce((sum,d)=>sum+d,0),
    avgConsumption: avgCons,
    bestConsumption: cons.length ? Math.max(...cons) : 0,
    worstConsumption: cons.length ? Math.min(...cons) : 0,
    costPerKm: segDist > 0 ? segC / segDist : 0,
    avgPrice: totalLiters > 0 ? sorted.filter(f=>f.fuel_type!=="gnv").reduce((n,f)=>n+Number(f.total),0) / totalLiters : 0,
    lastPrice: last ? Number(last.price_per_liter) : 0,
    fills: sorted.length,
    kmPerReal: segC > 0 ? segDist / segC : 0,
    avgDistance: gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 0,
    avgLitersPerFill: sorted.some(f=>f.fuel_type!=="gnv") ? totalLiters / sorted.filter(f=>f.fuel_type!=="gnv").length : 0,
    avgSpendPerFill: sorted.length ? totalSpent / sorted.length : 0,
    lastConsumption: lastSeg ? lastSeg.consumption : 0,
    lastVsAvg: lastSeg && avgCons ? lastSeg.consumption / avgCons - 1 : 0,
    byFuel: [...byFuelMap.entries()].map(([fuel_type, v]) => ({
      fuel_type,
      consumption: v.l > 0 ? v.d / v.l : 0,
      costPerKm: v.d > 0 ? v.c / v.d : 0,
      distance: v.d,
      liters:v.l, cost:v.c, count:v.count,
    })),
  };
}

/** Quilometragem atual: o maior valor conhecido entre cadastro, abastecimentos e manutenções. */
export function currentKm(v: Vehicle, fuelings: Fueling[], maints: Maintenance[]) {
  let m = Number(v.current_km) || 0;
  for (const f of fuelings) if (f.vehicle_id === v.id && f.km > m) m = f.km;
  for (const x of maints) if (x.vehicle_id === v.id && x.km > m) m = x.km;
  return m;
}

// ---------------------------------------------------------------------------
// Lançamentos financeiros unificados (para os gráficos)
// ---------------------------------------------------------------------------
export type EntryKind = "combustivel" | "manutencao" | "outros";
export interface Entry {
  date: string;
  vehicle_id: string | null;
  kind: EntryKind;
  category: string;
  label: string;
  amount: number;
}
export const KIND_META: Record<EntryKind, { label: string; color: string }> = {
  combustivel: { label: "Combustível", color: "#f59e0b" },
  manutencao: { label: "Manutenção", color: "#3b82f6" },
  outros: { label: "Outros gastos", color: "#a855f7" },
};

export function buildEntries(f: Fueling[], m: Maintenance[], e: Expense[]): Entry[] {
  return [
    ...f.map((x) => ({
      date: x.date,
      vehicle_id: x.vehicle_id,
      kind: "combustivel" as const,
      category: x.fuel_type,
      label: FUEL_TYPES[x.fuel_type]?.label ?? x.fuel_type,
      amount: Number(x.total),
    })),
    ...m.map((x) => ({
      date: x.date,
      vehicle_id: x.vehicle_id,
      kind: "manutencao" as const,
      category: x.category,
      label: MAINTENANCE_CATEGORIES[x.category]?.label ?? x.category,
      amount: Number(x.cost),
    })),
    ...e.map((x) => ({
      date: x.date,
      vehicle_id: x.vehicle_id,
      kind: "outros" as const,
      category: x.category,
      label: EXPENSE_CATEGORIES[x.category]?.label ?? x.category,
      amount: Number(x.amount),
    })),
  ];
}

export type Granularity = "dia" | "semana" | "mes" | "ano";
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Série temporal empilhada por tipo de gasto. */
export function timeSeries(entries: Entry[], g: Granularity, ref = new Date()) {
  const buckets: { key: string; label: string; combustivel: number; manutencao: number; outros: number; total: number }[] =
    [];
  const index = new Map<string, number>();
  const add = (key: string, label: string) => {
    index.set(key, buckets.length);
    buckets.push({ key, label, combustivel: 0, manutencao: 0, outros: 0, total: 0 });
  };
  if (g === "semana") {
    const today = [ref.getFullYear(), String(ref.getMonth() + 1).padStart(2, "0"), String(ref.getDate()).padStart(2, "0")].join("-");
    for (const key of periodKeys("semana", [], today)) add(key, periodLabel(key, "semana"));
  } else if (g === "dia") {
    for (let i = 29; i >= 0; i--) {
      const d = new Date(ref);
      d.setDate(d.getDate() - i);
      d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
      const key = d.toISOString().slice(0, 10);
      add(key, `${key.slice(8, 10)}/${key.slice(5, 7)}`);
    }
  } else if (g === "mes") {
    for (let i = 11; i >= 0; i--) {
      const d = new Date(ref.getFullYear(), ref.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      add(key, `${MONTHS[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`);
    }
  } else {
    const years = entries.map((e) => Number(e.date.slice(0, 4)));
    const min = Math.min(ref.getFullYear() - 4, ...years);
    for (let y = min; y <= ref.getFullYear(); y++) add(String(y), String(y));
  }
  for (const e of entries) {
    const key = g === "semana" ? periodKey(e.date, "semana") : g === "dia" ? e.date.slice(0, 10) : g === "mes" ? e.date.slice(0, 7) : e.date.slice(0, 4);
    const i = index.get(key);
    if (i === undefined) continue;
    const b = buckets[i];
    if (!b) continue;
    b[e.kind] += e.amount;
    b.total += e.amount;
  }
  return buckets;
}

export function byCategory(entries: Entry[]) {
  const map = new Map<string, { name: string; value: number; color: string }>();
  for (const e of entries) {
    const color =
      e.kind === "combustivel"
        ? (FUEL_TYPES[e.category as FuelType]?.color ?? "#f59e0b")
        : e.kind === "manutencao"
          ? (MAINTENANCE_CATEGORIES[e.category as MaintenanceCategory]?.color ?? "#3b82f6")
          : (EXPENSE_CATEGORIES[e.category as ExpenseCategory]?.color ?? "#a855f7");
    const cur = map.get(e.label) ?? { name: e.label, value: 0, color };
    cur.value += e.amount;
    map.set(e.label, cur);
  }
  return [...map.values()].filter((x) => x.value > 0).sort((a, b) => b.value - a.value);
}

// ---------------------------------------------------------------------------
// Dados em tempo real
// ---------------------------------------------------------------------------
export interface GarageData {
  loading: boolean;
  vehicles: Vehicle[];
  fuelings: Fueling[];
  maintenances: Maintenance[];
  expenses: Expense[];
  lastSync: Date | null;
  live: boolean;
  reload: () => Promise<void>;
}

export function useGarageData(userId: string | null): GarageData {
  const [state, setState] = useState<Omit<GarageData, "reload" | "live">>({
    loading: true,
    vehicles: [],
    fuelings: [],
    maintenances: [],
    expenses: [],
    lastSync: null,
  });
  const [live, setLive] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reload = useCallback(async () => {
    if (!userId) return;
    const [v, f, m, e] = await Promise.all([
      supabase.from("vehicles").select("*").order("created_at"),
      supabase.from("fuelings").select("*").order("date", { ascending: false }),
      supabase.from("maintenances").select("*").order("date", { ascending: false }),
      supabase.from("expenses").select("*").order("date", { ascending: false }),
    ]);
    setState({
      loading: false,
      vehicles: (v.data ?? []) as Vehicle[],
      fuelings: ((f.data ?? []) as Fueling[]).map((x) => ({
        ...x,
        liters: Number(x.liters),
        total: Number(x.total),
        price_per_liter: Number(x.price_per_liter),
      })),
      maintenances: ((m.data ?? []) as Maintenance[]).map((x) => ({ ...x, cost: Number(x.cost) })),
      expenses: ((e.data ?? []) as Expense[]).map((x) => ({ ...x, amount: Number(x.amount) })),
      lastSync: new Date(),
    });
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    void reload();
    const schedule = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void reload(), 250);
    };
    const channel = supabase
      .channel(`garage-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "vehicles" }, schedule)
      .on("postgres_changes", { event: "*", schema: "public", table: "fuelings" }, schedule)
      .on("postgres_changes", { event: "*", schema: "public", table: "maintenances" }, schedule)
      .on("postgres_changes", { event: "*", schema: "public", table: "expenses" }, schedule)
      .subscribe((status) => setLive(status === "SUBSCRIBED"));
    return () => {
      if (timer.current) clearTimeout(timer.current);
      void supabase.removeChannel(channel);
    };
  }, [userId, reload]);

  return useMemo(() => ({ ...state, live, reload }), [state, live, reload]);
}

export const GarageContext = createContext<GarageData | null>(null);
export function useGarage() {
  const ctx = useContext(GarageContext);
  if (!ctx) throw new Error("GarageContext ausente");
  return ctx;
}

export function errMsg(e: unknown) {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return String(e);
}
