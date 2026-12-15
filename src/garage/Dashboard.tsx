import { useMemo, useState } from "react";
import { AlertTriangle, CalendarDays, CircleDollarSign, Fuel, Gauge, Pencil, Plus, Receipt, Trash2, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  EXPENSE_CATEGORIES,
  FUEL_TYPES,
  MAINTENANCE_CATEGORIES,
  buildEntries,
  currentKm,
  dateBR,
  fuelStats,
  money,
  num,
  todayISO,
  useGarage,
  vehicleName,
} from "./lib";
import { CategoryDonut, Empty, Kpi, Panel, Seg, SpendChart, VehicleCompare } from "./Charts";
import { CarCluster, MotoCluster, VehicleArt } from "./Visuals";
import { useActions } from "./Forms";
import { MaintenanceList, Plate, vehicleAlerts } from "./VehicleView";

// ---------------------------------------------------------------------------
// Painel geral
// ---------------------------------------------------------------------------
export function Dashboard({ userName }: { userName: string }) {
  const data = useGarage();
  const actions = useActions();
  const [vf, setVf] = useState<string>("todos");
  const filt = <T extends { vehicle_id: string | null }>(l: T[]) => (vf === "todos" ? l : l.filter((x) => x.vehicle_id === vf));
  const entries = useMemo(
    () => buildEntries(filt(data.fuelings), filt(data.maintenances), filt(data.expenses)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.fuelings, data.maintenances, data.expenses, vf],
  );
  const today = todayISO();
  const sum = (pred: (d: string) => boolean) => entries.filter((e) => pred(e.date)).reduce((s, e) => s + e.amount, 0);
  const monthTotal = sum((d) => d.startsWith(today.slice(0, 7)));
  const yearTotal = sum((d) => d.startsWith(today.slice(0, 4)));
  const todayTotal = sum((d) => d === today);
  const fuelMonth = entries.filter((e) => e.kind === "combustivel" && e.date.startsWith(today.slice(0, 7))).reduce((s, e) => s + e.amount, 0);
  const moto = data.vehicles.find((v) => v.type === "moto");
  const car = data.vehicles.find((v) => v.type === "carro");
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";

  const compare = data.vehicles.map((v) => {
    const e = buildEntries(
      data.fuelings.filter((x) => x.vehicle_id === v.id),
      data.maintenances.filter((x) => x.vehicle_id === v.id),
      data.expenses.filter((x) => x.vehicle_id === v.id),
    );
    const s = (k: string) => e.filter((x) => x.kind === k).reduce((a, b) => a + b.amount, 0);
    return { name: `${v.model}`, combustivel: s("combustivel"), manutencao: s("manutencao"), outros: s("outros"), color: v.color_hex ?? "#888" };
  });

  const allAlerts = data.vehicles.flatMap((v) => {
    const k = currentKm(v, data.fuelings, data.maintenances);
    const a = vehicleAlerts(v, data.maintenances, k);
    return [
      ...a.revs.filter((r) => r.state === "vencida" || (r.state === "proxima" && (r.remainingKm < 800 || r.daysLeft < 30))).map((r) => ({ v, text: `${r.rev.label} (${num(r.rev.km)} km)`, sev: r.state === "vencida" ? 2 : 1 })),
      ...a.plan.filter((p) => p.state === "vencido" || p.state === "atencao").map((p) => ({ v, text: p.item.title, sev: p.state === "vencido" ? 2 : 1 })),
      ...a.custom.map((m) => ({ v, text: `${m.title} (lembrete)`, sev: 1 })),
    ];
  });

  const recent = [
    ...data.fuelings.map((f) => ({ id: f.id, date: f.date, created: f.created_at, icon: <Fuel className="h-4 w-4 text-amber-400" />, title: `${FUEL_TYPES[f.fuel_type]?.label} · ${num(f.liters, 1)} L`, v: f.vehicle_id, amount: f.total })),
    ...data.maintenances.map((m) => ({ id: m.id, date: m.date, created: m.created_at, icon: <Wrench className="h-4 w-4 text-sky-400" />, title: m.title, v: m.vehicle_id, amount: m.cost })),
    ...data.expenses.map((e) => ({ id: e.id, date: e.date, created: e.created_at, icon: <Receipt className="h-4 w-4 text-fuchsia-400" />, title: e.description || EXPENSE_CATEGORIES[e.category]?.label, v: e.vehicle_id, amount: e.amount })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date) || b.created.localeCompare(a.created))
    .slice(0, 8);

  return (
    <div className="space-y-6">
      {/* HERO com os painéis dos veículos */}
      <section className="relative overflow-hidden rounded-3xl border border-white/[0.07] bg-zinc-950">
        <div className="absolute inset-0" style={{ background: "radial-gradient(800px 360px at 0% 0%, rgba(200,16,46,0.28), transparent 60%), radial-gradient(800px 360px at 100% 100%, rgba(159,195,230,0.18), transparent 60%)" }} />
        <div className="relative grid gap-4 p-5 sm:p-8 lg:grid-cols-[1fr_1.5fr] lg:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span className={`h-2 w-2 rounded-full ${data.live ? "animate-pulse bg-emerald-400" : "bg-zinc-600"}`} />
              {data.live ? "Sincronizado em tempo real" : "Conectando..."}
              {data.lastSync ? ` · ${data.lastSync.toLocaleTimeString("pt-BR")}` : ""}
            </div>
            <h1 className="mt-2 font-display text-4xl font-bold leading-tight text-white sm:text-5xl">
              {greet}, {userName.split(" ")[0]}.
            </h1>
            <p className="mt-2 max-w-md text-sm text-zinc-400">
              Sua garagem em um só lugar: gastos, consumo, revisões e manutenção de cada veículo.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button onClick={() => actions.newFueling(null)} className="bg-amber-500 font-semibold text-black hover:bg-amber-400">
                <Fuel className="mr-1.5 h-4 w-4" /> Abastecer
              </Button>
              <Button onClick={() => actions.newMaintenance(null)} variant="secondary" className="bg-zinc-800 text-zinc-100 hover:bg-zinc-700">
                <Wrench className="mr-1.5 h-4 w-4" /> Manutenção
              </Button>
              <Button onClick={() => actions.newExpense(null)} variant="secondary" className="bg-zinc-800 text-zinc-100 hover:bg-zinc-700">
                <Receipt className="mr-1.5 h-4 w-4" /> Gasto
              </Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <button onClick={() => moto && actions.openVehicle(moto.id)} className="group text-left">
              <MotoCluster odometer={moto ? currentKm(moto, data.fuelings, data.maintenances) : 0} accent={moto?.color_hex ?? "#e11d2e"} className="w-full transition group-hover:scale-[1.02]" />
              <div className="mt-1 text-center text-xs uppercase tracking-[0.25em] text-zinc-500">{moto ? `${moto.brand} ${moto.model}` : "Moto"}</div>
            </button>
            <button onClick={() => car && actions.openVehicle(car.id)} className="group text-left">
              <CarCluster odometer={car ? currentKm(car, data.fuelings, data.maintenances) : 0} className="w-full transition group-hover:scale-[1.02]" />
              <div className="mt-1 text-center text-xs uppercase tracking-[0.25em] text-zinc-500">{car ? `${car.brand} ${car.model}` : "Carro"}</div>
            </button>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-semibold text-zinc-100">Visão financeira</h2>
        <Seg
          value={vf}
          onChange={setVf}
          options={[{ value: "todos", label: "Todos" }, ...data.vehicles.map((v) => ({ value: v.id, label: v.model }))]}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Hoje" value={money(todayTotal)} icon={<CalendarDays className="h-3.5 w-3.5" />} accent="#22c55e" />
        <Kpi label="Este mês" value={money(monthTotal)} hint={`combustível ${money(fuelMonth)}`} icon={<CircleDollarSign className="h-3.5 w-3.5" />} />
        <Kpi label={`Ano ${today.slice(0, 4)}`} value={money(yearTotal)} hint={`média ${money(yearTotal / (new Date().getMonth() + 1))}/mês`} icon={<Gauge className="h-3.5 w-3.5" />} accent="#3b82f6" />
        <Kpi label="Alertas" value={String(allAlerts.length)} hint={allAlerts.length ? "serviços pedindo atenção" : "tudo em dia"} icon={<AlertTriangle className="h-3.5 w-3.5" />} accent={allAlerts.length ? "#ef4444" : "#22c55e"} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <SpendChart entries={entries} height={320} />
        <CategoryDonut entries={entries} />
      </div>

      {/* Veículos */}
      <div className="grid gap-4 md:grid-cols-2">
        {data.vehicles.map((v) => {
          const k = currentKm(v, data.fuelings, data.maintenances);
          const st = fuelStats(data.fuelings.filter((f) => f.vehicle_id === v.id));
          const al = allAlerts.filter((a) => a.v.id === v.id).length;
          const color = v.color_hex ?? "#999";
          return (
            <button
              key={v.id}
              onClick={() => actions.openVehicle(v.id)}
              className="group relative overflow-hidden rounded-2xl border border-white/[0.07] bg-zinc-900/70 p-5 text-left transition hover:border-white/20"
            >
              <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full opacity-25 blur-3xl transition group-hover:opacity-40" style={{ background: color }} />
              <div className="relative flex items-center gap-4">
                <div className="w-36 shrink-0 sm:w-44">
                  {v.photo_url ? (
                    <img src={v.photo_url} alt={vehicleName(v)} className="aspect-[4/3] w-full rounded-xl object-cover" />
                  ) : (
                    <VehicleArt type={v.type} color={color} className="w-full transition group-hover:translate-x-1" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.2em] text-zinc-500">{v.type === "moto" ? "Moto" : "Carro"} · {v.year}</div>
                    <div className="truncate font-display text-2xl font-bold text-zinc-50">
                      {v.brand} {v.model}
                    </div>
                  </div>
                  <Plate plate={v.plate} small />
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-400">
                    <span>{num(k)} km</span>
                    <span>{st.avgConsumption ? `${num(st.avgConsumption, 1)} km/l` : "consumo —"}</span>
                    {al ? <span className="text-amber-300">{al} alerta(s)</span> : <span className="text-emerald-400">em dia</span>}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
        <button onClick={actions.newVehicle} className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-700 text-zinc-400 transition hover:border-amber-500 hover:text-amber-300">
          <Plus className="h-6 w-6" /> Cadastrar veículo
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <VehicleCompare rows={compare} />
        </div>
        <Panel title="Alertas de manutenção" subtitle="Revisões e trocas próximas ou vencidas">
          {allAlerts.length === 0 ? (
            <Empty text="Nenhum alerta. Tudo em dia!" />
          ) : (
            <ul className="space-y-2">
              {allAlerts
                .sort((a, b) => b.sev - a.sev)
                .slice(0, 7)
                .map((a, i) => (
                  <li key={`${a.v.id}-${a.text}-${i}`}>
                    <button onClick={() => actions.openVehicle(a.v.id)} className="flex w-full items-center gap-3 rounded-lg bg-black/30 px-3 py-2 text-left text-sm hover:bg-white/5">
                      <span className={`h-2 w-2 rounded-full ${a.sev === 2 ? "bg-red-500" : "bg-amber-500"}`} />
                      <span className="flex-1 text-zinc-200">{a.text}</span>
                      <span className="text-xs text-zinc-500">{a.v.model}</span>
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </Panel>
        <Panel title="Atividade recente">
          {recent.length === 0 ? (
            <Empty text="Nada registrado ainda." />
          ) : (
            <ul className="space-y-2">
              {recent.map((r) => {
                const v = data.vehicles.find((x) => x.id === r.v);
                return (
                  <li key={r.id} className="flex items-center gap-3 rounded-lg bg-black/30 px-3 py-2 text-sm">
                    {r.icon}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-zinc-200">{r.title}</span>
                      <span className="block text-xs text-zinc-500">
                        {dateBR(r.date)}
                        {v ? ` · ${v.model}` : ""}
                      </span>
                    </span>
                    <span className="font-medium text-zinc-100">{money(r.amount)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lançamentos (financeiro completo)
// ---------------------------------------------------------------------------
export function Ledger() {
  const data = useGarage();
  const actions = useActions();
  const [vf, setVf] = useState("todos");
  const byV = <T extends { vehicle_id: string | null }>(l: T[]) => (vf === "todos" ? l : l.filter((x) => x.vehicle_id === vf));
  const fuel = byV(data.fuelings);
  const maints = byV(data.maintenances);
  const exps = byV(data.expenses);
  const vName = (id: string | null) => {
    const v = data.vehicles.find((x) => x.id === id);
    return v ? v.model : "Geral";
  };
  const tot = (l: number[]) => money(l.reduce((a, b) => a + b, 0));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Controle financeiro</h1>
          <p className="text-sm text-zinc-400">Todos os lançamentos: abastecimentos, manutenções e outros gastos.</p>
        </div>
        <Seg value={vf} onChange={setVf} options={[{ value: "todos", label: "Todos" }, ...data.vehicles.map((v) => ({ value: v.id, label: v.model }))]} />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Kpi label="Combustível" value={tot(fuel.map((f) => f.total))} accent="#f59e0b" />
        <Kpi label="Manutenção" value={tot(maints.map((m) => m.cost))} accent="#3b82f6" />
        <Kpi label="Outros" value={tot(exps.map((e) => e.amount))} accent="#a855f7" />
      </div>
      <Tabs defaultValue="fuel" className="space-y-4">
        <TabsList className="bg-zinc-900/70">
          <TabsTrigger value="fuel" className="text-zinc-400 data-[state=active]:bg-amber-500 data-[state=active]:text-black">Abastecimentos</TabsTrigger>
          <TabsTrigger value="maint" className="text-zinc-400 data-[state=active]:bg-amber-500 data-[state=active]:text-black">Manutenções</TabsTrigger>
          <TabsTrigger value="exp" className="text-zinc-400 data-[state=active]:bg-amber-500 data-[state=active]:text-black">Outros gastos</TabsTrigger>
        </TabsList>
        <TabsContent value="fuel">
          <Panel
            title="Abastecimentos"
            right={
              <Button size="sm" onClick={() => actions.newFueling(vf === "todos" ? null : vf)} className="bg-amber-500 text-black hover:bg-amber-400">
                <Plus className="mr-1 h-4 w-4" /> Novo
              </Button>
            }
          >
            {fuel.length === 0 ? (
              <Empty text="Nenhum abastecimento." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="border-b border-zinc-800 text-left text-[11px] uppercase tracking-widest text-zinc-500">
                      <th className="py-2 pr-3">Data</th>
                      <th className="pr-3">Veículo</th>
                      <th className="pr-3">Km</th>
                      <th className="pr-3">Combustível</th>
                      <th className="pr-3 text-right">Litros</th>
                      <th className="pr-3 text-right">Total</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {fuel.map((f) => (
                      <tr key={f.id} className="border-b border-zinc-900 text-zinc-200">
                        <td className="py-2.5 pr-3">{dateBR(f.date)}</td>
                        <td className="pr-3">{vName(f.vehicle_id)}</td>
                        <td className="pr-3">{num(f.km)}</td>
                        <td className="pr-3">{FUEL_TYPES[f.fuel_type]?.label}</td>
                        <td className="pr-3 text-right">{num(f.liters, 2)}</td>
                        <td className="pr-3 text-right font-medium">{money(f.total)}</td>
                        <td className="whitespace-nowrap text-right">
                          <RowActions onEdit={() => actions.editFueling(f)} onDelete={() => actions.remove("fuelings", f.id, "abastecimento")} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </TabsContent>
        <TabsContent value="maint">
          <MaintenanceList maints={maints} vehicleId={vf === "todos" ? null : vf} />
        </TabsContent>
        <TabsContent value="exp">
          <Panel
            title="Outros gastos"
            subtitle="IPVA, seguro, licenciamento, lavagem, pedágio..."
            right={
              <Button size="sm" onClick={() => actions.newExpense(vf === "todos" ? null : vf)} className="bg-amber-500 text-black hover:bg-amber-400">
                <Plus className="mr-1 h-4 w-4" /> Novo
              </Button>
            }
          >
            {exps.length === 0 ? (
              <Empty text="Nenhum gasto registrado." />
            ) : (
              <ul className="divide-y divide-zinc-900">
                {exps.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 py-2.5 text-sm">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: EXPENSE_CATEGORIES[e.category]?.color }} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-zinc-200">{e.description || EXPENSE_CATEGORIES[e.category]?.label}</span>
                      <span className="block text-xs text-zinc-500">
                        {dateBR(e.date)} · {EXPENSE_CATEGORIES[e.category]?.label} · {vName(e.vehicle_id)}
                      </span>
                    </span>
                    <span className="font-medium text-zinc-100">{money(e.amount)}</span>
                    <RowActions onEdit={() => actions.editExpense(e)} onDelete={() => actions.remove("expenses", e.id, "gasto")} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function RowActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <span className="inline-flex">
      <button onClick={onEdit} className="rounded p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200" aria-label="Editar">
        <Pencil className="h-3.5 w-3.5" />
      </button>
      <button onClick={onDelete} className="rounded p-1.5 text-zinc-500 hover:bg-red-500/10 hover:text-red-300" aria-label="Excluir">
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

// ---------------------------------------------------------------------------
// Lista de veículos (cadastro)
// ---------------------------------------------------------------------------
export function VehiclesPage() {
  const data = useGarage();
  const actions = useActions();
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Veículos</h1>
          <p className="text-sm text-zinc-400">Cadastre placa, proprietário, cor e quilometragem de cada veículo.</p>
        </div>
        <Button onClick={actions.newVehicle} className="bg-amber-500 font-semibold text-black hover:bg-amber-400">
          <Plus className="mr-1.5 h-4 w-4" /> Novo veículo
        </Button>
      </div>
      {data.vehicles.length === 0 ? (
        <Empty text="Nenhum veículo cadastrado." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.vehicles.map((v) => (
            <div key={v.id} className="overflow-hidden rounded-2xl border border-white/[0.07] bg-zinc-900/70">
              <div className="relative flex h-40 items-center justify-center" style={{ background: `radial-gradient(circle at 50% 80%, ${v.color_hex ?? "#666"}44, transparent 70%)` }}>
                {v.photo_url ? (
                  <img src={v.photo_url} alt={vehicleName(v)} className="h-full w-full object-cover" />
                ) : (
                  <VehicleArt type={v.type} color={v.color_hex ?? "#999"} className="h-36" />
                )}
              </div>
              <div className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display text-xl font-bold text-zinc-50">{vehicleName(v)}</div>
                    <div className="text-xs text-zinc-500">
                      {v.color || "—"} · {v.owner_name || "sem proprietário"}
                    </div>
                  </div>
                  <Plate plate={v.plate} small />
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => actions.openVehicle(v.id)} className="flex-1 bg-zinc-100 text-black hover:bg-white">
                    Abrir
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => actions.editVehicle(v)} className="bg-zinc-800 text-zinc-100 hover:bg-zinc-700">
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => actions.remove("vehicles", v.id, `o veículo ${vehicleName(v)} e todo o histórico`)} className="bg-zinc-800 text-red-300 hover:bg-red-500/20">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="text-xs text-zinc-500">Categorias de manutenção disponíveis: {Object.values(MAINTENANCE_CATEGORIES).map((c) => c.label).join(", ")}.</p>
    </div>
  );
}
