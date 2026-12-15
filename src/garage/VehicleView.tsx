import {VehicleValuation} from "./VehicleValuation";
import { PanelReadings } from "./PanelReadings";
import { TechnicalCenter } from "./TechnicalCenter";
import { fillLabel, fillStatus, fillColors, fuelIntervals, intervalLabel } from "./fillStatus";
import { MileageMonitor } from "./MileageMonitor";
import { dateRange } from "./fuelFilters";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { FuelReports } from "./FuelReports";
import { FuelDashboard } from "./FuelDashboard";
import { useMemo, useState } from "react";
import { Pager, usePages } from "./Pager";
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  CircleDollarSign,
  Droplets,
  ExternalLink,
  Fuel,
  Gauge,
  Lightbulb,
  Pencil,
  Plus,
  Receipt,
  Route,
  Search,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Wrench,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  FUEL_TYPES,
  MAINTENANCE_CATEGORIES,
  buildEntries,
  currentKm,
  dateBR,
  fuelStats,
  money,
  num,
  plateFmt,
  todayISO,
  useGarage,
  vehicleName,
  type Fueling,
  type Maintenance,
  type MaintenanceCategory,
  type Vehicle,
} from "./lib";
import { knowledgeFor, warrantyStatus, type PlanItem, type Revision, type VehicleKB } from "./knowledge";
import { CategoryDonut, ConsumptionChart, Empty, Kpi, MetricInfo, Panel, PriceChart, SpendChart } from "./Charts";
import { VehicleArt } from "./Visuals";
import { VehicleModel3D } from "./VehicleModel3D";
import { useActions } from "./Forms";

// ---------------------------------------------------------------------------
// Cálculo de status do plano de manutenção e das revisões
// ---------------------------------------------------------------------------
const addMonths = (iso: string, m: number) => {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  d.setMonth(d.getMonth() + m);
  return d.toISOString().slice(0, 10);
};
const daysUntil = (iso: string) => Math.round((new Date(`${iso}T12:00:00`).getTime() - Date.now()) / 86400000);

export type PlanState = "vencido" | "atencao" | "ok" | "sem-registro";
export interface PlanStatus {
  item: PlanItem;
  last: Maintenance | undefined;
  nextKm: number | null;
  nextDate: string | null;
  remainingKm: number | null;
  daysLeft: number | null;
  pct: number | null;
  state: PlanState;
}

export function planStatus(item: PlanItem, maints: Maintenance[], kmNow: number): PlanStatus {
  const last = maints
    .filter((m) => m.item_key === item.key)
    .sort((a, b) => b.km - a.km || b.date.localeCompare(a.date))[0];
  if (!last) return { item, last, nextKm: null, nextDate: null, remainingKm: null, daysLeft: null, pct: null, state: "sem-registro" };
  const nextKm = item.everyKm ? last.km + item.everyKm : null;
  const nextDate = item.everyMonths ? addMonths(last.date, item.everyMonths) : null;
  const remainingKm = nextKm !== null ? nextKm - kmNow : null;
  const daysLeft = nextDate ? daysUntil(nextDate) : null;
  const pKm = item.everyKm && remainingKm !== null ? 1 - remainingKm / item.everyKm : 0;
  const pT = item.everyMonths && daysLeft !== null ? 1 - daysLeft / (item.everyMonths * 30.4) : 0;
  const pct = Math.max(0, Math.max(pKm, pT));
  const state: PlanState = (remainingKm !== null && remainingKm < 0) || (daysLeft !== null && daysLeft < 0) ? "vencido" : pct >= 0.85 ? "atencao" : "ok";
  return { item, last, nextKm, nextDate, remainingKm, daysLeft, pct, state };
}

export type RevState = "feita" | "proxima" | "vencida" | "futura";
export function revisionStatus(revs: Revision[], maints: Maintenance[], kmNow: number, start: Date, tol: number) {
  let nextFound = false;
  return revs.map((r) => {
    const done = maints.find((m) => m.item_key === r.key);
    const dueDate = new Date(start);
    dueDate.setMonth(dueDate.getMonth() + r.months);
    const dueISO = dueDate.toISOString().slice(0, 10);
    let state: RevState;
    if (done) state = "feita";
    else if (kmNow > r.km * (1 + tol) || dueDate.getTime() < Date.now()) state = "vencida";
    else if (!nextFound) {
      state = "proxima";
      nextFound = true;
    } else state = "futura";
    return { rev: r, done, state, dueISO, remainingKm: r.km - kmNow, daysLeft: daysUntil(dueISO) };
  });
}

/** Resumo de alertas de um veículo (usado também no painel geral). */
export function vehicleAlerts(v: Vehicle, maints: Maintenance[], kmNow: number) {
  const kb = knowledgeFor(v);
  const w = warrantyStatus(v, kb);
  const vm = maints.filter((m) => m.vehicle_id === v.id);
  const plan = kb.plan.map((p) => planStatus(p, vm, kmNow));
  const revs = w.active ? revisionStatus(kb.revisions, vm, kmNow, w.start, kb.revisionToleranceKm) : [];
  const custom = vm
    .filter((m) => (m.next_km && m.next_km - kmNow < 500) || (m.next_date && daysUntil(m.next_date) < 15))
    .filter((m) => !vm.some((o) => o.item_key && o.item_key === m.item_key && o.date > m.date));
  return { kb, w, plan, revs, custom };
}

// ---------------------------------------------------------------------------
// Peças visuais
// ---------------------------------------------------------------------------
export function Plate({ plate, small = false }: { plate: string; small?: boolean }) {
  return (
    <div className={`inline-flex flex-col overflow-hidden rounded-md border-2 border-zinc-900 bg-white shadow-lg ${small ? "w-24" : "w-36"}`}>
      <div className={`flex items-center justify-between bg-[#003399] px-1.5 ${small ? "h-3" : "h-4"}`}>
        <span className="text-[6px] font-bold tracking-wider text-white sm:text-[7px]">BRASIL</span>
        <span className="text-[6px]">🇧🇷</span>
      </div>
      <div className={`text-center font-display font-bold tracking-[0.18em] text-zinc-900 ${small ? "py-0 text-sm" : "py-0.5 text-xl"}`}>
        {plateFmt(plate)}
      </div>
    </div>
  );
}

const stateStyle: Record<PlanState, { label: string; cls: string; bar: string }> = {
  vencido: { label: "Vencido", cls: "bg-red-500/15 text-red-300 border-red-500/30", bar: "bg-red-500" },
  atencao: { label: "Em breve", cls: "bg-amber-500/15 text-amber-300 border-amber-500/30", bar: "bg-amber-500" },
  ok: { label: "Em dia", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30", bar: "bg-emerald-500" },
  "sem-registro": { label: "Sem registro", cls: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30", bar: "bg-zinc-600" },
};

// ---------------------------------------------------------------------------
// Tela do veículo
// ---------------------------------------------------------------------------
export function VehiclePortrait({ vehicle, color }: { vehicle: Vehicle; color: string }) {
  const model = vehicle.model.toLowerCase().replace(/[^a-z0-9]/g, "");
  const isRedCB = vehicle.brand.toLowerCase() === "honda" && model === "cb650r" && String(vehicle.year) === "2024" && /vermelh|red/i.test(vehicle.color || "");
  const isSilverGol = /^(volkswagen|vw)$/i.test(vehicle.brand.trim()) && /^gol(g6)?$/.test(model) && Number(vehicle.year) === 2014 && /prata|silver/i.test(vehicle.color || "");
  const golSource = "https://commons.wikimedia.org/wiki/File:2014_Volkswagen_Gol_1.6,_Carrefour_San_Mart%C3%ADn.jpg";
  const catalog = isSilverGol ? "https://upload.wikimedia.org/wikipedia/commons/f/fd/2014_Volkswagen_Gol_1.6%2C_Carrefour_San_Mart%C3%ADn.jpg" : isRedCB ? "https://production.autoforce.com/uploads/version/profile_image/10336/model_main_webp_comprar-vermelho-perolizado-pearl-siena-red_742182ba28.png.webp" : undefined;
  const [failed, setFailed] = useState(false);
  const [show3D, setShow3D] = useState(false);
  const src = vehicle.photo_url || catalog;
  return (
    <div className="relative flex h-40 w-full flex-col sm:h-44 lg:h-44">
      <div className="relative z-10 flex shrink-0 items-center justify-end gap-1 pb-1" role="group" aria-label="Visualização do veículo">
        <button type="button" aria-pressed={!show3D} onClick={() => setShow3D(false)} className={`rounded-md px-3 py-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-amber-400 ${!show3D ? "bg-amber-400 text-black" : "bg-zinc-800 text-zinc-200"}`}>Foto</button>
        <button type="button" aria-pressed={show3D} onClick={() => setShow3D(true)} className={`rounded-md px-3 py-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-amber-400 ${show3D ? "bg-amber-400 text-black" : "bg-zinc-800 text-zinc-200"}`}>3D · 360°</button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center">
      {show3D ? <VehicleModel3D type={vehicle.type} color={color} /> : src && !failed ? (
        <img src={src} alt={`${vehicleName(vehicle)}${vehicle.photo_url ? "" : " — foto de referência"}`} onError={() => setFailed(true)} className="h-full w-full rounded-xl object-contain" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
      ) : (
        <VehicleArt type={vehicle.type} color={color} className="h-full max-w-full drop-shadow-2xl" />
      )}
      {!show3D && !vehicle.photo_url && catalog && !failed ? <a href={isSilverGol ? golSource : "https://www.cajueiromotos.com.br/novos/cb-650r-2024"} target="_blank" rel="noreferrer" className="absolute bottom-0 right-0 rounded bg-black/80 px-2 py-1 text-[10px] text-zinc-200 underline">{isSilverGol ? "Maxi-Napo-99 · CC BY 4.0 · Referência" : "Foto de referência"}</a> : null}
      </div>
    </div>
  );
}

export function VehicleView({ vehicle }: { vehicle: Vehicle }) {
  const [mainTab,setMainTab]=useState("geral");
  const [fuelTab,setFuelTab]=useState("analise");
  const [fuelPeriod,setFuelPeriod]=useState("all");
  const [fuelYear,setFuelYear]=useState(String(new Date().getFullYear()));
  const [fuelMonth,setFuelMonth]=useState(String(new Date().getMonth()+1).padStart(2,"0"));
  const [fuelSemester,setFuelSemester]=useState("1");
  const [overview,setOverview]=useState("finance");
  const [inspect,setInspect]=useState<{title:string;prefix?:string;label?:string;fuelOnly?:boolean;kind?:string}|null>(null);
  const data = useGarage();
  const actions = useActions();
  const fuel = useMemo(() => data.fuelings.filter((f) => f.vehicle_id === vehicle.id), [data.fuelings, vehicle.id]);
  const maints = useMemo(() => data.maintenances.filter((m) => m.vehicle_id === vehicle.id), [data.maintenances, vehicle.id]);
  const exps = useMemo(() => data.expenses.filter((e) => e.vehicle_id === vehicle.id), [data.expenses, vehicle.id]);
  const kmNow = currentKm(vehicle, data.fuelings, data.maintenances);
  const stats = useMemo(() => fuelStats(fuel), [fuel]);
  const selectedPeriod = fuelPeriod==="monthly"?fuelYear+"-"+fuelMonth:fuelPeriod==="half"?fuelYear+"-S"+fuelSemester:fuelPeriod==="annual"?fuelYear:fuelPeriod;
  const [fuelFrom,fuelUntil]=dateRange(selectedPeriod,"","");
  const periodFuel=useMemo(()=>fuel.filter(f=>(!fuelFrom||f.date>=fuelFrom)&&(!fuelUntil||f.date<=fuelUntil)),[fuel,fuelFrom,fuelUntil]);
  const periodStats=useMemo(()=>fuelStats(fuel,fuelFrom,fuelUntil),[fuel,fuelFrom,fuelUntil]);
  const fuelYears=[...new Set([String(new Date().getFullYear()),fuelYear,...fuel.map(f=>f.date.slice(0,4))])].sort().reverse();
  const periodSelectClass="h-9 min-w-0 rounded-lg border border-zinc-700 bg-zinc-900 px-2 text-sm text-zinc-100";

  const entries = useMemo(() => buildEntries(fuel, maints, exps), [fuel, maints, exps]);
  const alerts = useMemo(() => vehicleAlerts(vehicle, data.maintenances, kmNow), [vehicle, data.maintenances, kmNow]);
  const { kb, w } = alerts;
  const color = vehicle.color_hex || (vehicle.type === "moto" ? "#c8102e" : "#b8bec6");
  const accent = vehicle.type === "moto" ? color : "#a5b4c8";
  const month = todayISO().slice(0, 7);
  const monthSpent = entries.filter((e) => e.date.startsWith(month)).reduce((s, e) => s + e.amount, 0);
  const totalSpent = entries.reduce((s, e) => s + e.amount, 0);
  const [expensePeriod,setExpensePeriod]=useState("all");
  const expenseEntries=expensePeriod==="month"?entries.filter(e=>e.date.startsWith(month)):entries;
  const expenseTotal=expenseEntries.reduce((sum,e)=>sum+e.amount,0);
  const expenseGroups=[
    {key:"combustivel",label:"Combustível",kind:"Combustível",color:"#f59e0b",icon:Fuel},
    {key:"manutencao",label:"Peças e manutenção",kind:"Manutenção",color:"#60a5fa",icon:Wrench},
    {key:"outros",label:"Outras despesas",kind:"Outros gastos",color:"#c084fc",icon:Receipt},
  ].map(g=>({...g,amount:expenseEntries.filter(e=>e.kind===g.key).reduce((sum,e)=>sum+e.amount,0),count:expenseEntries.filter(e=>e.kind===g.key).length}));

  const pending = alerts.plan.filter((p) => p.state === "vencido" || p.state === "atencao").length + alerts.revs.filter((r) => r.state === "vencida" || (r.state === "proxima" && r.remainingKm < 600)).length;

  const records = [...fuel.map(f=>({id:f.id,date:f.date,label:FUEL_TYPES[f.fuel_type]?.label,amount:Number(f.total),kind:"Combustível",edit:()=>actions.editFueling(f)})),...maints.map(m=>({id:m.id,date:m.date,label:MAINTENANCE_CATEGORIES[m.category]?.label,amount:Number(m.cost),kind:"Manutenção",edit:()=>actions.editMaintenance(m)})),...exps.map(e=>({id:e.id,date:e.date,label:buildEntries([],[],[e])[0]?.label,amount:Number(e.amount),kind:"Outros gastos",edit:()=>actions.editExpense(e)}))].filter(r=>inspect&&(!inspect.prefix||r.date.startsWith(inspect.prefix))&&(!inspect.label||r.label===inspect.label)&&(!inspect.fuelOnly||r.kind==="Combustível")&&(!inspect.kind||r.kind===inspect.kind)).sort((a,b)=>b.date.localeCompare(a.date));
  const recordPages=usePages(records,4);
  const openRecords=(value:NonNullable<typeof inspect>)=>{recordPages.setPage(0);setInspect(value);};
  return (
    <div className="space-y-2">
      <Dialog open={!!inspect} onOpenChange={v=>{if(!v)setInspect(null);}}><DialogContent className="border-zinc-700 bg-zinc-950 text-white sm:max-w-xl"><DialogHeader><DialogTitle>{inspect?.title}</DialogTitle><DialogDescription>Consulte os lançamentos de origem. Para corrigir um registro, confirme o desbloqueio.</DialogDescription></DialogHeader>{recordPages.items.length?recordPages.items.map(r=><button key={r.kind+r.id} type="button" onClick={()=>{setInspect(null);r.edit();}} className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/10 p-2 text-left hover:border-amber-400"><span><strong>{r.label}</strong><span className="block text-xs text-zinc-400">{dateBR(r.date)} · {r.kind}</span></span><span>{money(r.amount)} · Corrigir</span></button>):<p className="text-sm text-zinc-400">Nenhum lançamento neste recorte.</p>}<Pager {...recordPages}/></DialogContent></Dialog>
      {/* HERO */}
      <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-zinc-950 shadow-xl shadow-black/40">
        <div className="absolute inset-0 opacity-60" style={{ background: `radial-gradient(900px 380px at 15% 0%, ${color}33, transparent 60%), radial-gradient(700px 300px at 100% 100%, ${accent}22, transparent 60%)` }} />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />
        <div className="relative grid gap-3 p-3 lg:grid-cols-[1.25fr_1fr] lg:items-center">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.2em] text-zinc-300">
                {vehicle.type === "moto" ? "Motocicleta" : "Automóvel"}
              </span>
              {w.active ? (
                <span className="flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" /> Garantia até {w.end.toLocaleDateString("pt-BR")}
                </span>
              ) : (
                <span className="flex items-center gap-1 rounded-full border border-zinc-600/40 bg-zinc-500/10 px-3 py-1 text-[11px] font-medium text-zinc-300">
                  <ShieldOff className="h-3.5 w-3.5" /> Manutenção própria
                </span>
              )}
              {pending > 0 ? (
                <span className="flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-medium text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5" /> {pending} item(ns) pedem atenção
                </span>
              ) : null}
            </div>
            <div>
              <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-3xl xl:text-4xl">
                {vehicle.brand} <span className="text-foreground">{vehicle.model}</span>
              </h1>
              <p className="mt-2 text-sm text-zinc-400">
                {[vehicle.version, vehicle.year, vehicle.color].filter(Boolean).join(" · ")}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-black/25 p-2">
              <Plate plate={vehicle.plate} />
              <div className="text-sm">
                <div className="text-xs font-medium text-zinc-400">Proprietário</div>
                <div className="font-medium text-zinc-100">{vehicle.owner_name || "—"}</div>
              </div>
              <div className="text-sm">
                <div className="text-xs font-medium text-zinc-400">Odômetro</div>
                <div className="font-display text-xl font-semibold text-zinc-100">{num(kmNow)} km</div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              <Button onClick={() => actions.newFueling(vehicle.id)} className="min-h-10 bg-amber-400 font-semibold text-black hover:bg-amber-300">
                <Fuel className="mr-1.5 h-4 w-4" /> Abastecer
              </Button>
              <Button onClick={() => actions.newMaintenance(vehicle.id)} variant="secondary" className="min-h-10 border border-white/10 bg-zinc-800 text-zinc-100 hover:bg-zinc-700">
                <Wrench className="mr-1.5 h-4 w-4" /> Manutenção
              </Button>
              <Button onClick={() => actions.newExpense(vehicle.id)} variant="secondary" className="bg-zinc-800 text-zinc-100 hover:bg-zinc-700">
                <Receipt className="mr-1.5 h-4 w-4" /> Gasto
              </Button>
              <Button onClick={() => actions.editVehicle(vehicle)} variant="ghost" className="min-h-10 text-zinc-300 hover:bg-zinc-800">
                <Pencil className="mr-1.5 h-4 w-4" /> Editar
              </Button>
            </div>
          </div>
          <div className="relative flex min-h-0 min-w-0 flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-zinc-800/70 via-zinc-950 to-black p-2">
            <div className="pointer-events-none absolute inset-x-8 bottom-6 h-12 rounded-full opacity-30 blur-2xl" style={{ background: accent }} />
            <VehiclePortrait key={vehicle.id + (vehicle.photo_url || "")} vehicle={vehicle} color={color} />
            
          </div>
        </div>
      </section>

      <VehicleValuation vehicle={vehicle}/>
      <Tabs value={mainTab} onValueChange={setMainTab} className="space-y-3">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 rounded-xl border border-white/10 bg-zinc-900/80 p-1">
          {[
            ["geral", "Visão geral"],
            ["abastecimentos", "Abastecimentos"],
            ["leituras", "Leitura do painel"],
            ["manutencoes", "Manutenções"],
            ["revisoes", w.active ? "Revisões e plano" : "Plano de manutenção"],
            ["dicas", "Central técnica"],
            ["ficha", "Ficha técnica"],
          ].map(([k, l]) => (
            <TabsTrigger key={k} value={k ?? ""} className="min-h-9 flex-1 px-2 text-xs sm:text-sm data-[state=active]:bg-amber-500 data-[state=active]:text-black text-zinc-300">
              {l}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* VISÃO GERAL */}
        <TabsContent value="geral" className="space-y-3">
          <button type="button" onClick={()=>setMainTab("leituras")} className="flex w-full items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-left text-sm hover:border-amber-500"><span className="flex items-center gap-2"><Gauge className="size-4 text-amber-500"/> Atualizar leitura do painel</span><span className="text-xs text-amber-500">Odômetro, percursos e médias ›</span></button>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            <Kpi onClick={()=>openRecords({title:"Todos os gastos"})} label="Gasto total" value={money(totalSpent)} hint={`${entries.length} lançamentos`} icon={<CircleDollarSign className="h-3.5 w-3.5" />} />
            <Kpi onClick={()=>openRecords({title:"Gastos deste mês",prefix:month})} label="Este mês" value={money(monthSpent)} accent="#3b82f6" icon={<CalendarClock className="h-3.5 w-3.5" />} />
            <Kpi onClick={()=>{setMainTab("abastecimentos");setFuelTab("historico");}} label="Consumo médio" value={stats.avgConsumption ? `${num(stats.avgConsumption, 1)} km/l` : stats.estimatedConsumption ? `≈ ${num(stats.estimatedConsumption,1)} km/l` : "—"} hint={!stats.avgConsumption&&stats.estimatedConsumption ? "Estimativa por volume reposto · não medido" : stats.rejectedSegments ? "Confira registros inconsistentes" : stats.costPerKm ? `${money(stats.costPerKm)}/km · ${num(stats.kmPerReal, 2)} km por R$ 1` : "Registre tanques cheios"} accent="#22c55e" icon={<Gauge className="h-3.5 w-3.5" />} />
            <Kpi onClick={()=>{setMainTab("abastecimentos");setFuelTab("historico");}} label="Rodados (registros)" value={`${num(stats.distance)} km`} hint={vehicle.fuel_tank && stats.avgConsumption ? `Autonomia ≈ ${num(stats.avgConsumption * Number(vehicle.fuel_tank))} km` : undefined} accent="#a855f7" icon={<Route className="h-3.5 w-3.5" />} />
          </div>
          <section className="rounded-xl border border-white/10 bg-zinc-950 p-2 sm:p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div><h3 className="text-sm font-semibold text-white">Despesas por tipo</h3><p className="text-xs text-zinc-400">Total do recorte: {money(expenseTotal)}</p></div>
              <div role="group" aria-label="Período das despesas" className="flex gap-1 rounded-lg border border-white/10 p-1">
                {[["all","Histórico"],["month","Este mês"]].map(([key,label])=><button key={key} type="button" aria-pressed={expensePeriod===key} onClick={()=>setExpensePeriod(key!)} className={`rounded-md px-3 py-1.5 text-xs font-semibold ${expensePeriod===key?"bg-amber-400 text-black":"text-zinc-300 hover:bg-zinc-800"}`}>{label}</button>)}
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {expenseGroups.map(g=><button key={g.key} type="button" onClick={()=>openRecords({title:g.label,kind:g.kind,prefix:expensePeriod==="month"?month:undefined})} className="min-w-0 rounded-lg border border-white/10 bg-zinc-900 p-2 text-left hover:border-zinc-500 focus-visible:outline-2 focus-visible:outline-amber-400">
                <div className="flex items-center gap-2 text-xs text-zinc-200"><g.icon className="size-4 shrink-0" style={{color:g.color}}/><span className="flex-1">{g.label}</span><span aria-label="Registro protegido">🔒</span></div>
                <div className="mt-1 flex flex-wrap items-baseline justify-between gap-1"><strong className="font-display text-xl text-white">{money(g.amount)}</strong><span className="text-xs text-zinc-400">{g.count} registro(s)</span></div>
                <div className="mt-2 h-1.5 rounded-full bg-zinc-800"><div className="h-full rounded-full transition-all motion-reduce:transition-none" style={{background:g.color,width:(expenseTotal>0?Math.min(100,Math.max(0,g.amount/expenseTotal*100)):0)+"%"}}/></div>
                <div className="mt-1 flex justify-between gap-1 text-xs"><span className="text-zinc-400">{expenseTotal>0?num(g.amount/expenseTotal*100,1):"0"}% do total</span><span className="text-amber-300">Consultar ›</span></div>
              </button>)}
            </div>
          </section>
          <Tabs value={overview} onValueChange={setOverview} className="space-y-2">
            <TabsList className="flex h-auto w-full flex-wrap bg-zinc-900 p-1"><TabsTrigger value="finance" className="flex-1">Gastos e serviços</TabsTrigger><TabsTrigger value="efficiency" className="flex-1">Consumo e distribuição</TabsTrigger></TabsList>
            <TabsContent value="finance" className="mt-0 grid items-start gap-2 lg:grid-cols-[1.35fr_1fr]">
              <SpendChart entries={entries} height={135} onInspect={prefix=>openRecords({title:"Gastos no período selecionado",prefix})}/>
              <UpcomingList vehicle={vehicle} alerts={alerts} kmNow={kmNow} onViewAll={()=>setMainTab("revisoes")}/>
            </TabsContent>
            <TabsContent value="efficiency" className="mt-0 grid items-start gap-2 lg:grid-cols-2">
              <ConsumptionChart segments={stats.segments} accent="#f59e0b" onInspect={date=>openRecords({title:"Abastecimentos na data",prefix:date,fuelOnly:true})}/>
              <CategoryDonut entries={entries} onInspect={label=>openRecords({title:label,label})}/>
            </TabsContent>
          </Tabs>
        </TabsContent>

        {/* ABASTECIMENTOS */}
        <TabsContent value="leituras" className="space-y-3"><PanelReadings key={vehicle.id} vehicle={vehicle} knownKm={kmNow}/></TabsContent>
        <TabsContent value="abastecimentos" className="space-y-3">
          <div className="flex flex-wrap items-end gap-2 rounded-xl border border-white/10 bg-zinc-950 p-2">
            <label className="flex flex-col gap-1 text-xs text-zinc-300">Período<select className={periodSelectClass} value={fuelPeriod} onChange={e=>setFuelPeriod(e.target.value)}><option value="all">Todo histórico</option><option value="month">Este mês</option><option value="previous">Mês anterior</option><option value="monthly">Mês específico</option><option value="half">Semestral</option><option value="annual">Anual</option></select></label>
            {["monthly","half","annual"].includes(fuelPeriod)?<label className="flex flex-col gap-1 text-xs text-zinc-300">Ano<select className={periodSelectClass} value={fuelYear} onChange={e=>setFuelYear(e.target.value)}>{fuelYears.map(y=><option key={y} value={y}>{y}</option>)}</select></label>:null}
            {fuelPeriod==="monthly"?<label className="flex flex-col gap-1 text-xs text-zinc-300">Mês<select className={periodSelectClass} value={fuelMonth} onChange={e=>setFuelMonth(e.target.value)}>{Array.from({length:12},(_,i)=><option key={i} value={String(i+1).padStart(2,"0")}>{new Date(2026,i,1).toLocaleDateString("pt-BR",{month:"long"})}</option>)}</select></label>:null}
            {fuelPeriod==="half"?<label className="flex flex-col gap-1 text-xs text-zinc-300">Semestre<select className={periodSelectClass} value={fuelSemester} onChange={e=>setFuelSemester(e.target.value)}><option value="1">Janeiro – Junho</option><option value="2">Julho – Dezembro</option></select></label>:null}
            <span className="ml-auto self-center text-xs text-zinc-300" aria-live="polite">{periodFuel.length} registros{fuelFrom?" · "+dateBR(fuelFrom)+" a "+dateBR(fuelUntil):""}</span>
            <Button size="sm" variant="ghost" onClick={()=>setFuelPeriod("all")}>Limpar</Button>
          </div>
          <Tabs value={fuelTab} onValueChange={setFuelTab} className="space-y-3">
            <TabsList className="flex h-auto w-full flex-wrap gap-1 rounded-xl border border-white/10 bg-zinc-900 p-1">
              {([["analise","Tanque e indicadores"],["consumo","Consumo e eficiência"],["historico","Filtros e relatórios"]] as const).map(([key,label])=><TabsTrigger key={key} value={key} className="min-h-9 flex-1 whitespace-normal text-zinc-200 data-[state=active]:bg-amber-400 data-[state=active]:text-black">{label}</TabsTrigger>)}
            </TabsList>
            <TabsContent value="analise"><FuelDashboard key={selectedPeriod} vehicle={vehicle} fuelings={periodFuel} sharedPeriod history={fuel} from={fuelFrom} until={fuelUntil} /></TabsContent>
            <TabsContent value="consumo" className="space-y-2">
              <MileageMonitor fuelings={fuel} from={fuelFrom} until={fuelUntil} currentKm={kmNow} onEdit={actions.editFueling} onUpdateKm={()=>actions.editVehicle(vehicle)}/>
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                <Kpi onClick={()=>{setFuelTab("historico");}} label="Km por R$ 1" value={periodStats.kmPerReal ? num(periodStats.kmPerReal,2)+" km" : "—"} hint="Trechos válidos de consumo"/>
                <Kpi onClick={()=>{setFuelTab("historico");}} label="Último consumo medido" value={periodStats.lastConsumption ? num(periodStats.lastConsumption,1)+" km/l" : "—"} hint="Último ciclo completo válido"/>
                <Kpi onClick={()=>{setFuelTab("historico");}} label="Custo por km medido" value={periodStats.costPerKm ? "R$ "+num(periodStats.costPerKm,3) : "—"} hint="Somente ciclos completos" />
                <Kpi onClick={()=>{setFuelTab("historico");}} label="Média de litros" value={periodStats.totalLiters>0 ? num(periodStats.avgLitersPerFill,2)+" L" : "—"} />
              </div>
              {periodStats.lastEstimatedConsumption>0?<Panel title="Estimativa por reposição" subtitle="Não é consumo medido: o nível final do tanque não foi confirmado."><div className="grid grid-cols-2 gap-2 lg:grid-cols-3"><Kpi label="Última estimativa" value={"≈ "+num(periodStats.lastEstimatedConsumption,1)+" km/l"} info="Distância desde o registro anterior dividida pelos litros adicionados no abastecimento sem confirmação de tanque cheio."/><Kpi label="Consumo estimado" value={"≈ "+num(periodStats.estimatedConsumption,1)+" km/l"} info="Razão entre a soma das distâncias e os volumes repostos nos intervalos aceitos para estimativa."/><Kpi label="Custo estimado por km" value={"≈ R$ "+num(periodStats.estimatedCostPerKm,3)} info="Valores pagos nesses abastecimentos divididos pelas distâncias correspondentes. Não é custo efetivo medido."/></div></Panel>:null}
              <div className="grid items-start gap-2 lg:grid-cols-2"><ConsumptionChart segments={periodStats.segments} accent="#f59e0b" onInspect={date=>openRecords({title:"Abastecimentos na data",prefix:date,fuelOnly:true})}/><FuelAdvisor kb={kb} stats={periodStats}/></div>
              <PriceChart fuelings={periodFuel}/>
            </TabsContent>
            <TabsContent value="historico"><FuelReports key={selectedPeriod} fuelings={periodFuel} vehicles={[vehicle]} vehicleId={vehicle.id} history={fuel}/><details className="rounded-xl border border-white/10 p-2"><summary className="cursor-pointer text-sm">Detalhamento dos cálculos</summary><FuelTable fuelings={periodFuel} history={fuel}/></details></TabsContent>
          </Tabs>
        </TabsContent>

        {/* MANUTENÇÕES */}
        <TabsContent value="manutencoes" className="space-y-5">
          <MaintenanceList maints={maints} vehicleId={vehicle.id} />
        </TabsContent>

        {/* REVISÕES / PLANO */}
        <TabsContent value="revisoes" className="space-y-5">
          <RevisionsPanel vehicle={vehicle} alerts={alerts} kmNow={kmNow} />
        </TabsContent>

        {/* DICAS */}
        <TabsContent value="dicas" className="space-y-5">
          <TechnicalCenter key={vehicle.id} vehicle={vehicle}/>
          <details className="rounded-xl border border-border p-3"><summary className="cursor-pointer text-sm font-semibold">Orientações adicionais do modelo</summary><div className="mt-2"><TipsPanel kb={kb} vehicleId={vehicle.id} /></div></details>
        </TabsContent>

        {/* FICHA */}
        <TabsContent value="ficha" className="space-y-5">
          <SpecsPanel kb={kb} vehicle={vehicle} kmNow={kmNow} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ---------------------------------------------------------------------------
function UpcomingList({ vehicle, alerts, kmNow, onViewAll }: { vehicle: Vehicle; alerts: ReturnType<typeof vehicleAlerts>; kmNow: number; onViewAll?:()=>void }) {
  const actions = useActions();
  const items = [
    ...alerts.revs
      .filter((r) => r.state === "proxima" || r.state === "vencida")
      .map((r) => ({
        key: r.rev.key,
        title: `${r.rev.label} (${num(r.rev.km)} km)`,
        detail: r.state === "vencida" ? "Prazo da revisão passou — risco para a garantia" : `Faltam ${num(Math.max(0, r.remainingKm))} km ou ${Math.max(0, r.daysLeft)} dias`,
        tone: r.state === "vencida" ? "vencido" : r.remainingKm < 600 || r.daysLeft < 20 ? "atencao" : "ok",
        onClick: () =>
          actions.newMaintenance(vehicle.id, { vehicle_id: vehicle.id, category: "revisao", item_key: r.rev.key, title: `${r.rev.label} — ${num(r.rev.km)} km`, description: r.rev.items.join("\n"), km: kmNow }),
      })),
    ...alerts.plan
      .filter((p) => p.state !== "ok")
      .sort((a, b) => ["vencido", "atencao", "sem-registro"].indexOf(a.state) - ["vencido", "atencao", "sem-registro"].indexOf(b.state))
      .map((p) => ({
        key: p.item.key,
        title: p.item.title,
        detail:
          p.state === "sem-registro"
            ? "Registre a última troca para acompanhar o prazo"
            : [p.remainingKm !== null ? `${p.remainingKm < 0 ? "Passou" : "Faltam"} ${num(Math.abs(p.remainingKm))} km` : null, p.daysLeft !== null ? `${p.daysLeft < 0 ? "venceu há" : "faltam"} ${Math.abs(p.daysLeft)} dias` : null]
                .filter(Boolean)
                .join(" · "),
        tone: p.state,
        onClick: () =>
          actions.newMaintenance(vehicle.id, { vehicle_id: vehicle.id, category: p.item.category, item_key: p.item.key, title: p.item.title, description: p.item.detail, km: kmNow }),
      })),
  ];
  return (
    <Panel title="Próximos serviços" subtitle={`${items.length} itens · toque para registrar`} right={onViewAll?<Button variant="ghost" size="sm" onClick={onViewAll} className="text-amber-300">Ver plano</Button>:undefined}>
      {items.length === 0 ? (
        <div className="flex h-40 flex-col items-center justify-center gap-2 text-center text-sm text-zinc-400">
          <CheckCircle2 className="h-8 w-8 text-emerald-400" /> Tudo em dia!
        </div>
      ) : (
        <ul className="space-y-2">
          {items.slice(0,3).map((i) => (
            <li key={i.key}>
              <button onClick={i.onClick} className="flex w-full items-center gap-3 rounded-xl border border-white/[0.06] bg-black/30 px-2 py-1.5 text-left transition hover:border-amber-500/40 hover:bg-amber-500/5">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${stateStyle[i.tone as PlanState].bar}`} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-zinc-100">{i.title}</span>
                  <span className="block truncate text-xs text-zinc-500">{i.detail}</span>
                </span>
                <Plus className="h-4 w-4 text-zinc-500" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
function FuelAdvisor({ kb, stats }: { kb: VehicleKB; stats: ReturnType<typeof fuelStats> }) {
  const [gas, setGas] = useState("");
  const [eth, setEth] = useState("");
  const g = Number(gas.replace(",", ".")) || 0;
  const e = Number(eth.replace(",", ".")) || 0;
  const ratio = g > 0 && e > 0 ? e / g : 0;
  const gStat = stats.byFuel.find((b) => FUEL_TYPES[b.fuel_type]?.label.toLowerCase() === "gasolina comum");
  const eStat = stats.byFuel.find((b) => FUEL_TYPES[b.fuel_type]?.label.toLowerCase() === "etanol");
  const realRatio = gStat && eStat && gStat.count>=2 && eStat.count>=2 && gStat.consumption ? eStat.consumption / gStat.consumption : 0;
  const limit = realRatio || 0.7;
  return (
    <Panel title={kb.flex ? "Etanol ou gasolina?" : "Combustível recomendado"} subtitle={kb.flex ? "Calculadora com o consumo real do seu veículo" : "Conforme o manual"}>
      <p className="mb-4 text-sm leading-relaxed text-zinc-300">{kb.fuelAdvice}</p>
      {kb.flex ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] uppercase tracking-widest text-zinc-500">Gasolina (R$/L)</span>
              <Input value={gas} onChange={(ev) => setGas(ev.target.value)} inputMode="decimal" placeholder="6,29" className="border-zinc-700 bg-zinc-900 text-zinc-100" />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] uppercase tracking-widest text-zinc-500">Etanol (R$/L)</span>
              <Input value={eth} onChange={(ev) => setEth(ev.target.value)} inputMode="decimal" placeholder="4,19" className="border-zinc-700 bg-zinc-900 text-zinc-100" />
            </label>
          </div>
          {ratio > 0 ? (
            <div className={`mt-4 rounded-xl border p-4 ${ratio <= limit ? "border-emerald-500/40 bg-emerald-500/10" : "border-amber-500/40 bg-amber-500/10"}`}>
              <div className="font-display text-2xl font-bold text-white">{ratio <= limit ? "Abasteça com ETANOL" : "Abasteça com GASOLINA"}</div>
              <div className="mt-1 text-sm text-zinc-300">
                O etanol custa {num(ratio * 100, 1)}% do preço da gasolina. Limite de vantagem: {num(limit * 100, 0)}%
                {realRatio ? " (calculado com o consumo real registrado)" : " (regra dos 70%)"}.
              </div>
            </div>
          ) : (
            <p className="mt-3 text-xs text-zinc-500">Digite os dois preços do posto para ver a recomendação.</p>
          )}
        </>
      ) : null}
      {stats.byFuel.length > 0 ? (
        <div className="mt-4 space-y-2">
          <div className="text-[11px] uppercase tracking-widest text-zinc-500">Comparativo por combustível · trechos sem mistura identificada</div>
          {[...stats.byFuel].sort((a,b)=>a.costPerKm-b.costPerKm).map((b) => (
            <div key={b.fuel_type} className="rounded-lg border border-white/10 bg-black/30 p-2 text-sm">
              <span className="flex items-center gap-2 text-zinc-300">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: FUEL_TYPES[b.fuel_type].color }} />
                {FUEL_TYPES[b.fuel_type].label}
              </span>
              <div className="mt-2 grid grid-cols-2 gap-1 text-zinc-100"><span>{num(b.consumption,1)} km/L</span><span>R$ {num(b.costPerKm,3)}/km</span><span>{num(100/b.consumption,2)} L/100 km</span><span>{money(b.costPerKm*100)}/100 km</span></div><div className="mt-2 h-2 rounded-full bg-zinc-800"><div className="h-full rounded-full bg-amber-400" style={{width:Math.min(100,b.consumption/Math.max(...stats.byFuel.map(x=>x.consumption))*100)+"%"}}/></div><p className="mt-1 text-xs text-zinc-400">{b.count} trecho(s) · {num(b.distance)} km · {num(b.liters,2)} L{b.count<2?" · amostra inicial":""}</p>
            </div>
          ))}
        </div>
      ) : <p className="mt-2 text-xs text-zinc-300">Ainda não há trechos válidos para comparar combustíveis.</p>}
      {stats.rejectedSegments>0?<p className="mt-2 rounded-lg border border-amber-400/30 p-2 text-xs text-amber-200">{stats.rejectedSegments} trecho(s) inconsistentes excluídos das médias. Confira datas, odômetros, litros e confirmação de tanque cheio.</p>:null}
      {stats.mixedSegments>0?<p className="mt-2 text-xs text-zinc-400">{stats.mixedSegments} trecho(s) com tipos diferentes: considerados apenas no consumo geral, não no ranking por combustível.</p>:null}
      <p className="mt-2 text-xs text-zinc-400">Comparações observacionais: trânsito, percurso, carga e combustível residual podem influenciar o resultado.</p>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
function FuelTable({ fuelings, history = fuelings }: { fuelings: Fueling[]; history?: Fueling[] }) {
  const actions = useActions();
  const rows = useMemo(() => {
    const asc = [...history].sort((a,b)=>a.date.localeCompare(b.date)||Number(a.km)-Number(b.km)||a.created_at.localeCompare(b.created_at));
    const measured = fuelStats(asc).segments;
    const intervals=fuelIntervals(asc);
    const ids = new Set(fuelings.map(f=>f.id));
    return asc.map((f,i)=>{
      const prev=asc[i-1];
      const dist=prev && Number(f.km)>=Number(prev.km)?Number(f.km)-Number(prev.km):null;
      const seg=measured.find(x=>x.date===f.date&&x.km===Number(f.km)&&f.full_tank);
      return {f,dist,seg,prev,days:intervals.get(f.id)?.days};
    }).filter(x=>ids.has(x.f.id)).reverse();
  }, [fuelings,history]);
  const pages = usePages(rows, 5);
  return (
    <Panel
      title="Histórico de abastecimentos"
      right={
        <Button size="sm" onClick={() => actions.newFueling(fuelings[0]?.vehicle_id ?? null)} className="bg-amber-500 text-black hover:bg-amber-400">
          <Plus className="mr-1 h-4 w-4" /> Novo
        </Button>
      }
    >
      {rows.length === 0 ? (
        <Empty text="Nenhum abastecimento ainda. A cada abastecimento, informe a quilometragem e o valor." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-b border-zinc-800 text-left text-[11px] uppercase tracking-widest text-zinc-500">
                <th className="py-2 pr-3">Data</th>
                <th className="pr-3">Odômetro <MetricInfo text="Quilometragem total indicada no painel na data do registro."/></th>
                <th className="pr-3">Combustível / tipo</th>
                <th className="pr-3 text-right">Litros</th>
                <th className="pr-3 text-right">R$/L</th>
                <th className="pr-3 text-right">Total</th>
                <th className="pr-3">Intervalo <MetricInfo text="Dias corridos entre este abastecimento e o anterior do mesmo veículo."/></th>
                <th className="pr-3 text-right">Percurso <MetricInfo text="Odômetro deste registro menos o anterior, mesmo se anterior ao filtro."/></th>
                <th className="pr-3 text-right">km/l <MetricInfo text="Distância dividida pelos litros repostos entre dois tanques cheios. Trechos suspeitos ficam sem média."/></th>
                <th className="pr-3 text-right">R$/km <MetricInfo text="Custo dos abastecimentos do trecho validado dividido pela distância."/></th>
                <th className="pr-3 text-right">km/R$ <MetricInfo text="Distância do trecho validado dividida pelo custo."/></th>
                <th />
              </tr>
            </thead>
            <tbody>
              {pages.items.map(({ f, dist, seg, prev, days }) => (
                <tr key={f.id} className="border-b border-zinc-900 text-zinc-200 hover:bg-white/[0.02]">
                  <td className="py-2.5 pr-3">{dateBR(f.date)}</td>
                  <td className="pr-3">{num(f.km)}</td>
                  <td className="pr-3">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full" style={{ background: FUEL_TYPES[f.fuel_type]?.color }} />
                      {FUEL_TYPES[f.fuel_type]?.label}
                      <span className="rounded border border-current px-1 text-[10px]" style={{color:fillColors[fillStatus(f)]}}>{fillLabel(f)}</span>
                    </span>
                  </td>
                  <td className="pr-3 text-right">{num(f.liters, 2)}</td>
                  <td className="pr-3 text-right">{num(f.price_per_liter, 2)}</td>
                  <td className="pr-3 text-right font-medium">{money(f.total)}</td>
                  <td className="pr-3 whitespace-nowrap text-xs text-zinc-300">{intervalLabel(days)}</td>
                  <td title={prev?`Referência: ${dateBR(prev.date)} · ${num(Number(prev.km))} km`:"Primeiro registro"} className="pr-3 text-right text-zinc-400">{dist!==null ? `${num(dist)} km` : "—"}</td>
                  <td className="pr-3 text-right text-emerald-300">{seg ? num(seg.consumption,1) : "—"}</td>
                  <td className="pr-3 text-right text-zinc-300">{seg ? "R$ "+num(seg.costPerKm,3) : "—"}</td>
                  <td className="pr-3 text-right text-teal-300">{seg && seg.cost>0 ? num(seg.distance/seg.cost,2) : "—"}</td>
                  <td className="whitespace-nowrap text-right">
                    <button onClick={() => actions.editFueling(f)} className="rounded p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200" aria-label="Editar">
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={() => actions.remove("fuelings", f.id, `abastecimento de ${dateBR(f.date)} (${money(Number(f.total))})`)} className="rounded p-1.5 text-zinc-500 hover:bg-red-500/10 hover:text-red-300" aria-label="Excluir">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pager {...pages} />
        </div>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
export function MaintenanceList({ maints, vehicleId }: { maints: Maintenance[]; vehicleId: string | null }) {
  const actions = useActions();
  const data = useGarage();
  const [cat, setCat] = useState<MaintenanceCategory | "todas">("todas");
  const list = maints.filter((m) => cat === "todas" || m.category === cat).sort((a, b) => b.date.localeCompare(a.date) || b.km - a.km);
  const pages = usePages(list, 3);
  const total = list.reduce((s, m) => s + m.cost, 0);
  const cats = [...new Set(maints.map((m) => m.category))];
  return (
    <Panel
      title="Histórico de manutenções"
      subtitle={`${list.length} registros · ${money(total)}`}
      right={
        <Button size="sm" onClick={() => actions.newMaintenance(vehicleId)} className="bg-amber-500 text-black hover:bg-amber-400">
          <Plus className="mr-1 h-4 w-4" /> Nova manutenção
        </Button>
      }
    >
      <div className="mb-4 flex flex-wrap gap-1.5">
        {(["todas", ...cats] as const).map((c) => (
          <button
            key={c}
            onClick={() => { setCat(c); pages.setPage(0); }}
            className={`rounded-full border px-3 py-1 text-xs transition ${cat === c ? "border-amber-500 bg-amber-500/15 text-amber-200" : "border-zinc-800 text-zinc-400 hover:border-zinc-600"}`}
          >
            {c === "todas" ? "Todas" : MAINTENANCE_CATEGORIES[c].label}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <Empty text="Nenhuma manutenção registrada. Registre trocas de óleo, filtros, revisões, peças e acessórios." />
      ) : (
        <ol className="relative space-y-3 border-l border-zinc-800 pl-5">
          {pages.items.map((m) => {
            const v = data.vehicles.find((x) => x.id === m.vehicle_id);
            const split = m.description?.match(/\n?\[Garagem Pro: peça R\$ (\d+\.\d{2}); serviço R\$ (\d+\.\d{2})\]$/);
            const notes = split ? (m.description || "").slice(0,split.index).trim() : m.description;
            return (
              <li key={m.id} className="relative">
                <span className="absolute -left-[27px] top-3 h-3 w-3 rounded-full ring-4 ring-zinc-950" style={{ background: MAINTENANCE_CATEGORIES[m.category]?.color }} />
                <div className="rounded-xl border border-white/[0.06] bg-black/30 p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <button type="button" onClick={()=>actions.editMaintenance(m)} className="text-left font-medium text-zinc-100 hover:text-amber-300 focus-visible:outline-2 focus-visible:outline-amber-400">🔒 {m.title}</button>
                      <div className="text-xs text-zinc-500">
                        {dateBR(m.date)} · {num(m.km)} km · {MAINTENANCE_CATEGORIES[m.category]?.label}
                        {m.shop ? ` · ${m.shop}` : ""}
                        {!vehicleId && v ? ` · ${vehicleName(v)}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="mr-2 font-display text-lg font-semibold text-zinc-100">{money(m.cost)}</span>
                      <button onClick={() => actions.editMaintenance(m)} className="rounded p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200" aria-label="Editar">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => actions.remove("maintenances", m.id, "manutenção")} className="rounded p-1.5 text-zinc-500 hover:bg-red-500/10 hover:text-red-300" aria-label="Excluir">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {split ? <div className="mt-2 flex flex-wrap gap-3 text-xs text-zinc-300"><span>Peça: {money(Number(split[1]))}</span><span>Mão de obra: {money(Number(split[2]))}</span></div> : null}
                  {notes ? <p className="mt-2 whitespace-pre-line text-sm text-zinc-400">{notes}</p> : null}
                  {m.next_km || m.next_date ? (
                    <div className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-blue-500/10 px-2 py-1 text-xs text-blue-300">
                      <CalendarClock className="h-3.5 w-3.5" /> Próximo acompanhamento: {[m.next_km ? `${num(m.next_km)} km` : null, m.next_date ? dateBR(m.next_date) : null].filter(Boolean).join(" ou ")}
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <Pager {...pages} />
    </Panel>
  );
}

// ---------------------------------------------------------------------------
function RevisionsPanel({ vehicle, alerts, kmNow }: { vehicle: Vehicle; alerts: ReturnType<typeof vehicleAlerts>; kmNow: number }) {
  const actions = useActions();
  const { kb, w, revs, plan } = alerts;
  const [open, setOpen] = useState<string | null>(null);
  const revisionPages = usePages(revs, 3);
  const planPages = usePages(plan, 4);
  const revTone: Record<string, string> = {
    feita: "border-emerald-500/40 bg-emerald-500/10",
    proxima: "border-amber-500/50 bg-amber-500/10 shadow-[0_0_30px_-10px_rgba(245,158,11,0.6)]",
    vencida: "border-red-500/40 bg-red-500/10",
    futura: "border-zinc-800 bg-black/30",
  };
  const revLabel: Record<string, string> = { feita: "Feita", proxima: "Próxima", vencida: "Prazo vencido", futura: "Futura" };
  return (
    <>
      <div className={`rounded-2xl border p-4 sm:p-5 ${w.active ? "border-emerald-500/30 bg-emerald-500/5" : "border-zinc-700 bg-zinc-900/60"}`}>
        <div className="flex items-start gap-3">
          {w.active ? <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-emerald-400" /> : <ShieldOff className="mt-0.5 h-6 w-6 shrink-0 text-zinc-400" />}
          <div>
            <div className="font-display text-xl font-semibold text-zinc-100">
              {w.active ? `Em garantia até ${w.end.toLocaleDateString("pt-BR")}` : "Plano de manutenção própria"}
            </div>
            <p className="mt-1 text-sm leading-relaxed text-zinc-400">{kb.warrantyText}</p>
            {!vehicle.purchase_date && w.active ? (
              <p className="mt-2 text-xs text-amber-300">
                Dica: cadastre a data de compra (em Editar) para o prazo da garantia e das revisões ficar exato.
              </p>
            ) : null}
          </div>
        </div>
      </div>

      {w.active && revs.length ? (
        <Panel title="Revisões programadas" subtitle={`Tabela do fabricante · tolerância de ±${num(kb.revisionToleranceKm * 100)}% na quilometragem`}>
          <div className="mb-5 h-2 overflow-hidden rounded-full bg-zinc-800">
            <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-amber-500 transition-all" style={{ width: `${Math.min(100, (revs.filter((r) => r.state === "feita").length / revs.length) * 100)}%` }} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {revisionPages.items.map((r) => (
              <div key={r.rev.key} className={`rounded-xl border p-4 transition ${revTone[r.state]}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] uppercase tracking-widest text-zinc-400">{r.rev.label}</div>
                    <div className="font-display text-2xl font-bold text-zinc-50">{num(r.rev.km)} km</div>
                    <div className="text-xs text-zinc-500">ou até {dateBR(r.dueISO)} ({r.rev.months} meses)</div>
                  </div>
                  <span className="rounded-full border border-white/10 bg-black/40 px-2 py-0.5 text-[11px] text-zinc-200">{revLabel[r.state]}</span>
                </div>
                {r.state === "proxima" ? (
                  <div className="mt-2 text-sm text-amber-200">
                    Faltam {num(Math.max(0, r.remainingKm))} km · {Math.max(0, r.daysLeft)} dias
                  </div>
                ) : null}
                {r.done ? (
                  <div className="mt-2 text-sm text-emerald-300">
                    Feita em {dateBR(r.done.date)} com {num(r.done.km)} km · {money(r.done.cost)}
                  </div>
                ) : null}
                <button onClick={() => setOpen(open === r.rev.key ? null : r.rev.key)} className="mt-3 flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-100">
                  <ChevronDown className={`h-3.5 w-3.5 transition ${open === r.rev.key ? "rotate-180" : ""}`} /> {r.rev.items.length} itens da revisão
                </button>
                {open === r.rev.key ? (
                  <ul className="mt-2 space-y-1 text-xs text-zinc-300">
                    {r.rev.items.map((it) => (
                      <li key={it} className="flex gap-1.5">
                        <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-zinc-500" /> {it}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {!r.done ? (
                  <Button
                    size="sm"
                    onClick={() =>
                      actions.newMaintenance(vehicle.id, {
                        vehicle_id: vehicle.id,
                        category: "revisao",
                        item_key: r.rev.key,
                        title: `${r.rev.label} — ${num(r.rev.km)} km`,
                        description: r.rev.items.join("\n"),
                        km: kmNow,
                      })
                    }
                    className="mt-3 w-full bg-zinc-100 text-black hover:bg-white"
                  >
                    Registrar revisão feita
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
          <Pager {...revisionPages} />
          <p className="mt-4 text-xs text-zinc-500">
            Os itens de cada revisão seguem a lógica da tabela de manutenção do fabricante. Confira sempre a tabela oficial no manual (aba Ficha técnica) e o carimbo da concessionária.
          </p>
        </Panel>
      ) : null}

      <Panel title={w.active ? "Itens de desgaste e intervalos" : "Plano de manutenção do motorista"} subtitle="Registre cada troca para o sistema calcular a próxima automaticamente">
        <div className="grid gap-3 md:grid-cols-2">
          {planPages.items.map((p) => {
            const st = stateStyle[p.state];
            return (
              <div key={p.item.key} className="rounded-xl border border-white/[0.06] bg-black/30 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-medium text-zinc-100">{p.item.title}</div>
                    <div className="text-xs text-zinc-500">
                      A cada {[p.item.everyKm ? `${num(p.item.everyKm)} km` : null, p.item.everyMonths ? `${p.item.everyMonths} meses` : null].filter(Boolean).join(" ou ")}
                    </div>
                  </div>
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] ${st.cls}`}>{st.label}</span>
                </div>
                {p.pct !== null ? (
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-800">
                    <div className={`h-full ${st.bar}`} style={{ width: `${Math.min(100, p.pct * 100)}%` }} />
                  </div>
                ) : null}
                <div className="mt-2 text-xs text-zinc-400">
                  {p.last ? (
                    <>
                      Última: {dateBR(p.last.date)} com {num(p.last.km)} km. Próxima:{" "}
                      {[p.nextKm ? `${num(p.nextKm)} km` : null, p.nextDate ? dateBR(p.nextDate) : null].filter(Boolean).join(" ou ")}
                      {p.remainingKm !== null ? ` (${p.remainingKm < 0 ? "passou " : "faltam "}${num(Math.abs(p.remainingKm))} km)` : ""}
                    </>
                  ) : (
                    "Ainda sem registro. Informe quando foi feito pela última vez."
                  )}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-zinc-500">{p.item.detail}</p>
                <button
                  onClick={() =>
                    actions.newMaintenance(vehicle.id, { vehicle_id: vehicle.id, category: p.item.category, item_key: p.item.key, title: p.item.title, description: p.item.detail, km: kmNow })
                  }
                  className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-amber-400 hover:text-amber-300"
                >
                  <Plus className="h-3.5 w-3.5" /> Registrar troca
                </button>
              </div>
            );
          })}
        </div>
      <Pager {...planPages} />
      </Panel>
    </>
  );
}

// ---------------------------------------------------------------------------
function TipsPanel({ kb, vehicleId }: { kb: VehicleKB; vehicleId: string }) {
  const [q, setQ] = useState("");
  const [openP, setOpenP] = useState<number | null>(0);
  const [checked, setChecked] = useState<Record<number, boolean>>(() => {
    try {
      const raw = localStorage.getItem(`checklist-${vehicleId}-${todayISO()}`);
      return raw ? (JSON.parse(raw) as Record<number, boolean>) : {};
    } catch {
      return {};
    }
  });
  const toggle = (i: number) =>
    setChecked((c) => {
      const n = { ...c, [i]: !c[i] };
      try {
        localStorage.setItem(`checklist-${vehicleId}-${todayISO()}`, JSON.stringify(n));
      } catch {
        /* armazenamento indisponível */
      }
      return n;
    });
  const done = kb.dailyChecks.filter((_, i) => checked[i]).length;
  const probs = kb.problems.filter((p) => `${p.title} ${p.symptoms} ${p.cause}`.toLowerCase().includes(q.toLowerCase()));
  const problemPages = usePages(probs, 3);
  const tipPages = usePages(kb.tips, 3);
  const urg = { alta: "bg-red-500/15 text-red-300", média: "bg-amber-500/15 text-amber-300", baixa: "bg-emerald-500/15 text-emerald-300" };
  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_1.4fr]">
      <div className="space-y-5">
        <Panel title="Checklist antes de sair" subtitle={`${done}/${kb.dailyChecks.length} itens conferidos hoje`}>
          <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-zinc-800">
            <div className="h-full bg-emerald-500 transition-all" style={{ width: `${(done / kb.dailyChecks.length) * 100}%` }} />
          </div>
          <ul className="space-y-1.5">
            {kb.dailyChecks.map((c, i) => (
              <li key={c}>
                <button onClick={() => toggle(i)} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm hover:bg-white/5">
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${checked[i] ? "border-emerald-500 bg-emerald-500 text-black" : "border-zinc-600"}`}>
                    {checked[i] ? "✓" : ""}
                  </span>
                  <span className={checked[i] ? "text-zinc-500 line-through" : "text-zinc-200"}>{c}</span>
                </button>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Dicas de manutenção">
          <ul className="space-y-3">
            {tipPages.items.map((t) => (
              <li key={t} className="flex gap-3 text-sm leading-relaxed text-zinc-300">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" /> {t}
              </li>
            ))}
          </ul>
          <Pager {...tipPages} />
        </Panel>
      </div>
      <Panel
        title="Problemas comuns e como resolver"
        subtitle="Sintomas, causa provável e solução"
        right={
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-zinc-500" />
            <Input value={q} onChange={(e) => { setQ(e.target.value); problemPages.setPage(0); setOpenP(null); }} placeholder="Buscar sintoma..." className="w-52 border-zinc-700 bg-zinc-900 pl-8 text-zinc-100" />
          </div>
        }
      >
        <div className="space-y-2">
          {problemPages.items.map((p, i) => (
            <div key={p.title} className="overflow-hidden rounded-xl border border-white/[0.06] bg-black/30">
              <button onClick={() => setOpenP(openP === problemPages.page * problemPages.size + i ? null : problemPages.page * problemPages.size + i)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                <AlertTriangle className={`h-4 w-4 shrink-0 ${p.urgency === "alta" ? "text-red-400" : p.urgency === "média" ? "text-amber-400" : "text-emerald-400"}`} />
                <span className="flex-1 font-medium text-zinc-100">{p.title}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] uppercase tracking-wider ${urg[p.urgency]}`}>urgência {p.urgency}</span>
                <ChevronDown className={`h-4 w-4 text-zinc-500 transition ${openP === problemPages.page * problemPages.size + i ? "rotate-180" : ""}`} />
              </button>
              {openP === problemPages.page * problemPages.size + i ? (
                <div className="grid gap-3 border-t border-white/[0.06] px-4 py-3 text-sm sm:grid-cols-3">
                  <div>
                    <div className="mb-1 text-[11px] uppercase tracking-widest text-zinc-500">Sintomas</div>
                    <p className="text-zinc-300">{p.symptoms}</p>
                  </div>
                  <div>
                    <div className="mb-1 text-[11px] uppercase tracking-widest text-zinc-500">Causa provável</div>
                    <p className="text-zinc-300">{p.cause}</p>
                  </div>
                  <div>
                    <div className="mb-1 text-[11px] uppercase tracking-widest text-emerald-500">Como resolver</div>
                    <p className="text-zinc-200">{p.solution}</p>
                  </div>
                </div>
              ) : null}
            </div>
          ))}
          {probs.length === 0 ? <Empty text="Nada encontrado para essa busca." /> : null}
        </div>
        <Pager {...problemPages} />
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------
function SpecsPanel({ kb, vehicle, kmNow }: { kb: VehicleKB; vehicle: Vehicle; kmNow: number }) {
  const specPages = usePages(kb.specs, 6);
  const own = [
    { label: "Placa", value: plateFmt(vehicle.plate) },
    { label: "Proprietário", value: vehicle.owner_name || "—" },
    { label: "Ano / cor", value: `${vehicle.year} · ${vehicle.color || "—"}` },
    { label: "Quilometragem atual", value: `${num(kmNow)} km` },
    { label: "Tanque", value: vehicle.fuel_tank ? `${num(Number(vehicle.fuel_tank), 1)} L` : "—" },
    { label: "Data de compra", value: dateBR(vehicle.purchase_date) },
  ];
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel title="Seu veículo">
        <dl className="divide-y divide-zinc-800/80">
          {own.map((s) => (
            <div key={s.label} className="flex justify-between gap-4 py-2.5 text-sm">
              <dt className="text-zinc-500">{s.label}</dt>
              <dd className="text-right font-medium text-zinc-100">{s.value}</dd>
            </div>
          ))}
        </dl>
        {vehicle.notes ? <p className="mt-3 rounded-lg bg-black/30 p-3 text-sm text-zinc-400">{vehicle.notes}</p> : null}
      </Panel>
      <Panel title={`Ficha técnica — ${kb.name}`} subtitle={kb.specs.length ? "Dados do fabricante e da imprensa especializada" : "Modelo sem ficha cadastrada"}>
        {kb.specs.length ? (
          <dl className="divide-y divide-zinc-800/80">
            {specPages.items.map((s) => (
              <div key={s.label} className="flex justify-between gap-4 py-2.5 text-sm">
                <dt className="shrink-0 text-zinc-500">{s.label}</dt>
                <dd className="text-right text-zinc-100">{s.value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <Empty text="Use o manual do seu veículo como referência." />
        )}
        <Pager {...specPages} />
      </Panel>
      <Panel title="Combustível" className="lg:col-span-1">
        <div className="flex gap-3 text-sm leading-relaxed text-zinc-300">
          <Droplets className="mt-0.5 h-5 w-5 shrink-0 text-sky-400" /> {kb.fuelAdvice}
        </div>
      </Panel>
      <Panel title="Manuais e fontes">
        {kb.sources.length ? (
          <ul className="space-y-2">
            {kb.sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-lg bg-black/30 px-3 py-2.5 text-sm text-zinc-200 transition hover:bg-white/5">
                  <BookOpen className="h-4 w-4 shrink-0 text-amber-400" />
                  <span className="flex-1">{s.label}</span>
                  <ExternalLink className="h-3.5 w-3.5 text-zinc-500" />
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <Empty text="Sem fontes cadastradas para este modelo." />
        )}
      </Panel>
    </div>
  );
}

