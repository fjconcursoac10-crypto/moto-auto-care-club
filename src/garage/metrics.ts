import { fuelStats, todayISO, type Expense, type Fueling, type Maintenance } from "./lib";
import { periodKey, periodKeys, periodLabel, type Period } from "./periodos";

/** Resultado de cada abastecimento em relação ao anterior. Receba sempre UM veículo por vez. */
export interface FillMetric {
  f: Fueling;
  prev: Fueling | null;
  /** km rodados desde o abastecimento anterior (null no primeiro ou com odômetro fora de ordem) */
  dist: number | null;
  days: number | null;
  kml: number | null;
  costPerKm: number | null;
  /** true = calculado entre tanques cheios; false = estimativa pelos litros repostos */
  measured: boolean;
}

const plausible = (kml: number) => Number.isFinite(kml) && kml >= 1 && kml <= 80;

export function fillMetrics(fuelings: Fueling[]): FillMetric[] {
  const sorted = [...fuelings].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      Number(a.km) - Number(b.km) ||
      a.created_at.localeCompare(b.created_at),
  );
  const segments = fuelStats(sorted).segments;
  return sorted.map((f, i) => {
    const prev = sorted[i - 1] ?? null;
    const diff = prev ? Number(f.km) - Number(prev.km) : NaN;
    const dist = Number.isFinite(diff) && diff >= 0 ? diff : null;
    const days = prev
      ? Math.round(
          (Date.parse(f.date.slice(0, 10)) - Date.parse(prev.date.slice(0, 10))) / 86400000,
        )
      : null;
    const seg = f.full_tank
      ? segments.find((s) => s.date === f.date && s.km === Number(f.km))
      : undefined;
    let kml: number | null = null;
    let costPerKm: number | null = null;
    if (seg) {
      kml = seg.consumption;
      costPerKm = seg.costPerKm;
    } else if (
      dist &&
      f.fuel_type !== "gnv" &&
      prev?.fuel_type !== "gnv" &&
      plausible(dist / Number(f.liters))
    ) {
      kml = dist / Number(f.liters);
      costPerKm = Number(f.total) / dist;
    }
    return { f, prev, dist, days, kml, costPerKm, measured: !!seg };
  });
}

export interface Summary {
  km: number;
  liters: number;
  fuelCost: number;
  maintCost: number;
  otherCost: number;
  total: number;
  fills: number;
  kml: number | null;
  costPerKm: number | null;
  measured: boolean;
}

/** Soma um recorte. km/l e R$/km: usa trechos medidos; sem eles, estima pelos litros repostos. */
function summarize(
  rows: FillMetric[],
  maints: Maintenance[],
  expenses: Expense[],
  segments: ReturnType<typeof fuelStats>["segments"],
): Summary {
  const sum = <T>(list: T[], value: (x: T) => number) => list.reduce((n, x) => n + value(x), 0);
  const km = sum(rows, (r) => r.dist ?? 0);
  const liters = sum(
    rows.filter((r) => r.f.fuel_type !== "gnv"),
    (r) => Number(r.f.liters),
  );
  const fuelCost = sum(rows, (r) => Number(r.f.total));
  const maintCost = sum(maints, (m) => Number(m.cost));
  const otherCost = sum(expenses, (e) => Number(e.amount));
  const measured = segments.length > 0;
  const usable = rows.filter((r) => r.kml !== null && r.dist);
  const dist = measured ? sum(segments, (s) => s.distance) : sum(usable, (r) => r.dist!);
  const used = measured ? sum(segments, (s) => s.liters) : sum(usable, (r) => Number(r.f.liters));
  const paid = measured ? sum(segments, (s) => s.cost) : sum(usable, (r) => Number(r.f.total));
  return {
    km,
    liters,
    fuelCost,
    maintCost,
    otherCost,
    total: fuelCost + maintCost + otherCost,
    fills: rows.length,
    kml: used > 0 ? dist / used : null,
    costPerKm: dist > 0 ? paid / dist : null,
    measured,
  };
}

export function vehicleSummary(fuelings: Fueling[], maints: Maintenance[], expenses: Expense[]) {
  const rows = fillMetrics(fuelings);
  const all = summarize(rows, maints, expenses, fuelStats(fuelings).segments);
  // Custo total por km: só o que foi gasto depois do primeiro odômetro registrado.
  const start = rows[0]?.f.date;
  const since = start
    ? rows.slice(1).reduce((n, r) => n + Number(r.f.total), 0) +
      maints.filter((m) => m.date >= start).reduce((n, m) => n + Number(m.cost), 0) +
      expenses.filter((e) => e.date >= start).reduce((n, e) => n + Number(e.amount), 0)
    : 0;
  return { ...all, rows, fullCostPerKm: all.km > 0 ? since / all.km : null };
}

export type PeriodRow = Summary & { key: string; label: string };

/** Série por semana, mês ou ano. A distância entra no período do abastecimento que a encerrou. */
export function periodSeries(
  fuelings: Fueling[],
  maints: Maintenance[],
  expenses: Expense[],
  period: Period,
  today = todayISO(),
): PeriodRow[] {
  const rows = fillMetrics(fuelings);
  const segments = fuelStats(fuelings).segments;
  const dates = [...fuelings, ...maints, ...expenses].map((x) => x.date);
  return periodKeys(period, dates, today).map((key) => {
    const inside = (date: string) => periodKey(date, period) === key;
    return {
      key,
      label: periodLabel(key, period),
      ...summarize(
        rows.filter((r) => inside(r.f.date)),
        maints.filter((m) => inside(m.date)),
        expenses.filter((e) => inside(e.date)),
        segments.filter((s) => inside(s.date)),
      ),
    };
  });
}
