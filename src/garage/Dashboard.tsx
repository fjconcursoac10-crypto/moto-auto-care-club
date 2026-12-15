import { useMemo, useState } from "react";
import { Pager, usePages } from "./Pager";
import { ArrowUpRight, AlertTriangle, CalendarDays, CircleDollarSign, Fuel, Gauge, Pencil, Plus, Receipt, Trash2, Wrench } from "lucide-react";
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
import { VehicleArt } from "./Visuals";
import { HeroBackdrop } from "./Brand";
import { useActions } from "./Forms";
import { MaintenanceList, Plate, VehiclePortrait, vehicleAlerts } from "./VehicleView";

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

  const vehiclePages = usePages(data.vehicles, 4);
  return (
    <div className="space-y-3">
      <section className="relative isolate overflow-hidden rounded-2xl border border-white/10 bg-zinc-950">
        <HeroBackdrop className="pointer-events-none opacity-40" />
        <div className="relative grid gap-3 p-3 sm:p-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.2fr)] lg:items-center">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-400">Central de controle · Garagem Pro</p>
            <h1 className="mt-2 font-display text-3xl font-bold leading-tight text-white sm:text-4xl">{greet}, {userName.split(" ")[0]}.</h1>
            <p className="mt-1 text-sm leading-relaxed text-zinc-300">Acompanhe seus veículos, despesas e próximos serviços em um único lugar.</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-zinc-300">
              <span className="flex items-center gap-2" role="status"><span className={`size-2 rounded-full ${data.live ? "bg-emerald-400" : "bg-zinc-500"}`} />{data.live ? "Sincronização ativa" : "Conectando..."}{data.lastSync ? ` · ${data.lastSync.toLocaleTimeString("pt-BR")}` : ""}</span>
              <span>{data.vehicles.length} veículo(s)</span>
              <span className={allAlerts.length ? "text-amber-300" : "text-emerald-300"}>{allAlerts.length ? `${allAlerts.length} alertas` : "Sem alertas"}</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              <Button onClick={() => actions.newFueling(null)} className="h-11 bg-amber-400 font-semibold text-black hover:bg-amber-300"><Fuel className="size-4" /> Abastecer</Button>
              <Button onClick={() => actions.newMaintenance(null)} variant="secondary" className="h-11 border border-white/10 bg-zinc-800 text-zinc-100 hover:bg-zinc-700"><Wrench className="size-4" /> Manutenção</Button>
              <Button onClick={() => actions.newExpense(null)} variant="secondary" className="h-11 border border-white/10 bg-zinc-800 text-zinc-100 hover:bg-zinc-700"><Receipt className="size-4" /> Gasto</Button>
              <Button onClick={actions.newVehicle} variant="ghost" className="h-11 text-zinc-200 hover:bg-white/10"><Plus className="size-4" /> Veículo</Button>
            </div>
          </div>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            {data.vehicles.slice(0, 2).map((v) => (
              <div key={v.id} className="min-w-0 rounded-xl border border-white/10 bg-zinc-950/80 p-3">
                <VehiclePortrait vehicle={v} color={v.color_hex || "#888888"} />
                <button type="button" onClick={() => actions.openVehicle(v.id)} className="mt-2 flex w-full items-center gap-3 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-amber-400">
                  <span className="min-w-0 flex-1"><span className="block truncate text-base font-semibold text-white">{vehicleName(v)}</span><span className="block text-xs text-zinc-400">{v.year} · {num(currentKm(v, data.fuelings, data.maintenances))} km</span></span>
                  <ArrowUpRight className="size-5 shrink-0 text-amber-400" />
                </button>
              </div>
            ))}
            {data.vehicles.length === 0 ? <button onClick={actions.newVehicle} className="flex min-h-36 items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-600 text-zinc-200 sm:col-span-2"><Plus className="size-5" /> Cadastre seu primeiro veículo</button> : null}
          </div>
        </div>
      </section>

      <Tabs defaultValue="resumo" className="space-y-3">
        <TabsList className="flex h-auto w-full flex-wrap gap-1 rounded-xl border border-white/10 bg-zinc-900 p-1">
          {[["resumo","Visão financeira"],["combustivel","Combustível"],["garagem","Minha garagem"],["atividade","Alertas e atividade"]].map(([key,label])=><TabsTrigger key={key} value={key!} className="min-h-10 flex-1 whitespace-normal text-zinc-200 data-[state=active]:bg-amber-400 data-[state=active]:text-black">{label}</TabsTrigger>)}
        </TabsList>
        <TabsContent value="resumo" className="space-y-3">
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

      <div className="grid gap-3 lg:grid-cols-[1.5fr_1fr]">
        <SpendChart entries={entries} height={160} />
        <CategoryDonut entries={entries} />
      </div>


        </TabsContent>
        <TabsContent value="combustivel" className="space-y-3">
          <Panel title="Combustível em números" subtitle="Calculado automaticamente a cada abastecimento">
            {data.vehicles.length === 0 ? (
              <Empty text="Cadastre um veículo para ver as métricas." />
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {data.vehicles.map((v) => {
                  const st = fuelStats(data.fuelings.filter((f) => f.vehicle_id === v.id));
                  const mes = data.fuelings.filter((f) => f.vehicle_id === v.id && f.date.startsWith(today.slice(0, 7))).reduce((s, f) => s + f.total, 0);
                  const items: [string, string][] = [
                    ["Consumo médio", st.avgConsumption ? `${num(st.avgConsumption, 1)} km/l` : "—"],
                    ["Custo por km", st.costPerKm ? money(st.costPerKm) : "—"],
                    ["Km por R$ 1", st.kmPerReal ? `${num(st.kmPerReal, 2)} km` : "—"],
                    ["Combustível no mês", money(mes)],
                    ["Km entre abastecimentos", st.avgDistance ? `${num(st.avgDistance)} km` : "—"],
                    ["Preço médio do litro", st.avgPrice ? money(st.avgPrice) : "—"],
                  ];
                  return (
                    <button key={v.id} onClick={() => actions.openVehicle(v.id)} className="rounded-xl border border-white/[0.06] bg-black/30 p-4 text-left transition hover:border-amber-500/40">
                      <div className="mb-3 flex items-center justify-between">
                        <div className="flex items-center gap-2 font-display text-lg font-semibold text-zinc-100">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ background: v.color_hex ?? "#999" }} />
                          {v.brand} {v.model}
                        </div>
                        <span className="text-xs text-zinc-500">{st.fills} abastecimentos</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {items.map(([a, b]) => (
                          <div key={a} className="rounded-lg bg-white/[0.03] px-2 py-2">
                            <div className="font-display text-base font-bold text-zinc-50">{b}</div>
                            <div className="text-[10px] uppercase leading-tight tracking-wider text-zinc-500">{a}</div>
                          </div>
                        ))}
                      </div>
                      {st.lastConsumption ? (
                        <div className={`mt-2 text-xs ${st.lastVsAvg >= 0 ? "text-emerald-300" : "text-red-300"}`}>
                          Último trecho: {num(st.lastConsumption, 1)} km/l ({st.lastVsAvg >= 0 ? "▲" : "▼"} {num(Math.abs(st.lastVsAvg) * 100, 1)}% vs. média)
                        </div>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}
          </Panel>
        </TabsContent>
        <TabsContent value="garagem">
      {/* Veículos */}
      <div className="grid gap-3 md:grid-cols-2">
        {vehiclePages.items.map((v) => {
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
                <div className="w-24 shrink-0 sm:w-32">
                  {v.photo_url ? (
                    <img src={v.photo_url} alt={vehicleName(v)} className="aspect-[4/3] w-full rounded-xl object-cover" />
                  ) : (
                    <VehicleArt type={v.type} color={color} className="w-full transition group-hover:translate-x-1" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.2em] text-zinc-500">{v.type === "moto" ? "Moto" : "Carro"} · {v.year}</div>
                    <div className="break-words font-display text-xl font-bold text-zinc-50">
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
        <button onClick={actions.newVehicle} className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-700 text-zinc-400 transition hover:border-amber-500 hover:text-amber-300">
          <Plus className="h-6 w-6" /> Cadastrar veículo
        </button>
      </div>


          <Pager {...vehiclePages} />
        </TabsContent>
        <TabsContent value="atividade">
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

        </TabsContent>
      </Tabs>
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
  const fuelPages = usePages(fuel, 5);
  const expensePages = usePages(exps, 4);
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
        <Seg value={vf} onChange={(value) => { setVf(value); fuelPages.setPage(0); expensePages.setPage(0); }} options={[{ value: "todos", label: "Todos" }, ...data.vehicles.map((v) => ({ value: v.id, label: v.model }))]} />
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
                    {fuelPages.items.map((f) => (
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
          <Pager {...fuelPages} />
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
                {expensePages.items.map((e) => (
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
          <Pager {...expensePages} />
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
