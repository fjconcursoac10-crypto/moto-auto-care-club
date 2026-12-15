import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { PublicAuthForm } from "./PublicAuthForm";
import type { Session } from "@supabase/supabase-js";
import { toast } from "sonner";
import { CheckCircle2, Sun, Moon, Bike, Car, Download, LayoutDashboard, Loader2, LogOut, Menu, Plus, Shield, Wallet, Warehouse, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Toaster } from "@/components/ui/sonner";
import { supabase } from "@/integrations/supabase/client";
import { GarageContext, currentKm, errMsg, useGarageData, type Expense, type Fueling, type Maintenance, type Profile, type Vehicle } from "./lib";
import { ActionsContext, ExpenseDialog, FuelDialog, MaintenanceDialog, VehicleDialog, type GarageActions, type MaintenancePreset } from "./Forms";
import { CarCluster, MotoCluster } from "./Visuals";
import { BRAND_CSS, DevCredit, HeroBackdrop, Logo, useInstallApp } from "./Brand";
import { Dashboard, Ledger, VehiclesPage } from "./Dashboard";
import { VehicleView } from "./VehicleView";
import { AdminPanel } from "./Admin";

const FONT_CSS = `
.font-display{font-family:'Rajdhani',ui-sans-serif,system-ui,sans-serif}
.garage-root{font-family:'Inter',ui-sans-serif,system-ui,sans-serif}
.garage-root ::-webkit-scrollbar{width:10px;height:10px}
.garage-root ::-webkit-scrollbar-thumb{background:#27272a;border-radius:8px}
@keyframes garage-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.garage-in{animation:garage-in .45s ease both}
`;

export function GarageApp() {
  const [mounted, setMounted] = useState(false);
  const [theme,setTheme]=useState<"light"|"dark">("dark");
  useEffect(()=>{try{const saved=localStorage.getItem("garage-theme");setTheme(saved==="light"||saved==="dark"?saved:window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");}catch{}},[]);
  useEffect(()=>{if(!mounted)return;document.documentElement.dataset.garageTheme=theme;document.documentElement.classList.toggle("dark",theme==="dark");return ()=>{delete document.documentElement.dataset.garageTheme;document.documentElement.classList.remove("dark");};},[theme,mounted]);
  const toggleTheme=()=>{const next=theme==="dark"?"light":"dark";setTheme(next);try{localStorage.setItem("garage-theme",next);}catch{}};
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [recovering,setRecovering]=useState(false);

  useEffect(() => {
    setMounted(true);
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((event, s) => { if(event==="PASSWORD_RECOVERY")setRecovering(true); setSession(s); });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!mounted) return <div className="min-h-screen bg-[#07080a]" />;
  return (
    <div className="garage-root min-h-screen bg-[#07080a] text-zinc-100 antialiased">
      <button type="button" onClick={toggleTheme} aria-label={theme==="dark"?"Ativar modo claro":"Ativar modo escuro"} title={theme==="dark"?"Modo claro":"Modo escuro"} className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-sm font-medium text-card-foreground shadow-lg focus-visible:outline-2 focus-visible:outline-amber-500">{theme==="dark"?<Sun className="size-4"/>:<Moon className="size-4"/>}<span className="hidden sm:inline">{theme==="dark"?"Claro":"Escuro"}</span></button>
      <style>{FONT_CSS + BRAND_CSS}</style>
      <Toaster theme={theme} position="top-right" richColors />
      {!ready ? <Splash /> : recovering && session ? <Login recovery onRecovered={()=>setRecovering(false)}/> : session ? <AuthedApp session={session} /> : <Login />}
    </div>
  );
}

function Splash() {
  return (
    <div className="garage-launch relative isolate flex min-h-[100dvh] items-center overflow-hidden bg-[#111212] text-white" role="status" aria-live="polite">
      <div className="garage-launch-art absolute inset-0 -z-10" aria-hidden="true"/>
      <div className="garage-launch-content w-full max-w-lg space-y-5 px-6 py-10 sm:px-12">
        <img src="/favicon.svg" width={64} height={64} className="rounded-2xl shadow-lg" alt=""/>
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">GARAGEM <span className="text-[#f0b83f]">PRO</span></h1>
          <p className="mt-2 text-sm text-zinc-300">Seu veículo. Seu controle.</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-zinc-300">
          <Loader2 className="size-4 animate-spin text-[#f0b83f] motion-reduce:animate-none"/> Carregando sua garagem…
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------
function Login({recovery=false,onRecovered}:{recovery?:boolean;onRecovered?:()=>void}={}) {
  return (
    <div className="relative grid min-h-[100dvh] lg:h-[100dvh] lg:grid-cols-[1.35fr_1fr]">
      <div className="relative hidden overflow-hidden lg:block">
        <HeroBackdrop />
        <div className="relative flex h-full flex-col justify-between gap-6 p-10 xl:p-12">
          <Logo />
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5">
            <MotoCluster odometer={0} className="garage-in h-[30vh] w-auto max-w-full drop-shadow-[0_30px_60px_rgba(0,0,0,0.75)]" />
            <CarCluster odometer={0} className="garage-in h-[25vh] w-auto max-w-full drop-shadow-[0_30px_60px_rgba(0,0,0,0.75)]" />
          </div>
          <div>
            <h2 className="font-display text-4xl font-bold leading-[0.95] text-white xl:text-5xl">
              Manutenção, gastos e revisões
              <br />
              <span className="bg-gradient-to-r from-amber-400 to-red-500 bg-clip-text text-transparent">no ritmo do seu motor.</span>
            </h2>
            <p className="mt-3 max-w-lg text-sm text-zinc-400">Controle profissional para moto e carro, com gráficos em tempo real e planos de revisão baseados nos manuais.</p>
          </div>
        </div>
      </div>
      <div className="relative flex h-full flex-col overflow-y-auto border-white/[0.06] bg-[#07080a]/95 lg:border-l">
        <div className="absolute inset-0 lg:hidden">
          <HeroBackdrop className="opacity-70" />
        </div>
        <div className="relative flex flex-1 items-center justify-center p-6">
          <PublicAuthForm recovery={recovery} onRecovered={onRecovered}/>

        </div>
        <DevCredit className="relative pb-5 text-center" />
      </div>
    </div>
  );
}

function Brand() {
  return <Logo compact />;
}

// ---------------------------------------------------------------------------
// Área logada
// ---------------------------------------------------------------------------
function AuthedApp({ session }: { session: Session }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("id", session.user.id).maybeSingle();
      if (!alive) return;
      if (error) setProfileErr(errMsg(error));
      else if (!data) setProfileErr("Perfil não encontrado. Peça ao administrador para verificar sua conta.");
      else setProfile(data as Profile);
    };
    void load();
    const ch = supabase
      .channel(`me-${session.user.id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${session.user.id}` }, (p) => setProfile(p.new as Profile))
      .subscribe();
    return () => {
      alive = false;
      void supabase.removeChannel(ch);
    };
  }, [session.user.id]);

  if (profileErr) return <Blocked title="Não foi possível carregar sua conta" text={profileErr} />;
  if (!profile) return <Splash />;
  if (!profile.active) return <Blocked title="Acesso bloqueado" text="Sua conta foi bloqueada pelo administrador. Entre em contato para liberar o acesso." />;
  if (profile.expires_at && new Date(profile.expires_at) < new Date())
    return <Blocked title="Seu acesso expirou" text={`O período de acesso terminou em ${new Date(profile.expires_at).toLocaleString("pt-BR")}. Fale com o administrador para renovar.`} />;
  return <Shell profile={profile} />;
}

function Blocked({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="max-w-md space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-8 text-center">
        <Shield className="mx-auto h-10 w-10 text-amber-400" />
        <h1 className="font-display text-3xl font-bold">{title}</h1>
        <p className="text-sm text-zinc-400">{text}</p>
        <Button onClick={() => void supabase.auth.signOut()} variant="secondary" className="bg-zinc-800 text-zinc-100 hover:bg-zinc-700">
          <LogOut className="mr-1.5 h-4 w-4" /> Sair
        </Button>
      </div>
    </div>
  );
}

type Page = "painel" | "veiculos" | "financeiro" | "admin" | `v:${string}`;
const readHash = (): Page => {
  const h = typeof window !== "undefined" ? window.location.hash.replace("#", "") : "";
  return (h || "painel") as Page;
};

function Shell({ profile }: { profile: Profile }) {
  const data = useGarageData(profile.id);
  const [page, setPageState] = useState<Page>(readHash);
  const [menu, setMenu] = useState(false);
  const { canInstall, install } = useInstallApp();
  const setPage = useCallback((p: Page) => {
    setPageState(p);
    setMenu(false);
    window.location.hash = p;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);
  useEffect(() => {
    const on = () => setPageState(readHash());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  // Diálogos
  const [vehicleDlg, setVehicleDlg] = useState<{ open: boolean; v: Vehicle | null }>({ open: false, v: null });
  const [fuelDlg, setFuelDlg] = useState<{ open: boolean; vid: string | null; f: Fueling | null }>({ open: false, vid: null, f: null });
  const [maintDlg, setMaintDlg] = useState<{ open: boolean; vid: string | null; m: Maintenance | null; preset: MaintenancePreset | null }>({ open: false, vid: null, m: null, preset: null });
  const [expDlg, setExpDlg] = useState<{ open: boolean; vid: string | null; e: Expense | null }>({ open: false, vid: null, e: null });
  const [unlock, setUnlock] = useState<{label:string; run:()=>void} | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirm, setConfirm] = useState<{ table: "vehicles" | "fuelings" | "maintenances" | "expenses"; id: string; label: string } | null>(null);

  const kmOf = useCallback(
    (vid: string) => {
      const v = data.vehicles.find((x) => x.id === vid);
      return v ? currentKm(v, data.fuelings, data.maintenances) : 0;
    },
    [data.vehicles, data.fuelings, data.maintenances],
  );

  const actions: GarageActions = useMemo(
    () => ({
      newVehicle: () => setVehicleDlg({ open: true, v: null }),
      editVehicle: (v) => setUnlock({label:"dados do veículo",run:()=>setVehicleDlg({open:true,v})}),
      newFueling: (vid) => {if(!vid){toast.error("Selecione um veículo antes de abastecer.");return;}setFuelDlg({open:true,vid,f:null});},
      editFueling: (f) => setUnlock({label:"abastecimento de "+f.date,run:()=>setFuelDlg({open:true,vid:f.vehicle_id,f})}),
      newMaintenance: (vid,preset) => {if(!vid){toast.error("Selecione um veículo antes de registrar manutenção.");return;}setMaintDlg({open:true,vid,m:null,preset:preset??null});},
      editMaintenance: (m) => setUnlock({label:"manutenção: "+m.title,run:()=>setMaintDlg({open:true,vid:m.vehicle_id,m,preset:null})}),
      newExpense: (vid) => {if(!vid){toast.error("Selecione um veículo antes de registrar um gasto.");return;}setExpDlg({open:true,vid,e:null});},
      editExpense: (e) => setUnlock({label:"gasto de "+e.date,run:()=>setExpDlg({open:true,vid:e.vehicle_id,e})}),
      remove: (table, id, label) => setConfirm({ table, id, label }),
      openVehicle: (id) => setPage(`v:${id}`),
    }),
    [setPage],
  );

  const doDelete = async () => {
    if (!confirm || deleting) return;
    setDeleting(true);
    try {
      const { data: removed, error } = await supabase.from(confirm.table).delete().eq("id", confirm.id).select("id");
      if (error) { toast.error(errMsg(error)); return; }
      if (!removed?.length) { toast.error("Registro não encontrado ou sem permissão de exclusão."); return; }
      toast.success("Registro excluído");
      if (confirm.table === "vehicles") setPage("painel");
      setConfirm(null);
    } catch (error) { toast.error(errMsg(error)); }
    finally { setDeleting(false); }
  };

  const isAdmin = profile.role === "admin";
  const currentVehicle = page.startsWith("v:") ? data.vehicles.find((v) => v.id === page.slice(2)) : undefined;
  const name = profile.full_name || profile.email || "Piloto";

  const nav = (
    <nav className="space-y-4">
      <div className="space-y-1">
        <NavItem active={page === "painel"} onClick={() => setPage("painel")} icon={<LayoutDashboard className="h-4 w-4" />} label="Painel geral" />
        <NavItem active={page === "financeiro"} onClick={() => setPage("financeiro")} icon={<Wallet className="h-4 w-4" />} label="Controle financeiro" />
        <NavItem active={page === "veiculos"} onClick={() => setPage("veiculos")} icon={<Warehouse className="h-4 w-4" />} label="Veículos" />
      </div>
      <div>
        <div className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.25em] text-zinc-600">Minha garagem</div>
        <div className="space-y-1">
          {data.vehicles.map((v) => (
            <NavItem
              key={v.id}
              active={page === `v:${v.id}`}
              onClick={() => setPage(`v:${v.id}`)}
              icon={v.type === "moto" ? <Bike className="h-4 w-4" /> : <Car className="h-4 w-4" />}
              label={`${v.brand} ${v.model}`}
              dot={v.color_hex ?? undefined}
            />
          ))}
          <button onClick={actions.newVehicle} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-zinc-500 hover:bg-white/5 hover:text-zinc-200">
            <Plus className="h-4 w-4" /> Adicionar veículo
          </button>
        </div>
      </div>
      {isAdmin ? (
        <div>
          <div className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.25em] text-zinc-600">Administração</div>
          <NavItem active={page === "admin"} onClick={() => setPage("admin")} icon={<Shield className="h-4 w-4" />} label="Usuários e acessos" />
        </div>
      ) : null}
    </nav>
  );

  const userBox = (
    <div className="rounded-xl border border-white/[0.06] bg-black/30 p-3">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-amber-500 to-red-600 font-display font-bold text-black">{name.slice(0, 1).toUpperCase()}</div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{name}</div>
          <div className="truncate text-[11px] text-zinc-500">
            {isAdmin ? "Administrador" : "Usuário"}
            {profile.expires_at ? ` · até ${new Date(profile.expires_at).toLocaleDateString("pt-BR")}` : ""}
          </div>
        </div>
        <button onClick={() => void supabase.auth.signOut()} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-100" title="Sair">
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </div>
  );

  const extras = (
    <div className="space-y-3">
      {canInstall ? (
        <button onClick={() => void install()} className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm font-medium text-amber-200 hover:bg-amber-500/20">
          <Download className="h-4 w-4" /> Instalar aplicativo
        </button>
      ) : null}
      {userBox}
      <DevCredit className="px-1 text-center" />
    </div>
  );

  const [onboardShown,setOnboardShown]=useState(false);
  const [welcomeOpen,setWelcomeOpen]=useState(false);
  useEffect(()=>{
    if(data.loading||data.vehicles.length||onboardShown)return;
    setOnboardShown(true);
    setWelcomeOpen(true);
  },[data.loading,data.vehicles.length,onboardShown]);
  let content: ReactNode;
  if (data.loading) content = <Splash />;
  else if (page === "admin" && isAdmin) content = <AdminPanel selfId={profile.id} />;
  else if (page === "financeiro") content = <Ledger />;
  else if (page === "veiculos") content = <VehiclesPage />;
  else if (currentVehicle) content = <VehicleView key={currentVehicle.id} vehicle={currentVehicle} />;
  else content = <Dashboard userName={name} />;

  return (
    <GarageContext.Provider value={data}>
      <ActionsContext.Provider value={actions}>
        <div className="flex min-h-screen">
          <aside className="sticky top-0 hidden h-screen w-56 xl:w-60 shrink-0 flex-col justify-between border-r border-white/[0.06] bg-[#0a0b0e] p-4 lg:flex">
            <div className="min-h-0 space-y-5 overflow-y-auto">
              <Brand />
              {nav}
            </div>
            {extras}
          </aside>
          <div className="min-w-0 flex-1">
            <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/[0.06] bg-[#07080a]/90 px-4 py-3 backdrop-blur lg:hidden">
              <Brand />
              <button onClick={() => setMenu(true)} className="rounded-lg p-2 text-zinc-300 hover:bg-zinc-800" aria-label="Menu">
                <Menu className="h-5 w-5" />
              </button>
            </header>
            {menu ? (
              <div className="fixed inset-0 z-50 lg:hidden">
                <div className="absolute inset-0 bg-black/70" onClick={() => setMenu(false)} />
                <div className="absolute inset-y-0 left-0 flex w-72 flex-col justify-between overflow-y-auto bg-[#0a0b0e] p-4">
                  <div className="space-y-8">
                    <div className="flex items-center justify-between">
                      <Brand />
                      <button onClick={() => setMenu(false)} className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800" aria-label="Fechar">
                        <X className="h-5 w-5" />
                      </button>
                    </div>
                    {nav}
                  </div>
                  {extras}
                </div>
              </div>
            ) : null}
            <main key={page} className={`garage-in mx-auto max-w-[1600px] ${currentVehicle ? "p-3 sm:p-4" : "p-3 sm:p-4 lg:p-5"}`}>
              {content}
              <DevCredit className="mt-10 border-t border-white/[0.06] pt-4 text-center lg:hidden" />
            </main>
          </div>
        </div>

        <Dialog open={welcomeOpen} onOpenChange={setWelcomeOpen}>
          <DialogContent className="garage-welcome max-w-[460px] sm:max-w-[460px] gap-0 overflow-hidden rounded-xl border-border bg-card p-0 text-card-foreground">
            <div className="garage-welcome-art relative isolate flex min-h-32 items-end overflow-hidden bg-[#111212] px-5 py-4 sm:min-h-40" aria-hidden="true">
              <div className="relative text-white"><span className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#f0b83f]">Garagem Pro</span><p className="mt-1 max-w-[13rem] text-xl font-semibold leading-tight">Tudo sobre seus veículos, em um só lugar.</p></div>
            </div>
            <div className="space-y-3 p-4 sm:p-5">
              <DialogHeader className="space-y-1 text-left">
                <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="size-4"/> Acesso liberado</div>
                <DialogTitle className="text-xl font-semibold tracking-tight">Bem-vindo, {name.split(" ")[0]}!</DialogTitle>
                <DialogDescription className="text-xs leading-relaxed">Adicione seu primeiro veículo para acompanhar abastecimentos, manutenções, despesas e valor de mercado.</DialogDescription>
              </DialogHeader>
              <Button className="h-10 w-full bg-amber-400 font-semibold text-black hover:bg-amber-300" onClick={()=>{setWelcomeOpen(false);setVehicleDlg({open:true,v:null});}}><Plus className="size-4"/>Cadastrar meu veículo</Button>
              <Button variant="ghost" size="sm" className="w-full text-muted-foreground" onClick={()=>{setWelcomeOpen(false);setPage("painel");}}>Explorar o painel primeiro</Button>
            </div>
          </DialogContent>
        </Dialog>
        <VehicleDialog open={vehicleDlg.open} onOpenChange={(o) => setVehicleDlg((s) => ({ ...s, open: o }))} vehicle={vehicleDlg.v} firstAccess={!data.loading&&data.vehicles.length===0&&!vehicleDlg.v} onCreated={id=>setPage(`v:${id}`)} />
        <FuelDialog open={fuelDlg.open} onOpenChange={(o) => setFuelDlg((s) => ({ ...s, open: o }))} vehicles={data.vehicles.filter(v=>v.id===(fuelDlg.f?.vehicle_id??fuelDlg.vid))} vehicleId={fuelDlg.vid} fueling={fuelDlg.f} fuelings={data.fuelings.filter(f=>f.vehicle_id===(fuelDlg.f?.vehicle_id??fuelDlg.vid))} />
        <MaintenanceDialog
          open={maintDlg.open}
          onOpenChange={(o) => setMaintDlg((s) => ({ ...s, open: o }))}
          vehicles={data.vehicles.filter(v=>v.id===(maintDlg.m?.vehicle_id??maintDlg.vid))}
          vehicleId={maintDlg.vid}
          maintenance={maintDlg.m}
          preset={maintDlg.preset}
          defaultKm={kmOf}
        />
        <ExpenseDialog open={expDlg.open} onOpenChange={(o) => setExpDlg((s) => ({ ...s, open: o }))} vehicles={data.vehicles.filter(v=>v.id===(expDlg.e?.vehicle_id??expDlg.vid))} vehicleId={expDlg.vid} expense={expDlg.e} />
        <Dialog open={!!unlock} onOpenChange={o=>{if(!o)setUnlock(null);}}>
          <DialogContent className="border-zinc-700 bg-zinc-950 text-white sm:max-w-md">
            <DialogHeader><DialogTitle>Desbloquear edição?</DialogTitle><DialogDescription className="text-zinc-300">O registro salvo está protegido contra alterações acidentais. Deseja corrigir {unlock?.label}? Depois de salvar, será necessário confirmar novamente para editar.</DialogDescription></DialogHeader>
            <DialogFooter><Button variant="ghost" onClick={()=>setUnlock(null)}>Cancelar</Button><Button className="bg-amber-400 font-bold text-black hover:bg-amber-300" onClick={()=>{const run=unlock?.run;setUnlock(null);run?.();}}>Confirmar e editar</Button></DialogFooter>
          </DialogContent>
        </Dialog>
        <Dialog open={!!confirm} onOpenChange={(o) => !o && !deleting && setConfirm(null)}>
          <DialogContent className="border-zinc-700 bg-zinc-950 text-zinc-100 sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="font-display text-2xl">Confirmar exclusão</DialogTitle>
              <DialogDescription className="text-zinc-300">Excluir {confirm?.label}? Essa ação não pode ser desfeita. Os indicadores serão recalculados após a atualização dos registros.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" disabled={deleting} onClick={() => setConfirm(null)} className="text-zinc-300 hover:bg-zinc-800">
                Cancelar
              </Button>
              <Button disabled={deleting} onClick={() => void doDelete()} className="min-h-11 bg-red-600 font-semibold text-white hover:bg-red-500">
                {deleting ? "Excluindo..." : "Confirmar exclusão"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </ActionsContext.Provider>
    </GarageContext.Provider>
  );
}

function NavItem({ active, onClick, icon, label, dot }: { active: boolean; onClick: () => void; icon: ReactNode; label: string; dot?: string | undefined }) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
        active ? "bg-gradient-to-r from-amber-500/20 to-transparent text-amber-200 shadow-[inset_2px_0_0_#f59e0b]" : "text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
      }`}
    >
      {icon}
      <span className="flex-1 truncate text-left">{label}</span>
      {dot ? <span className="h-2 w-2 rounded-full" style={{ background: dot }} /> : null}
    </button>
  );
}
