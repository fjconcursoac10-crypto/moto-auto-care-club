import {linkFipeSelection} from "./VehicleValuation";
import { Bike, CarFront, ChevronDown } from "lucide-react";
import { VehicleCatalog } from "./VehicleCatalog";
import { cleanPanelNotes, preservePanelNotes } from "./PanelReadings";
import { fillStatus, fillLabels, cleanFillNotes, encodeFillNotes, intervalLabel, type FillStatus } from "./fillStatus";
import { knowledgeFor } from "./knowledge";
import { fillMetrics } from "./metrics";
import { tankSpec, classifyFill } from "./tank";
import { Children, createContext, isValidElement, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import {
  EXPENSE_CATEGORIES,
  FUEL_TYPES,
  MAINTENANCE_CATEGORIES,
  dateBR,
  errMsg,
  fuelStats,
  money,
  num,
  todayISO,
  vehicleName,
  type Expense,
  type ExpenseCategory,
  type FuelType,
  type Fueling,
  type Maintenance,
  type MaintenanceCategory,
  type Vehicle,
  type VehicleType,
} from "./lib";

export function Field({ label, children, hint, className = "" }: { label: string; children: ReactNode; hint?: string | undefined; className?: string }) {
  return (
    <div className={`min-w-0 space-y-1 ${className}`}>
      <Label className="text-xs font-medium text-zinc-300">{label}</Label>
      {children}
      {hint ? <p className="text-xs leading-snug text-zinc-400">{hint}</p> : null}
    </div>
  );
}

export function NativeSelect({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-10 w-full min-w-0 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-sm text-zinc-100 outline-none focus:ring-2 focus:ring-amber-500/50"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

const inputCls = "min-w-0 rounded-lg border-zinc-700 bg-zinc-900 text-zinc-100 focus-visible:ring-amber-400/50";

function Shell({
  open, onOpenChange, title, description, children, onSubmit, saving, submitLabel = "Salvar", steps = true, fuelLayout = false, vehicleLayout = false,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description: string;
  children: ReactNode;
  onSubmit: () => void;
  saving: boolean;
  submitLabel?: string;
  steps?: boolean;
  fuelLayout?: boolean;
  vehicleLayout?: boolean;
}) {
  const [step, setStep] = useState(0);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 639px), (max-height: 740px)");
    const sync = () => setCompact(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  useEffect(() => { if (open) setStep(0); }, [open]);
  // Flatten only the field grids; keep controls such as vehicle type and
  // calculated summaries intact. Form state lives in the parent dialogs.
  const fields = Children.toArray(children).flatMap((child) => {
    if (!fuelLayout && !vehicleLayout && isValidElement<{ className?: string; children?: ReactNode }>(child) && child.type === "div" && child.props.className === "grid grid-cols-2 gap-3") {
      return Children.toArray(child.props.children);
    }
    return [child];
  });
  const size = steps ? (compact ? 3 : 6) : fields.length || 1;
  const count = Math.max(1, Math.ceil(fields.length / size));
  const page = Math.min(step, count - 1);
  const visible = fields.slice(page * size, (page + 1) * size);
  return (
    <Dialog open={open} onOpenChange={(value) => { if (!saving) onOpenChange(value); }}>
      <DialogContent className={`${vehicleLayout?"garage-vehicle-dialog":"garage-dialog"} w-[calc(100%-1.5rem)] ${fuelLayout ? "max-w-[1080px] flex flex-col overflow-hidden gap-2 p-3 sm:p-4" : vehicleLayout ? "max-w-[680px] sm:max-w-[680px] flex flex-col max-h-[85dvh] overflow-hidden gap-2 p-3 sm:p-4" : "max-w-[900px] gap-3 p-4 sm:p-6"} rounded-2xl border-zinc-700 bg-zinc-950 text-zinc-100`}>
        <DialogHeader className={vehicleLayout?"shrink-0 border-b border-white/10 pb-2 pr-7 text-left gap-1":"border-b border-white/10 pb-3 pr-8 text-left"}>
          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-400">Garagem Pro · Registro</div>
          <DialogTitle className={vehicleLayout?"text-lg font-semibold text-white":"font-display text-2xl font-bold text-white sm:text-3xl"}>{title}</DialogTitle>
          <DialogDescription className="text-xs leading-relaxed text-zinc-300 sm:text-sm">{description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); if (page < count - 1) setStep(page + 1); else onSubmit(); }} className={fuelLayout||vehicleLayout ? "flex min-h-0 min-w-0 flex-col gap-2" : "min-w-0 space-y-3"}>
          {count > 1 ? <div className="flex items-center gap-3" aria-label="Etapas do formulário">
            <span className="shrink-0 text-xs font-medium text-zinc-300" aria-live="polite">Etapa {page + 1} de {count}</span>
            <div className="flex flex-1 gap-1.5">{Array.from({ length: count }, (_, i) => <button key={i} type="button" aria-label={`Ir para etapa ${i + 1}`} aria-current={i === page ? "step" : undefined} disabled={saving} onClick={() => setStep(i)} className={`h-2 flex-1 rounded-full focus-visible:outline-2 focus-visible:outline-amber-400 ${i === page ? "bg-amber-400" : i < page ? "bg-amber-400/40" : "bg-zinc-800"}`} />)}</div>
          </div> : null}
          <div className={fuelLayout ? "min-h-0 overflow-y-auto grid grid-cols-1 gap-2 rounded-xl border border-white/10 bg-white/[0.025] p-2 lg:grid-cols-2" : vehicleLayout ? "min-h-0 overflow-y-auto grid grid-cols-1 gap-2 p-1" : "garage-form-grid grid grid-cols-1 gap-3 rounded-xl border border-white/10 bg-white/[0.025] p-3 sm:grid-cols-2 lg:grid-cols-3"}>
            {visible.map((child, i) => <div key={page * size + i} className={fuelLayout ? (i===0 ? "col-span-full min-w-0" : "min-w-0") : isValidElement(child) && child.type === Field ? "min-w-0" : "col-span-full min-w-0"}>{child}</div>)}
          </div>
          <DialogFooter className="shrink-0 flex-row flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 sm:justify-between sm:space-x-0">
            <Button type="button" variant="ghost" disabled={saving} onClick={() => onOpenChange(false)} className="min-h-10 text-zinc-300 hover:bg-zinc-800">Cancelar</Button>
            <div className="flex flex-wrap gap-2">
              {page > 0 ? <Button type="button" variant="secondary" disabled={saving} onClick={() => setStep(page - 1)} className="min-h-10 border border-white/10 bg-zinc-800 text-white">Voltar</Button> : null}
              <Button type="submit" disabled={saving} className={vehicleLayout?"h-10 bg-amber-400 px-4 text-sm font-semibold text-black hover:bg-amber-300":"min-h-12 bg-amber-400 px-6 text-base font-bold text-black hover:bg-amber-300 sm:min-w-56"}>{saving ? "Salvando..." : page < count - 1 ? "Continuar" : submitLabel}</Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Brazilian input masks: integer odometer and currency in cents.
const kmMask = (value: string) => {
  const digits = value.replace(/\D/g, "").slice(0, 9);
  return digits ? Number(digits).toLocaleString("pt-BR") : "";
};
const moneyMask = (value: string) => {
  const digits = value.replace(/\D/g, "").slice(0, 12);
  return digits ? (Number(digits) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "";
};
const formatMoneyInput = (value: number) => Number(value).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const toNum = (s: string) => Number(String(s).replace(/\./g, "").replace(",", ".")) || 0;
const toDec = (s: string) => {
  const t = String(s).trim();
  // aceita "6,49" e "6.49"
  return Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t) || 0;
};

// ---------------------------------------------------------------------------
// Veículo
// ---------------------------------------------------------------------------
function vehicleColorHex(value: string) {
  const key=value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
  const colors: Record<string,string>={preta:"#171717",preto:"#171717",branca:"#f5f5f5",branco:"#f5f5f5",prata:"#b8bec6",cinza:"#737373",grafite:"#404040",vermelha:"#b91c1c",vermelho:"#b91c1c",azul:"#2563eb",verde:"#15803d",amarela:"#eab308",amarelo:"#eab308",marrom:"#78350f",bege:"#d6c7ad",laranja:"#ea580c",rosa:"#db2777",roxa:"#7e22ce",roxo:"#7e22ce"};
  return colors[key]??"#b8bec6";
}

export function VehicleDialog({
  open,
  onOpenChange,
  vehicle,
  firstAccess=false,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  vehicle: Vehicle | null;
  firstAccess?:boolean;
  onCreated?:(id:string)=>void;
}) {
  const [f, setF] = useState({
    type: "carro" as VehicleType,
    brand: "",
    model: "",
    version: "",
    year: String(new Date().getFullYear()),
    color: "",
    color_hex: "#b8bec6",
    plate: "",
    owner_name: "",
    current_km: "0",
    fuel_tank: "",
    purchase_date: "",
    photo_url: "",
    notes: "",
  });
  const [saving, setSaving] = useState(false);
  const [manual, setManual] = useState(false);
  const [catalogChosen, setCatalogChosen] = useState(false);
  const [fipeSelection,setFipeSelection]=useState<{brandCode:string;modelCode:string;yearCode:string;fipeCode?:string}|null>(null);
  useEffect(() => {
    if (!open) return;
    setManual(!!vehicle);
    setCatalogChosen(false);
    setFipeSelection(null);
    setF({
      type: vehicle?.type ?? "carro",
      brand: vehicle?.brand ?? "",
      model: vehicle?.model ?? "",
      version: vehicle?.version ?? "",
      year: String(vehicle?.year ?? new Date().getFullYear()),
      color: vehicle?.color ?? "",
      color_hex: vehicle?.color_hex ?? "#b8bec6",
      plate: vehicle?.plate ?? "",
      owner_name: vehicle?.owner_name ?? "",
      current_km: kmMask(String(vehicle?.current_km ?? 0)),
      fuel_tank: vehicle?.fuel_tank != null ? String(vehicle.fuel_tank) : "",
      purchase_date: vehicle?.purchase_date ?? "",
      photo_url: vehicle?.photo_url ?? "",
      notes: cleanPanelNotes(vehicle?.notes ?? null),
    });
  }, [open, vehicle]);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  const submit = async () => {
    if (!f.brand.trim() || !f.model.trim()) { toast.error("Informe a marca e o modelo."); return; }
    if (!Number.isInteger(Number(f.year)) || Number(f.year)<1886 || Number(f.year)>new Date().getFullYear()+2) { toast.error("Informe um ano-modelo válido."); return; }
    setSaving(true);
    const row = {
      type: f.type,
      brand: f.brand.trim(),
      model: f.model.trim(),
      version: f.version.trim() || null,
      year: Number(f.year) || new Date().getFullYear(),
      color: f.color.trim(),
      color_hex: f.color === (vehicle?.color ?? "") ? f.color_hex : vehicleColorHex(f.color),
      plate: f.plate.trim().toUpperCase(),
      owner_name: f.owner_name.trim(),
      current_km: toNum(f.current_km),
      fuel_tank: f.fuel_tank ? toDec(f.fuel_tank) : null,
      purchase_date: f.purchase_date || null,
      photo_url: f.photo_url.trim() || null,
      notes: preservePanelNotes(f.notes,vehicle?.notes??null),
    };
    try {
      const {data:saved,error}=vehicle
        ? await supabase.from("vehicles").update(row).eq("id",vehicle.id).select("id").single()
        : await supabase.from("vehicles").insert(row).select("*").single();
      if(error)throw error;
      if(!saved?.id)throw new Error("O banco não retornou a identificação do veículo.");
      toast.success(vehicle?"Veículo atualizado":"Veículo cadastrado");
      onOpenChange(false);
      if(!vehicle){
        onCreated?.(saved.id);
        if(fipeSelection&&!manual&&!fipeSelection.fipeCode){
          void linkFipeSelection(saved as Vehicle,fipeSelection).catch(()=>toast.info("Veículo salvo. Consulte a FIPE no painel."));
        }
      }
    }catch(error){toast.error("Não foi possível salvar: "+errMsg(error));}
    finally{setSaving(false);}
  };

  const control = "h-9 w-full min-w-0 rounded-md border border-border bg-background px-2.5 text-sm text-foreground shadow-none focus-visible:ring-1 focus-visible:ring-amber-500";
  const field = (label: string, key: keyof typeof f, placeholder = "", type = "text") => (
    <label className="grid min-w-0 gap-1 text-xs font-medium text-muted-foreground">
      {label}<Input className={control} type={type} value={f[key]} onChange={e=>set(key)(e.target.value)} placeholder={placeholder}/>
    </label>
  );
  const changeCategory=(t:VehicleType)=>{
    if(t===f.type)return;
    setCatalogChosen(false);
    setFipeSelection(null);
    setF(p=>({...p,type:t,brand:"",model:"",version:"",year:String(new Date().getFullYear()),photo_url:"",fuel_tank:""}));
  };
  return (
    <Dialog open={open} onOpenChange={next=>{if(!saving)onOpenChange(next);}}>
      <DialogContent className="garage-vehicle-register flex w-[calc(100%-24px)] max-w-[640px] sm:max-w-[640px] max-h-[calc(100dvh-32px)] flex-col gap-0 overflow-hidden rounded-xl border border-border bg-background p-0 shadow-2xl">
        <DialogHeader className="shrink-0 space-y-1 border-b border-border px-4 py-3 pr-14 text-left">
          <div className="text-[10px] font-semibold uppercase tracking-widest text-amber-600 dark:text-amber-400">Garagem Pro / Veículos</div>
          <DialogTitle className="text-lg font-semibold tracking-tight text-foreground">{vehicle?"Editar veículo":firstAccess?"Cadastre seu primeiro veículo":"Adicionar veículo"}</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">Identifique o veículo e informe os dados essenciais.</DialogDescription>
        </DialogHeader>
        <form onSubmit={e=>{e.preventDefault();if(!saving)void submit();}} className="flex min-h-0 flex-col">
          <div className="min-h-0 space-y-3 overflow-y-auto overscroll-contain px-4 py-3">
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted p-1" aria-label="Categoria do veículo">
              {(["moto","carro"] as const).map(t=><button key={t} type="button" aria-pressed={f.type===t} onClick={()=>changeCategory(t)} className={"flex h-9 items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-amber-500 "+(f.type===t?"bg-background text-foreground shadow-sm ring-1 ring-amber-500/70":"text-muted-foreground hover:text-foreground")}>{t==="moto"?<Bike className="size-4" aria-hidden="true"/>:<CarFront className="size-4" aria-hidden="true"/>}{t==="moto"?"Moto":"Carro"}</button>)}
            </div>
            {!vehicle?<div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Identificação</span>
              <button type="button" className="text-xs font-medium text-amber-700 hover:underline dark:text-amber-400" onClick={()=>{setManual(p=>!p);setCatalogChosen(false);setFipeSelection(null);}}>{manual?"Buscar no catálogo FIPE":"Preencher manualmente"}</button>
            </div>:null}
            {!vehicle&&!manual&&!catalogChosen?<VehicleCatalog key={f.type} type={f.type} color={f.color_hex} onPick={value=>{setF(p=>({...p,brand:value.brand,model:value.model,year:value.year??p.year,version:"",fuel_tank:value.fuelTank?String(value.fuelTank):p.fuel_tank}));setCatalogChosen(true);setFipeSelection(value);}}/>:null}
            {!vehicle&&!manual&&catalogChosen?<div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/50 px-3 py-2"><div className="min-w-0"><p className="truncate text-sm font-semibold text-foreground">{f.brand} {f.model}</p><p className="text-xs text-muted-foreground">Ano-modelo {f.year}</p></div><button type="button" className="shrink-0 text-xs font-medium text-amber-700 dark:text-amber-400" onClick={()=>{setCatalogChosen(false);setFipeSelection(null);setF(p=>({...p,brand:"",model:"",version:"",fuel_tank:""}));}}>Alterar</button></div>:null}
            {manual||vehicle?<div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{field("Marca","brand","Ex.: Honda")}{field("Modelo","model","Ex.: CB 650R")}{field("Versão","version","Opcional")}{field("Ano-modelo","year","","number")}</div>:null}
            <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2 sm:grid-cols-3">
              <label className="grid min-w-0 gap-1 text-xs font-medium text-muted-foreground">Quilometragem (km)<Input className={control} inputMode="numeric" value={f.current_km} onChange={e=>set("current_km")(kmMask(e.target.value))}/></label>
              <label className="grid min-w-0 gap-1 text-xs font-medium text-muted-foreground">Placa · opcional<Input className={control+" uppercase"} value={f.plate} onChange={e=>set("plate")(e.target.value.toUpperCase())} placeholder="ABC1D23" maxLength={8}/></label>
              {field("Cor · opcional","color","Ex.: preta, prata, vermelha")}
            </div>
            <details className="group rounded-lg border border-border" open={vehicle?true:undefined}>
              <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-xs font-medium text-foreground">Informações complementares <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true"/></summary>
              <div className="grid gap-2 border-t border-border p-3 sm:grid-cols-3">
                {field("Proprietário","owner_name")}
                <label className="grid min-w-0 gap-1 text-xs font-medium text-muted-foreground">Tanque (litros)<Input className={control} inputMode="decimal" value={f.fuel_tank} onChange={e=>set("fuel_tank")(e.target.value)}/></label>
                {field("Data da compra","purchase_date","","date")}
                <label className="grid gap-1 text-xs font-medium text-muted-foreground sm:col-span-3">Foto própria (link)<Input className={control} value={f.photo_url} onChange={e=>set("photo_url")(e.target.value)} placeholder="https://..."/></label>
                <label className="grid gap-1 text-xs font-medium text-muted-foreground sm:col-span-3">Observações<Textarea className="min-h-16 resize-y border-border bg-background text-sm text-foreground" value={f.notes} onChange={e=>set("notes")(e.target.value)} rows={2}/></label>
              </div>
            </details>
          </div>
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border px-4 py-3">
            <Button type="button" variant="outline" size="sm" disabled={saving} onClick={()=>onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" size="sm" disabled={saving||!f.brand.trim()||!f.model.trim()||(!manual&&!vehicle&&!catalogChosen)} className="bg-amber-400 px-4 font-semibold text-black hover:bg-amber-300">{saving?"Salvando…":vehicle?"Salvar alterações":"Cadastrar veículo"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Abastecimento
// ---------------------------------------------------------------------------
export function FuelDialog({
  open,
  onOpenChange,
  vehicles,
  vehicleId,
  fueling,
  fuelings,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  vehicles: Vehicle[];
  vehicleId: string | null;
  fueling: Fueling | null;
  fuelings: Fueling[];
}) {
  const [f, setF] = useState({
    vehicle_id: "",
    date: todayISO(),
    km: "",
    mode: "valor" as "valor" | "litros",
    liters: "",
    price: "",
    total: "",
    fuel_type: "gasolina_comum" as FuelType,
    full_tank: false,
    fill_status: "unknown" as FillStatus,
    station: "",
    notes: "",
  });
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!open) return;
    const vid = fueling?.vehicle_id ?? vehicleId ?? vehicles[0]?.id ?? "";
    const lastOfVehicle = [...fuelings].filter((x) => x.vehicle_id === vid).sort((a, b) => b.km - a.km)[0];
    const v = vehicles.find((x) => x.id === vid);
    setF({
      vehicle_id: vid,
      date: fueling?.date?.slice(0, 10) ?? todayISO(),
      km: fueling ? kmMask(String(fueling.km)) : "",
      mode: "valor",
      liters: fueling ? String(fueling.liters).replace(".", ",") : "",
      price: fueling ? formatMoneyInput(fueling.price_per_liter) : lastOfVehicle ? formatMoneyInput(lastOfVehicle.price_per_liter) : "",
      total: fueling ? formatMoneyInput(fueling.total) : "",
      fuel_type: fueling?.fuel_type ?? lastOfVehicle?.fuel_type ?? (v?.type === "carro" ? "etanol" : "gasolina_comum"),
      full_tank: fueling?.full_tank ?? false,
      fill_status: fueling ? fillStatus(fueling) : "unknown",
      station: fueling?.station ?? lastOfVehicle?.station ?? "",
      notes: cleanFillNotes(fueling?.notes ?? null),
    });
  // Initialize only when the dialog or edited record changes, not on live refresh.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, fueling?.id, vehicleId]);

  // Preço do litro + (valor pago OU litros) => o sistema calcula o que falta
  const P = toDec(f.price);
  const L = f.mode === "litros" ? toDec(f.liters) : P > 0 ? toDec(f.total) / P : 0;
  const T = f.mode === "valor" ? toDec(f.total) : L * P;

  const vehicle = vehicles.find((x) => x.id === f.vehicle_id);
  const tank = vehicle ? tankSpec(vehicle) : { capacity: null };
  const fill = classifyFill(L, f.fuel_type === 'gnv' ? null : tank.capacity);
  const confirmed = f.fill_status === "full" || f.fill_status === "topup";
  const vehicleFuel = useMemo(() => fuelings.filter((x) => x.vehicle_id === f.vehicle_id && x.id !== fueling?.id), [fuelings, f.vehicle_id, fueling]);
  const kmVal = Number(f.km.replace(/\./g, "").trim());
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(f.date) && f.date >= "1900-01-01" && f.date <= todayISO() && !Number.isNaN(Date.parse(f.date)) && new Date(f.date).toISOString().slice(0,10) === f.date;
  const prior = vehicleFuel.filter(x=>x.date < f.date || (x.date === f.date && Number(x.km) <= kmVal)).sort((a,b)=>b.date.localeCompare(a.date)||Number(b.km)-Number(a.km));
  const later = vehicleFuel.filter(x=>x.date > f.date || (x.date === f.date && Number(x.km)>kmVal)).sort((a,b)=>a.date.localeCompare(b.date)||Number(a.km)-Number(b.km));
  const prevFill = prior[0];
  const lower = prior.reduce((m,x)=>Math.max(m,Number(x.km)),0);
  const upper = later.reduce((m,x)=>Math.min(m,Number(x.km)),Infinity);
  const historical = !!later.length;
  const days = prevFill && validDate ? (Date.parse(f.date)-Date.parse(prevFill.date))/86400000 : undefined;
  const dist = prevFill && kmVal > Number(prevFill.km) ? kmVal - Number(prevFill.km) : 0;
  // Mesmo cálculo do painel: aplica o lançamento em digitação sobre o histórico anterior.
  const draft = prevFill && validDate && kmVal > Number(prevFill.km)
    ? fillMetrics([...prior, { id: "__novo", vehicle_id: f.vehicle_id, date: f.date, km: kmVal, liters: L, total: T, price_per_liter: P, fuel_type: f.fuel_type, full_tank: confirmed, station: null, notes: null, created_at: "9999" }]).find((r) => r.f.id === "__novo")
    : undefined;
  const exact = !!draft?.measured;
  const kml = L > 0 && draft?.kml ? draft.kml : 0;
  const costKm = T > 0 && kml && draft?.costPerKm ? draft.costPerKm : 0;
  const kmReal = costKm > 0 ? 1 / costKm : 0;
  const before = fuelStats(prior);
  const delta = kml && before.avgConsumption ? kml / before.avgConsumption - 1 : 0;
  const autonomy = kml && vehicle?.fuel_tank ? kml * Number(vehicle.fuel_tank) : 0;

  const submit = async () => {
    if (!f.vehicle_id || !vehicles.some(v=>v.id===f.vehicle_id)) { toast.error("Escolha o veículo correspondente."); return; }
    if(f.fill_status==="unknown"){toast.error("Selecione o tipo de abastecimento.");return;}
    if (!validDate) { toast.error("Informe uma data válida, até hoje, com ano de quatro dígitos."); return; }
    if (!f.km.trim() || !Number.isSafeInteger(kmVal) || kmVal < 0) { toast.error("Informe a quilometragem válida do painel."); return; }
    if (!Number.isFinite(P) || P <= 0) { toast.error("Informe o preço do litro."); return; }
    if (!Number.isFinite(L) || !Number.isFinite(T) || L <= 0 || T <= 0) { toast.error(f.mode === "valor" ? "Informe o valor pago (R$)." : "Informe quantos litros foram abastecidos."); return; }
    if (kmVal < lower || kmVal > upper) { toast.warning("Quilometragem fora da sequência histórica", { description: "O registro será salvo. Confira os lançamentos anteriores e posteriores para evitar médias incorretas." }); }
    setSaving(true);
    const row = {
      vehicle_id: f.vehicle_id,
      date: f.date,
      km: kmVal,
      liters: Number(L.toFixed(3)),
      price_per_liter: P,
      total: Number(T.toFixed(2)),
      fuel_type: f.fuel_type,
      full_tank: confirmed,
      station: f.station.trim() || null,
      notes: encodeFillNotes(f.notes,f.fill_status),
    };
    const { error } = fueling
      ? await supabase.from("fuelings").update(row).eq("id", fueling.id)
      : await supabase.from("fuelings").insert(row);
    if (!error) {
      if (!historical && vehicle && kmVal > vehicle.current_km) await supabase.from("vehicles").update({ current_km: kmVal }).eq("id", vehicle.id).lt("current_km", kmVal);
    }
    setSaving(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Abastecimento registrado", {
      description: [dist ? `Rodou ${num(dist)} km desde o último` : null, `${num(L, 2)} L`, money(T), kml ? `${exact ? "" : "≈ "}${num(kml, 1)} km/l` : null, costKm ? `${money(costKm)}/km` : null].filter(Boolean).join(" · "),
      duration: 12000,
    });
    onOpenChange(false);
  };

  const big = "h-10 border-zinc-700 bg-zinc-900 text-lg font-semibold text-zinc-100";
  return (
    <Shell
      open={open}
      onOpenChange={onOpenChange}
      title={fueling ? "Editar abastecimento" : "Novo abastecimento"}
      description="Informe o km do painel, o preço do litro e o valor pago (ou os litros). O sistema calcula o resto e atualiza seus gráficos."
      onSubmit={() => void submit()}
      saving={saving}
      submitLabel={fueling ? "Salvar alterações" : "Registrar abastecimento"}
      steps={false}
      fuelLayout
    >
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Field label="Veículo">
          <NativeSelect
            value={f.vehicle_id}
            onChange={(v) => setF((p) => ({ ...p, vehicle_id: v }))}
            options={vehicles.map((v) => ({ value: v.id, label: `${vehicleName(v)}${v.plate ? ` · ${v.plate}` : ""}` }))}
          />
        </Field>
        <Field label="Data">
          <Input className={inputCls} type="date" min="1900-01-01" max={todayISO()} value={f.date} onChange={(e) => setF((p) => ({ ...p, date: e.target.value }))} />
        </Field>
        <Field label="Km do painel (odômetro)" hint={prevFill ? `Anterior: ${num(prevFill.km)} km · ${intervalLabel(days)}` : "Sem registro anterior"}>
          <Input className={inputCls} inputMode="numeric" value={f.km} onChange={(e) => setF((p) => ({ ...p, km: kmMask(e.target.value) }))} placeholder="Ex.: 12.350" />
        </Field>
        <div role="status" className="col-span-full rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-sm text-zinc-200">
          {!prevFill ? "Primeiro abastecimento deste veículo: os km rodados aparecem a partir do próximo." : !dist ? `Digite o km do painel para ver quanto rodou. Último abastecimento: ${num(prevFill.km)} km em ${dateBR(prevFill.date)}.` : (
            <>
              <strong className="block font-display text-2xl text-amber-300">Você rodou {num(dist)} km</strong>
              <span>desde o último abastecimento ({dateBR(prevFill.date)}, {num(prevFill.km)} km)</span>
              {kml ? <span className="mt-1 block font-semibold">{exact ? "" : "≈ "}{num(kml, 1)} km/l{costKm ? ` · ${money(costKm)} por km` : ""}{exact ? "" : " (estimativa)"}</span> : <span className="mt-1 block text-xs text-zinc-400">Informe preço e valor para ver km/l e custo por km.</span>}
            </>
          )}
        </div>
        <Field label="Combustível" className="col-span-full">
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(FUEL_TYPES) as FuelType[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setF((p) => ({ ...p, fuel_type: k }))}
                className={`rounded-full border px-3 py-1 text-xs transition ${
                  f.fuel_type === k ? "border-transparent text-black" : "border-zinc-700 text-zinc-300 hover:border-zinc-500"
                }`}
                style={f.fuel_type === k ? { background: FUEL_TYPES[k].color } : undefined}
              >
                {FUEL_TYPES[k].label}
              </button>
            ))}
          </div>
        </Field>
      </div>

      <div className="space-y-2 rounded-xl border border-white/[0.08] bg-black/30 p-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">Como você quer informar?</span>
          <div className="inline-flex rounded-lg border border-zinc-800 bg-black/40 p-0.5">
            {([
              ["valor", "Valor pago (R$)"],
              ["litros", "Litros"],
            ] as const).map(([k, l]) => (
              <button
                key={k}
                type="button"
                onClick={() =>
                  setF((p) => ({
                    ...p,
                    mode: k,
                    total: k === "valor" && T ? T.toFixed(2).replace(".", ",") : p.total,
                    liters: k === "litros" && L ? L.toFixed(2).replace(".", ",") : p.liters,
                  }))
                }
                className={`rounded-md px-3 py-1 text-xs font-semibold transition ${f.mode === k ? "bg-amber-500 text-black" : "text-zinc-400 hover:text-zinc-100"}`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Preço do litro (R$)">
            <Input className={big} inputMode="decimal" value={f.price} onChange={(e) => setF((p) => ({ ...p, price: moneyMask(e.target.value) }))} placeholder="6,29" />
          </Field>
          {f.mode === "valor" ? (
            <Field label="Valor pago (R$)">
              <Input className={big} inputMode="decimal" value={f.total} onChange={(e) => setF((p) => ({ ...p, total: moneyMask(e.target.value) }))} placeholder="150,00" />
            </Field>
          ) : (
            <Field label="Litros abastecidos">
              <Input className={big} inputMode="decimal" value={f.liters} onChange={(e) => setF((p) => ({ ...p, liters: e.target.value }))} placeholder="23,85" />
            </Field>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-amber-500/10 px-3 py-2">
            <div className="text-[10px] uppercase tracking-widest text-amber-300/80">Litros abastecidos</div>
            <div className="font-display text-xl font-bold text-amber-200">{L ? `${num(L, 2)} L` : "—"}</div>
          </div>
          <div className="rounded-lg bg-amber-500/10 px-3 py-2">
            <div className="text-[10px] uppercase tracking-widest text-amber-300/80">Valor total</div>
            <div className="font-display text-2xl font-bold text-amber-200">{T ? money(T) : "—"}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Tipo de abastecimento (obrigatório)" hint="Tanque cheio e completou o tanque encerram o abastecimento com tanque cheio.">
          <div role="group" aria-label="Tipo de abastecimento" className="grid gap-1">
            {(["full","topup","normal"] as const).map(status=><button key={status} type="button" aria-pressed={f.fill_status===status} onClick={()=>setF(p=>({...p,fill_status:status,full_tank:status!=="normal"}))} className={`rounded-lg border px-2 py-1.5 text-left text-xs ${f.fill_status===status?"border-amber-500 bg-amber-500/15 font-semibold text-amber-300":"border-zinc-700 text-zinc-300"}`}>{fillLabels[status]} · {status==="full"?"Encheu a partir de vazio/reserva":status==="topup"?"Adicionou até ficar cheio":"Não completou"}</button>)}
          </div><p className="mt-1 text-xs text-zinc-400">{fill.label}{fill.percent!==null?" · "+num(fill.percent,1)+"% da capacidade":""}</p>
        </Field>
        <Field label="Posto">
          <Input className={inputCls} value={f.station} onChange={(e) => setF((p) => ({ ...p, station: e.target.value }))} />
        </Field>
      </div>

      <details className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-2">
        <summary className="cursor-pointer text-xs font-semibold text-emerald-300">Cálculo automático · {kml ? `${exact ? "" : "≈ "}${num(kml,1)} km/l` : "ver detalhes"}</summary>
        {kml ? (
          <>
            <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
              {[
                ["Rodou", `${num(dist)} km`],
                ["Consumo", `${num(kml, 1)} km/l`],
                ["Custo por km", money(costKm)],
                ["Km por R$ 1", `${num(kmReal, 2)} km`],
              ].map(([a, b]) => (
                <div key={a} className="rounded-lg bg-black/30 px-2 py-2">
                  <div className="font-display text-lg font-bold text-zinc-50">{b}</div>
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500">{a}</div>
                </div>
              ))}
            </div>
            <div className="mt-2 space-y-1 text-xs text-zinc-400">
              {before.avgConsumption ? (
                <div>
                  Sua média é {num(before.avgConsumption, 1)} km/l:{" "}
                  <span className={delta >= 0 ? "text-emerald-300" : "text-red-300"}>
                    {delta >= 0 ? "▲" : "▼"} {num(Math.abs(delta) * 100, 1)}% {delta >= 0 ? "melhor" : "pior"}
                  </span>{" "}
                  neste trecho.
                </div>
              ) : null}
              {autonomy ? <div>Autonomia estimada com o tanque cheio: {num(autonomy)} km.</div> : null}
              {!exact ? <div className="text-amber-300">Estimativa: para consumo exato, complete o tanque neste e no próximo abastecimento.</div> : null}
            </div>
          </>
        ) : (
          <p className="text-xs text-zinc-400">
            {prevFill
              ? "Informe km, preço e valor para calcular o trecho."
              : "Este é o primeiro registro: a partir do próximo abastecimento o sistema calcula consumo, custo por km e médias."}
          </p>
        )}
      </details>

      <Field label="Observações">
        <Input className={inputCls} value={f.notes} onChange={(e) => setF((p) => ({ ...p, notes: e.target.value }))} />
      </Field>
    </Shell>
  );
}

// ---------------------------------------------------------------------------
// Manutenção
// ---------------------------------------------------------------------------
export interface MaintenancePreset {
  vehicle_id: string;
  category: MaintenanceCategory;
  item_key: string | null;
  title: string;
  description: string;
  km: number;
}

export function MaintenanceDialog({
  open,
  onOpenChange,
  vehicles,
  vehicleId,
  maintenance,
  preset,
  defaultKm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  vehicles: Vehicle[];
  vehicleId: string | null;
  maintenance: Maintenance | null;
  preset: MaintenancePreset | null;
  defaultKm: (vehicleId: string) => number;
}) {
  const [f, setF] = useState({
    vehicle_id: "",
    date: todayISO(),
    km: "",
    category: "oleo" as MaintenanceCategory,
    item_key: "" as string,
    title: "",
    description: "",
    cost: "",
    labor: "",
    shop: "",
    next_km: "",
    next_date: "",
  });
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!open) return;
    const vid = maintenance?.vehicle_id ?? preset?.vehicle_id ?? vehicleId ?? vehicles[0]?.id ?? "";
    const split = maintenance?.description?.match(/\n?\[Garagem Pro: peça R\$ (\d+\.\d{2}); serviço R\$ (\d+\.\d{2})\]$/);
    setF({
      vehicle_id: vid,
      date: maintenance?.date ?? todayISO(),
      km: String(maintenance?.km ?? preset?.km ?? (vid ? defaultKm(vid) : "")),
      category: maintenance?.category ?? preset?.category ?? "oleo",
      item_key: maintenance?.item_key ?? preset?.item_key ?? "",
      title: maintenance?.title ?? preset?.title ?? "",
      description: split ? (maintenance?.description || "").slice(0, split.index).trim() : maintenance?.description ?? preset?.description ?? "",
      cost: split ? formatMoneyInput(Number(split[1])) : maintenance ? formatMoneyInput(maintenance.cost) : "",
      labor: split ? formatMoneyInput(Number(split[2])) : "",
      shop: maintenance?.shop ?? "",
      next_km: maintenance?.next_km != null ? String(maintenance.next_km) : "",
      next_date: maintenance?.next_date ?? "",
    });
  // Keep unsaved edits during background refresh.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, maintenance?.id, preset, vehicleId]);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  const vehicle = vehicles.find(v=>v.id===f.vehicle_id);
  const plan = vehicle ? knowledgeFor(vehicle).plan : [];
  const normalized = f.title.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const inferredKey = /bateria|\berbs\b|\betx\b|\byt[xz]\b/.test(normalized) && f.category==="eletrica" ? "bateria" :
    /filtro.*oleo/.test(normalized) ? "filtro-oleo" :
    /filtro.*ar/.test(normalized) ? "filtro-ar" :
    /pastilha/.test(normalized) ? "pastilhas" :
    /fluido.*freio/.test(normalized) ? "fluido-freio" :
    /vela/.test(normalized) ? "velas" :
    f.category==="oleo" ? "oleo" : "";
  const item = plan.find(x=>x.key===(f.item_key==="manual"?"":f.item_key||inferredKey));
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(f.date) && f.date >= "1900-01-01" && f.date <= todayISO() && !Number.isNaN(Date.parse(f.date)) && new Date(f.date).toISOString().slice(0,10)===f.date;
  const kmVal = toNum(f.km);
  const nextKm = item?.everyKm != null && f.km.trim() ? kmVal+item.everyKm : null;
  const nextDate = item?.everyMonths && validDate ? (()=>{const d=new Date(f.date+"T12:00:00Z");const day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+item.everyMonths!);const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return d.toISOString().slice(0,10);})() : null;
  const partCost=toDec(f.cost), laborCost=toDec(f.labor), total=partCost+laborCost;
  const submit = async () => {
    if (!f.vehicle_id || !vehicles.some(v=>v.id===f.vehicle_id)) { toast.error("Escolha o veículo correspondente."); return; }
    if (!validDate) { toast.error("Informe uma data válida, até hoje."); return; }
    if (!f.title.trim()) { toast.error("Informe a peça ou o serviço."); return; }
    if (!f.km.trim() || !Number.isSafeInteger(kmVal) || kmVal<0) { toast.error("Informe a quilometragem na data da manutenção."); return; }
    if (!Number.isFinite(total)||partCost<0||laborCost<0) {toast.error("Confira os valores.");return;}
    setSaving(true);
    const row = {
      vehicle_id:f.vehicle_id,date:f.date,km:kmVal,category:f.category,
      item_key:item?.key || (f.item_key.startsWith("rev-")?f.item_key:null),
      title:f.title.trim(),
      description:[f.description.trim(), "[Garagem Pro: peça R$ "+partCost.toFixed(2)+"; serviço R$ "+laborCost.toFixed(2)+"]"].filter(Boolean).join("\n"),
      cost:Number(total.toFixed(2)),shop:f.shop.trim()||null,
      next_km:nextKm ?? (f.next_km?toNum(f.next_km):null),
      next_date:nextDate ?? (f.next_date||null),
    };
    try {
      const {error}=maintenance?await supabase.from("maintenances").update(row).eq("id",maintenance.id):await supabase.from("maintenances").insert(row);
      if(error){toast.error(errMsg(error));return;}
      if(vehicle && kmVal>vehicle.current_km) await supabase.from("vehicles").update({current_km:kmVal}).eq("id",vehicle.id).lt("current_km",kmVal);
      toast.success(maintenance?"Manutenção corrigida":"Manutenção registrada");onOpenChange(false);
    } catch(error){toast.error(errMsg(error));} finally{setSaving(false);}
  };
  return <Shell open={open} onOpenChange={onOpenChange} title={maintenance?"Editar manutenção":"Nova manutenção"} description="Registre a peça, a data e os custos. O sistema calcula o próximo acompanhamento." onSubmit={()=>void submit()} saving={saving} submitLabel={maintenance?"Salvar correção":"Registrar manutenção"} steps={false} fuelLayout>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      <Field label="Veículo"><NativeSelect value={f.vehicle_id} onChange={v=>setF(p=>({...p,vehicle_id:v,item_key:"",km:kmMask(String(defaultKm(v)))}))} options={vehicles.map(v=>({value:v.id,label:vehicleName(v)}))}/></Field>
      <Field label="Data da troca"><Input aria-label="Data da troca" className={inputCls} type="date" max={todayISO()} value={f.date} onChange={e=>set("date")(e.target.value)}/></Field>
      <Field label="Km na data da troca"><Input aria-label="Quilometragem na troca" className={inputCls} inputMode="numeric" value={f.km} onChange={e=>set("km")(kmMask(e.target.value))}/></Field>
      <Field label="Peça ou serviço" className="col-span-2"><Input aria-label="Peça ou serviço" className={inputCls} value={f.title} onChange={e=>set("title")(e.target.value)} placeholder="Ex.: Bateria ERBS ETX 8,6 Ah"/></Field>
      <Field label="Categoria"><NativeSelect value={f.category} onChange={v=>setF(p=>({...p,category:v as MaintenanceCategory,item_key:""}))} options={Object.keys(MAINTENANCE_CATEGORIES).map(k=>({value:k,label:MAINTENANCE_CATEGORIES[k as MaintenanceCategory].label}))}/></Field>
      <Field label="Valor da peça (R$)"><Input aria-label="Valor da peça" className={inputCls} inputMode="decimal" value={f.cost} onChange={e=>set("cost")(moneyMask(e.target.value))} placeholder="0,00"/></Field>
      <Field label="Mão de obra (opcional)"><Input aria-label="Valor da mão de obra" className={inputCls} inputMode="decimal" value={f.labor} onChange={e=>set("labor")(moneyMask(e.target.value))} placeholder="0,00"/></Field>
      <div className="rounded-lg border border-amber-400/20 bg-amber-400/10 p-2"><span className="text-xs text-amber-200">Total da manutenção</span><strong className="block font-display text-xl text-white">{money(total)}</strong></div>
    </div>
    <div className="space-y-2 rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-2">
      <Field label="Acompanhamento automático"><NativeSelect value={f.item_key||""} onChange={set("item_key")} options={[{value:"",label:"Identificar automaticamente"},{value:"manual",label:"Sem previsão automática"},...plan.map(x=>({value:x.key,label:x.title})),...(f.item_key.startsWith("rev-")?[{value:f.item_key,label:"Revisão programada"}]:[])]}/></Field>
      <p className="text-xs text-zinc-300">{item ? item.title+" · "+[nextKm!==null?num(nextKm)+" km":null,nextDate?nextDate.split("-").reverse().join("/"):null].filter(Boolean).join(" ou ") : "Sem intervalo identificado. Selecione um item do plano, se aplicável."}</p>
      <p className="text-xs text-zinc-400">Prazo de inspeção ou manutenção estimado pelo plano do veículo, não garantia de vida útil.</p>
    </div>
    <div className="space-y-2"><Field label="Oficina / loja (opcional)"><Input aria-label="Oficina ou loja" className={inputCls} value={f.shop} onChange={e=>set("shop")(e.target.value)}/></Field><Field label="Observações (opcional)"><Input aria-label="Observações" className={inputCls} value={f.description} onChange={e=>set("description")(e.target.value)}/></Field></div>
  </Shell>;
}

// ---------------------------------------------------------------------------
// Outros gastos
// ---------------------------------------------------------------------------
export function ExpenseDialog({
  open,
  onOpenChange,
  vehicles,
  vehicleId,
  expense,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  vehicles: Vehicle[];
  vehicleId: string | null;
  expense: Expense | null;
}) {
  const [f, setF] = useState({ vehicle_id: "", date: todayISO(), category: "ipva" as ExpenseCategory, description: "", amount: "" });
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!open) return;
    setF({
      vehicle_id: expense ? expense.vehicle_id ?? "" : vehicleId ?? vehicles[0]?.id ?? "",
      date: expense?.date ?? todayISO(),
      category: expense?.category ?? "ipva",
      description: expense?.description ?? "",
      amount: expense ? formatMoneyInput(expense.amount) : "",
    });
  }, [open, expense, vehicleId, vehicles]);

  const submit = async () => {
    if (!f.vehicle_id && !expense) { toast.error("Selecione um veículo."); return; }
    if(f.vehicle_id && !vehicles.some(v=>v.id===f.vehicle_id)){toast.error("Veículo incompatível com este lançamento.");return;}
    if (!toDec(f.amount)) { toast.error("Informe o valor."); return; }
    setSaving(true);
    const row = {
      vehicle_id: f.vehicle_id || null,
      date: f.date,
      category: f.category,
      description: f.description.trim() || null,
      amount: toDec(f.amount),
    };
    const { error } = expense
      ? await supabase.from("expenses").update(row).eq("id", expense.id)
      : await supabase.from("expenses").insert(row);
    setSaving(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Gasto registrado");
    onOpenChange(false);
  };

  return (
    <Shell
      open={open}
      onOpenChange={onOpenChange}
      title={expense ? "Editar gasto" : "Novo gasto"}
      description="IPVA, seguro, licenciamento, lavagem, pedágio, multas e outros."
      onSubmit={() => void submit()}
      saving={saving}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Veículo" className="col-span-2">
          <NativeSelect
            value={f.vehicle_id}
            onChange={(v) => setF((p) => ({ ...p, vehicle_id: v }))}
            options={expense && !expense.vehicle_id ? [{value:"",label:"Registro geral antigo"}] : vehicles.map(v=>({value:v.id,label:vehicleName(v)}))}
          />
        </Field>
        <Field label="Categoria">
          <NativeSelect
            value={f.category}
            onChange={(v) => setF((p) => ({ ...p, category: v as ExpenseCategory }))}
            options={(Object.keys(EXPENSE_CATEGORIES) as ExpenseCategory[]).map((k) => ({ value: k, label: EXPENSE_CATEGORIES[k].label }))}
          />
        </Field>
        <Field label="Data">
          <Input className={inputCls} type="date" value={f.date} onChange={(e) => setF((p) => ({ ...p, date: e.target.value }))} />
        </Field>
        <Field label="Valor (R$)">
          <Input className={inputCls} inputMode="decimal" value={f.amount} onChange={(e) => setF((p) => ({ ...p, amount: moneyMask(e.target.value) }))} />
        </Field>
        <Field label="Descrição">
          <Input className={inputCls} value={f.description} onChange={(e) => setF((p) => ({ ...p, description: e.target.value }))} />
        </Field>
      </div>
    </Shell>
  );
}

// ---------------------------------------------------------------------------
// Ações globais (abrir formulários de qualquer tela)
// ---------------------------------------------------------------------------
export interface GarageActions {
  newVehicle: () => void;
  editVehicle: (v: Vehicle) => void;
  newFueling: (vehicleId?: string | null) => void;
  editFueling: (f: Fueling) => void;
  newMaintenance: (vehicleId?: string | null, preset?: MaintenancePreset | null) => void;
  editMaintenance: (m: Maintenance) => void;
  newExpense: (vehicleId?: string | null) => void;
  editExpense: (e: Expense) => void;
  remove: (table: "vehicles" | "fuelings" | "maintenances" | "expenses", id: string, label: string) => void;
  openVehicle: (id: string) => void;
}
export const ActionsContext = createContext<GarageActions | null>(null);
export function useActions() {
  const c = useContext(ActionsContext);
  if (!c) throw new Error("ActionsContext ausente");
  return c;
}
