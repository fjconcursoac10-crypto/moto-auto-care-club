import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Fuel } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, Kpi, Panel, Seg, axis, tooltipStyle } from "./Charts";
import { Pager, usePages } from "./Pager";
import { periodSeries, vehicleSummary, type FillMetric, type PeriodRow } from "./metrics";
import type { Period } from "./periodos";
import {
  KIND_META,
  dateBR,
  money,
  num,
  type Expense,
  type Fueling,
  type Maintenance,
  type Vehicle,
} from "./lib";

const kmlText = (v: number | null, measured: boolean) =>
  v === null ? "—" : (measured ? "" : "≈ ") + num(v, 1) + " km/l";
const rsKm = (v: number | null) => (v === null ? "—" : "R$ " + num(v, 2));

const METRICS = {
  gastos: { label: "Gastos (R$)", format: (v: number) => money(v) },
  km: { label: "Km rodados", format: (v: number) => num(v) + " km" },
  liters: { label: "Litros", format: (v: number) => num(v, 1) + " L" },
  kml: { label: "Km por litro", format: (v: number) => num(v, 1) + " km/l" },
  costPerKm: { label: "R$ por km", format: (v: number) => "R$ " + num(v, 2) },
} as const;
type Metric = keyof typeof METRICS;

const PERIODS: Record<Period, { label: string; current: string; range: string }> = {
  semana: {
    label: "Semana",
    current: "Esta semana",
    range: "Últimas 12 semanas (segunda a domingo)",
  },
  mes: { label: "Mês", current: "Este mês", range: "Últimos 12 meses" },
  ano: { label: "Ano", current: "Este ano", range: "Ano a ano" },
};

function Stat({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-white/10 bg-black/30 p-2">
      <span className="block text-xs text-zinc-400">{label}</span>
      <strong
        className={`block font-display text-xl tabular-nums ${strong ? "text-amber-300" : "text-white"}`}
      >
        {value}
      </strong>
    </div>
  );
}

function LastFill({ row, kmNow }: { row: FillMetric; kmNow: number }) {
  const since = kmNow >= Number(row.f.km) ? kmNow - Number(row.f.km) : null;
  return (
    <>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Stat
          strong
          label="Rodados desde o abastecimento anterior"
          value={row.dist === null ? "—" : num(row.dist) + " km"}
        />
        <Stat label="Km por litro" value={kmlText(row.kml, row.measured)} />
        <Stat label="Custo de cada km" value={rsKm(row.costPerKm)} />
        <Stat label="Dias entre os dois" value={row.days === null ? "—" : String(row.days)} />
      </div>
      <p className="mt-2 text-sm text-zinc-300">
        {dateBR(row.f.date)} · painel {num(Number(row.f.km))} km · {num(Number(row.f.liters), 2)} L
        · {money(Number(row.f.total))}
        {row.prev
          ? ` · anterior em ${dateBR(row.prev.date)} com ${num(Number(row.prev.km))} km`
          : " · primeiro registro: a comparação começa no próximo"}
        {since ? ` · já rodou mais ${num(since)} km depois dele` : ""}
      </p>
    </>
  );
}

function periodValue(row: PeriodRow, metric: Metric) {
  return metric === "gastos" ? row.total : row[metric];
}

export function MetricsPanel({
  vehicle,
  fuelings,
  maintenances,
  expenses,
  kmNow,
  onNew,
  onEdit,
  onSpend,
}: {
  vehicle: Vehicle;
  fuelings: Fueling[];
  maintenances: Maintenance[];
  expenses: Expense[];
  kmNow: number;
  onNew: () => void;
  onEdit: (f: Fueling) => void;
  onSpend: (periodKey?: string) => void;
}) {
  const [period, setPeriod] = useState<Period>("mes");
  const [metric, setMetric] = useState<Metric>("gastos");
  const s = useMemo(
    () => vehicleSummary(fuelings, maintenances, expenses),
    [fuelings, maintenances, expenses],
  );
  const series = useMemo(
    () => periodSeries(fuelings, maintenances, expenses, period),
    [fuelings, maintenances, expenses, period],
  );
  const current = series[series.length - 1]!;
  const history = useMemo(() => [...s.rows].reverse(), [s.rows]);
  const fills = usePages(history, 5);
  const table = [...series].reverse().filter((r) => r.total > 0 || r.km > 0);
  const tablePages = usePages(table, 6);
  const name = vehicle.type === "moto" ? "moto" : "carro";
  const chart = series.map((r) => ({ ...r, value: periodValue(r, metric) }));
  const hasData = chart.some((r) => Number(r.value) > 0);

  return (
    <div className="space-y-3">
      <Panel
        title="Último abastecimento"
        right={
          <Button size="sm" onClick={onNew} className="bg-amber-400 text-black hover:bg-amber-300">
            <Fuel className="size-4" /> Abastecer
          </Button>
        }
      >
        {history[0] ? (
          <LastFill row={history[0]} kmNow={kmNow} />
        ) : (
          <Empty
            text={`Nenhum abastecimento deste ${name === "moto" ? "veículo (moto)" : "carro"}. Registre o primeiro para começar a medir.`}
          />
        )}
      </Panel>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Kpi
          label={`Total que ${name === "moto" ? "a moto" : "o carro"} já rodou`}
          value={num(kmNow) + " km"}
          hint="Odômetro mais recente registrado"
          accent="#a855f7"
        />
        <Kpi
          label="Rodados desde o 1º registro"
          value={num(s.km) + " km"}
          hint={s.fills + " abastecimentos"}
          accent="#38bdf8"
        />
        <Kpi
          label="Média km por litro"
          value={kmlText(s.kml, s.measured)}
          hint={s.measured ? "Medido entre tanques cheios" : "Estimativa pelos litros repostos"}
          accent="#22c55e"
        />
        <Kpi
          label="Combustível por km"
          value={rsKm(s.costPerKm)}
          hint={
            s.costPerKm
              ? money(s.costPerKm * 100) + " a cada 100 km"
              : "Precisa de 2 abastecimentos"
          }
        />
        <Kpi
          onClick={() => onSpend()}
          label="Gasto total"
          value={money(s.total)}
          hint={`Combustível ${money(s.fuelCost)}`}
        />
        <Kpi
          label="Manutenção e outros"
          value={money(s.maintCost + s.otherCost)}
          hint={`Manutenção ${money(s.maintCost)} · outros ${money(s.otherCost)}`}
          accent="#3b82f6"
        />
        <Kpi label="Litros abastecidos" value={num(s.liters, 1) + " L"} accent="#f59e0b" />
        <Kpi
          label="Custo total por km"
          value={rsKm(s.fullCostPerKm)}
          hint="Combustível + manutenção + outros"
          accent="#ef4444"
        />
      </div>

      <Panel
        title="Gráficos e comparativos"
        subtitle={PERIODS[period].range}
        right={
          <Seg
            value={period}
            onChange={(v) => {
              setPeriod(v);
              tablePages.setPage(0);
            }}
            options={(Object.keys(PERIODS) as Period[]).map((p) => ({
              value: p,
              label: PERIODS[p].label,
            }))}
          />
        }
      >
        <p className="mb-1 text-sm font-semibold text-zinc-100">{PERIODS[period].current}</p>
        <div className="mb-3 grid grid-cols-2 gap-2 lg:grid-cols-5">
          <Stat label="Gastos" value={money(current.total)} strong />
          <Stat label="Km rodados" value={num(current.km) + " km"} />
          <Stat label="Litros" value={num(current.liters, 1) + " L"} />
          <Stat label="Km por litro" value={kmlText(current.kml, current.measured)} />
          <Stat label="Combustível por km" value={rsKm(current.costPerKm)} />
        </div>
        <Seg
          value={metric}
          onChange={setMetric}
          options={(Object.keys(METRICS) as Metric[]).map((m) => ({
            value: m,
            label: METRICS[m].label,
          }))}
        />
        {hasData ? (
          <div className="mt-2 h-52 min-w-0 garage-chart-clickable">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chart}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                onClick={
                  metric === "gastos"
                    ? (e) => {
                        const row =
                          e?.activeTooltipIndex != null
                            ? chart[Number(e.activeTooltipIndex)]
                            : undefined;
                        if (row) onSpend(row.key);
                      }
                    : () => {}
                }
              >
                <CartesianGrid stroke="#27272a" vertical={false} />
                <XAxis dataKey="label" {...axis} interval="preserveStartEnd" />
                <YAxis {...axis} width={48} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  cursor={{ fill: "rgba(255,255,255,0.04)" }}
                  formatter={(v: number, n: string) => [METRICS[metric].format(v), n]}
                />
                {metric === "gastos" ? (
                  [
                    <Bar
                      key="f"
                      dataKey="fuelCost"
                      name={KIND_META.combustivel.label}
                      stackId="g"
                      fill={KIND_META.combustivel.color}
                      maxBarSize={30}
                    />,
                    <Bar
                      key="m"
                      dataKey="maintCost"
                      name={KIND_META.manutencao.label}
                      stackId="g"
                      fill={KIND_META.manutencao.color}
                      maxBarSize={30}
                    />,
                    <Bar
                      key="o"
                      dataKey="otherCost"
                      name={KIND_META.outros.label}
                      stackId="g"
                      fill={KIND_META.outros.color}
                      maxBarSize={30}
                    />,
                  ]
                ) : (
                  <Bar
                    dataKey="value"
                    name={METRICS[metric].label}
                    fill="#38bdf8"
                    maxBarSize={30}
                    radius={[4, 4, 0, 0]}
                  />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <Empty text="Sem dados neste intervalo para o indicador escolhido." />
        )}
        {table.length ? (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px] text-right text-sm tabular-nums text-zinc-200">
              <thead>
                <tr className="border-b border-zinc-800 text-xs text-zinc-400">
                  <th className="py-1 text-left">
                    {PERIODS[period].label}
                    {period === "semana" ? " de" : ""}
                  </th>
                  <th>Gastos</th>
                  <th>Km</th>
                  <th>Litros</th>
                  <th>Km/l</th>
                  <th>R$/km</th>
                </tr>
              </thead>
              <tbody>
                {tablePages.items.map((r) => (
                  <tr key={r.key} className="border-b border-zinc-900">
                    <td className="py-1.5 text-left">{r.label}</td>
                    <td>{money(r.total)}</td>
                    <td>{num(r.km)}</td>
                    <td>{num(r.liters, 1)}</td>
                    <td>{r.kml === null ? "—" : (r.measured ? "" : "≈ ") + num(r.kml, 1)}</td>
                    <td>{rsKm(r.costPerKm)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager {...tablePages} />
          </div>
        ) : null}
      </Panel>

      {history.length ? (
        <Panel
          title="De um abastecimento ao outro"
          subtitle="≈ indica estimativa (sem tanque cheio nas duas pontas). Toque para corrigir um registro."
        >
          <ul className="space-y-2">
            {fills.items.map((r) => (
              <li key={r.f.id}>
                <button
                  type="button"
                  onClick={() => onEdit(r.f)}
                  className="w-full rounded-lg border border-white/10 p-2 text-left text-sm hover:border-amber-400"
                >
                  <span className="flex flex-wrap justify-between gap-2">
                    <strong className="text-white">
                      {dateBR(r.f.date)} · {num(Number(r.f.km))} km no painel
                    </strong>
                    <strong className="text-amber-300">
                      {r.dist === null ? "1º registro" : "rodou " + num(r.dist) + " km"}
                    </strong>
                  </span>
                  <span className="mt-1 block text-xs text-zinc-400">
                    {num(Number(r.f.liters), 2)} L · {money(Number(r.f.total))} ·{" "}
                    {kmlText(r.kml, r.measured)} ·{" "}
                    {r.costPerKm === null ? "R$/km —" : rsKm(r.costPerKm) + " por km"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Pager {...fills} />
        </Panel>
      ) : null}
    </div>
  );
}
