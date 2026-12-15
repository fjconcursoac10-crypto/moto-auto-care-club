import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { PublicAuthForm } from "./PublicAuthForm";
import type { Session } from "@supabase/supabase-js";
import { toast } from "sonner";
import { CheckCircle2, Sun, Moon, Maximize, Minimize, ArrowLeft, ArrowRight, LayoutDashboard, Loader2, LogOut, Menu, Plus, Shield, Wallet, Warehouse, X, Bike, Car } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Toaster } from "@/components/ui/sonner";
import { supabase } from "@/integrations/supabase/client";
import { GarageContext, currentKm, errMsg, useGarageData, type Expense, type Fueling, type Maintenance, type Profile, type Vehicle } from "./lib";
import { ActionsContext, ExpenseDialog, FuelDialog, MaintenanceDialog, VehicleDialog, type GarageActions, type MaintenancePreset } from "./Forms";
import { BRAND_CSS, DevCredit, Logo, InstallProvider, InstallAppButton } from "./Brand";
import { Dashboard, Ledger, VehiclesPage } from "./Dashboard";
import { VehicleView } from "./VehicleView";
import { AdminPanel } from "./Admin";

const MOBILE_APP_QUERY="(max-width: 1023px), (pointer: coarse) and (max-width: 1366px)";

const FONT_CSS = `
.font-display{font-family:'Rajdhani',ui-sans-serif,system-ui,sans-serif}
.garage-root{font-family:'Inter',ui-sans-serif,system-ui,sans-serif}
.garage-root ::-webkit-scrollbar{width:10px;height:10px}
.garage-root ::-webkit-scrollbar-thumb{background:#27272a;border-radius:8px}
@keyframes garage-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.garage-in{animation:none}
`;

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void | Promise<void>;
};
type FullscreenRoot = HTMLElement & {
  webkitRequestFullscreen?: () => void | Promise<void>;
};
function FullscreenButton({entry=false,toolbar=false}:{entry?:boolean;toolbar?:boolean}) {
  const [active,setActive]=useState(false);
  useEffect(()=>{
    const doc=document as FullscreenDocument;
    const sync=()=>setActive(Boolean(doc.fullscreenElement||doc.webkitFullscreenElement));
    sync();
    doc.addEventListener("fullscreenchange",sync);
    doc.addEventListener("webkitfullscreenchange",sync);
    return()=>{doc.removeEventListener("fullscreenchange",sync);doc.removeEventListener("webkitfullscreenchange",sync);};
  },[]);
  const toggle=async()=>{
    const doc=document as FullscreenDocument;
    const root=doc.documentElement as FullscreenRoot;
    try{
      if(doc.fullscreenElement||doc.webkitFullscreenElement){
        if(doc.fullscreenElement&&doc.exitFullscreen)await doc.exitFullscreen();
        else if(doc.webkitExitFullscreen)await doc.webkitExitFullscreen();
        else throw new Error("fullscreen exit unavailable");
      }else if(root.requestFullscreen&&doc.fullscreenEnabled!==false){
        await root.requestFullscreen();
      }else if(root.webkitRequestFullscreen){
        await root.webkitRequestFullscreen();
      }else{
        const mobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||navigator.maxTouchPoints>1;
        toast.info(mobile?"Este navegador não permite tela cheia pelo botão. Use Instalar aplicativo para acessar sem a barra do navegador.":"Tela cheia indisponível pelo botão. Tente F11 ou o menu do navegador.");
      }
    }catch{
      toast.info("O navegador não permitiu a mudança. Use o modo de tela cheia do navegador, se disponível.");
    }
  };
  const label=active?"Sair da tela cheia":"Tela cheia";
  return <button type="button" onClick={()=>void toggle()} aria-label={label} aria-pressed={active} title={label}
    className={entry?"garage-entry-theme-button garage-entry-fullscreen":toolbar?"inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-amber-500/60 bg-amber-400/10 px-3 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-400/20 dark:text-amber-300 focus-visible:outline-2 focus-visible:outline-amber-500":"flex min-h-10 items-center justify-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-sm font-medium text-card-foreground shadow-lg focus-visible:outline-2 focus-visible:outline-amber-500"}>
    {active?<Minimize className="size-4 shrink-0" aria-hidden="true"/>:<Maximize className="size-4 shrink-0" aria-hidden="true"/>}
    <span className={toolbar?"hidden min-[380px]:inline":"hidden sm:inline"}>{label}</span>
  </button>;
}

export function GarageApp() {
  const [mounted, setMounted] = useState(false);
  const [theme,setTheme]=useState<"light"|"dark">("dark");
  useEffect(()=>{try{const saved=localStorage.getItem("garage-theme");setTheme(saved==="light"||saved==="dark"?saved:window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");}catch{}},[]);
  useEffect(()=>{
    if(!mounted)return;
    const html=document.documentElement;
    const meta=document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const previous=meta?.content;
    html.dataset["garageTheme"]=theme;
    html.classList.toggle("dark",theme==="dark");
    if(meta)meta.content=theme==="light"?"#e5dfd3":"#121413";
    return ()=>{
      delete html.dataset["garageTheme"];
      html.classList.remove("dark");
      if(meta&&previous!==undefined)meta.content=previous;
    };
  },[theme,mounted]);
  const toggleTheme=()=>{const next=theme==="dark"?"light":"dark";setTheme(next);try{localStorage.setItem("garage-theme",next);}catch{}};
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [recovering,setRecovering]=useState(false);
  const [sessionVerified,setSessionVerified]=useState<string|null>(null);
  const [sessionProblem,setSessionProblem]=useState(false);
  const sessionKey=session?.access_token??null;
  useEffect(()=>{
    if(!sessionKey){setSessionVerified(null);setSessionProblem(false);return;}
    let alive=true;let busy=false;
    const check=async()=>{if(busy||!alive)return;busy=true;try{
      const client=supabase as unknown as {rpc:(name:string)=>PromiseLike<{data:boolean|null;error:unknown}>};
      const {data,error}=await client.rpc("garage_session_current");
      if(!alive)return;
      if(error){setSessionProblem(true);setSessionVerified(null);return;}
      if(data!==true){setSessionVerified(null);setSession(null);setRecovering(false);toast.warning("Sessão encerrada. Sua conta foi acessada em outro dispositivo.");await supabase.auth.signOut({scope:"local"});return;}
      setSessionProblem(false);setSessionVerified(sessionKey);
    }catch{if(alive){setSessionProblem(true);setSessionVerified(null);}}finally{busy=false;}};
    void check();const timer=window.setInterval(check,5000);const resume=()=>{if(document.visibilityState==="visible")void check();};
    document.addEventListener("visibilitychange",resume);window.addEventListener("focus",resume);window.addEventListener("online",resume);
    return()=>{alive=false;clearInterval(timer);document.removeEventListener("visibilitychange",resume);window.removeEventListener("focus",resume);window.removeEventListener("online",resume);};
  },[sessionKey]);

  useEffect(() => {
    setMounted(true);
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    }).catch(()=>{toast.error("Não foi possível recuperar sua sessão.");}).finally(()=>setReady(true));
    const { data } = supabase.auth.onAuthStateChange((event, s) => { if(event==="PASSWORD_RECOVERY")setRecovering(true); setSession(s); });
    return () => data.subscription.unsubscribe();
  }, []);

  // Keep viewport height stable during toolbar changes. Only adapt to an actual
  // on-screen keyboard while an editable control is focused.
  useEffect(()=>{
    if(!mounted)return;
    const media=window.matchMedia(MOBILE_APP_QUERY);
    const viewport=window.visualViewport;
    const html=document.documentElement;
    let frame=0;
    const update=()=>{
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>{
        const root=document.querySelector<HTMLElement>(".garage-root");
        const active=document.activeElement;
        const editing=active instanceof HTMLElement&&active.matches("textarea, input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=file]):not([type=range]):not([type=color]), [contenteditable=true]");
        const base=root?.getBoundingClientRect().height||window.innerHeight;
        const previous=html.style.getPropertyValue("--garage-keyboard-height");
        if(media.matches&&viewport&&Math.abs(viewport.scale-1)<0.01&&editing&&(base-viewport.height>110||Boolean(previous))){
          // Compare with the stable small viewport, not the already resized app.
          const probe=document.querySelector<HTMLElement>(".garage-height-probe");
          const stable=probe?.getBoundingClientRect().height||window.innerHeight;
          if(stable-viewport.height>110){
            html.style.setProperty("--garage-keyboard-height",Math.floor(viewport.height)+"px");
            return;
          }
        }
        html.style.removeProperty("--garage-keyboard-height");
      });
    };
    viewport?.addEventListener("resize",update);
    document.addEventListener("focusin",update);
    document.addEventListener("focusout",update);
    media.addEventListener("change",update);
    return()=>{cancelAnimationFrame(frame);viewport?.removeEventListener("resize",update);document.removeEventListener("focusin",update);document.removeEventListener("focusout",update);media.removeEventListener("change",update);html.style.removeProperty("--garage-keyboard-height");};
  },[mounted]);

  if (!mounted) return <div className="min-h-screen bg-[#07080a]" />;
  return (
    <InstallProvider><div className="garage-root min-h-screen bg-background text-foreground antialiased">
      <div className="garage-height-probe" aria-hidden="true"/>
      {session&&!recovering?<div className="garage-desktop-theme fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-40 flex items-center gap-2"><button type="button" onClick={toggleTheme} aria-label={theme==="dark"?"Ativar modo claro":"Ativar modo escuro"} title={theme==="dark"?"Modo claro":"Modo escuro"} className="flex min-h-10 items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-sm font-medium text-card-foreground shadow-lg focus-visible:outline-2 focus-visible:outline-amber-500">{theme==="dark"?<Sun className="size-4"/>:<Moon className="size-4"/>}<span className="hidden sm:inline">{theme==="dark"?"Claro":"Escuro"}</span></button></div>:null}

      <style>{FONT_CSS + BRAND_CSS}</style>
      <Toaster theme={theme} position="top-right" richColors />
      {!ready ? <Splash /> : session && sessionVerified!==sessionKey ? (sessionProblem?<Blocked title="Verificando sua sessão" text="Não foi possível confirmar o acesso. Reconecte-se à internet para continuar."/>:<Splash />) : recovering && session ? <Login recovery onRecovered={()=>setRecovering(false)} theme={theme} onToggleTheme={toggleTheme}/> : session ? <AuthedApp key={session.user.id} session={session} theme={theme} onToggleTheme={toggleTheme}/> : <Login theme={theme} onToggleTheme={toggleTheme}/> }
    </div></InstallProvider>
  );
}

function Splash() {
  return (
    <div className="garage-launch relative isolate flex min-h-[100dvh] items-center overflow-hidden bg-[#111212] text-white" role="status" aria-live="polite">
      <div className="garage-launch-art absolute inset-0 -z-10" aria-hidden="true"/>
      <div className="garage-launch-content w-full max-w-lg space-y-4 px-6 py-10 sm:px-12">
        <img src="/icon-192.png?v=3" width={64} height={64} className="rounded-2xl shadow-lg" alt=""/>
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">GARAGEM <span className="text-[#f0b83f]">PRO</span></h1>
          <p className="mt-2 text-sm text-zinc-300">Seu veículo. Seu controle.</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-zinc-300">
          <Loader2 className="size-4 text-[#f0b83f]"/> Carregando sua garagem…
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------
const TOUCH_ENTRY_QUERY=MOBILE_APP_QUERY;
function Login({recovery=false,onRecovered,theme,onToggleTheme}:{recovery?:boolean;onRecovered?:()=>void;theme:"light"|"dark";onToggleTheme:()=>void}) {
  const [touch,setTouch]=useState(()=>typeof window!=="undefined"&&window.matchMedia(TOUCH_ENTRY_QUERY).matches);
  const [authMode,setAuthMode]=useState<"login"|"signup"|null>(null);
  const [desktopClosed,setDesktopClosed]=useState(false);
  useEffect(()=>{
    const media=window.matchMedia(TOUCH_ENTRY_QUERY);
    const sync=()=>setTouch(media.matches);
    sync();media.addEventListener("change",sync);
    return()=>media.removeEventListener("change",sync);
  },[]);
  const landing=!recovery&&(touch?authMode===null:desktopClosed);
  const openAccess=(mode:"login"|"signup")=>{setAuthMode(mode);setDesktopClosed(false);};
  const closeAccess=()=>{setAuthMode(null);setDesktopClosed(true);};
  useEffect(()=>{
    if(touch)document.querySelector(".garage-entry-new-frame")?.scrollTo({top:0,behavior:"auto"});
  },[touch,landing]);
  return (
    <main className="garage-entry-v5 garage-entry-cinema garage-entry-experience garage-entry-editorial" data-entry-theme={theme} data-layout={touch?"touch":"desktop"} data-screen={landing?"welcome":"auth"}>
      <picture className="garage-entry-full-hero" aria-hidden="true">
        <source media="(orientation: portrait) and (max-width: 1023px), (orientation: portrait) and (pointer: coarse) and (max-width: 1366px)" srcSet="/brand/garagem-mobile.webp?v=3"/>
        <img src="/brand/garagem-wide.webp?v=3" width={1672} height={941} alt="" fetchPriority="high" loading="eager" decoding="async"/>
      </picture>
      <div className="garage-entry-new-shade" aria-hidden="true"/>
      <div className="garage-entry-new-frame">
        <header className="garage-entry-new-header">
          <div className="garage-entry-new-logo">
            <img src="/icon-192.png?v=3" width={52} height={52} alt=""/>
            <div><h2>GARAGEM <span>PRO</span></h2><p>MOTO · AUTO · CARE</p></div>
          </div>
          <div className="garage-entry-new-tools">
            {!touch?<FullscreenButton entry/>:null}
            <button type="button" onClick={onToggleTheme} aria-pressed={theme==="light"} aria-label={theme==="dark"?"Ativar modo claro":"Ativar modo escuro"} title={theme==="dark"?"Modo claro":"Modo escuro"} className="garage-entry-theme-button">{theme==="dark"?<Sun className="size-4"/>:<Moon className="size-4"/>}<span>{theme==="dark"?"Modo claro":"Modo escuro"}</span></button>
          </div>
        </header>
        {(!touch||landing)?<div className="garage-editorial-message">
          <span className="garage-editorial-kicker">GESTÃO AUTOMOTIVA · 100% GRÁTIS</span>
          <h1>Seu veículo.<br/><span>Seu controle.</span></h1>
          <p>Desenvolvido em Feijó, Acre.</p>
        </div>:null}
        {landing?(
          <section className="garage-editorial-actions" aria-label="Comece a usar o Garagem Pro">
            <button type="button" className="garage-editorial-cta" onClick={()=>openAccess("login")}><span>Começar agora</span><ArrowRight className="size-5" aria-hidden="true"/></button>
            <div className="garage-editorial-links"><button type="button" onClick={()=>openAccess("signup")}>Criar conta grátis</button><InstallAppButton className="garage-entry-home-install"/></div>
          </section>
        ):(
          <section className="garage-entry-new-auth" aria-label="Acesso à conta">
            {!recovery?<button type="button" className="garage-entry-return" onClick={closeAccess}>{touch?<ArrowLeft className="size-4" aria-hidden="true"/>:<X className="size-4" aria-hidden="true"/>}{touch?"Voltar à página inicial":"Ocultar painel de acesso"}</button>:null}
            <div className="garage-entry-new-form-slot"><PublicAuthForm key={authMode??"login"} initialMode={authMode??"login"} recovery={recovery} {...(onRecovered?{onRecovered}:{})}/></div>
          </section>
        )}
        <footer className="garage-entry-new-footer">Garagem Pro · © {new Date().getFullYear()} <span>Feijó — Acre · Brasil</span></footer>
      </div>
    </main>
  );
}

function Brand() {
  return <Logo compact />;
}

// ---------------------------------------------------------------------------
// Área logada
// ---------------------------------------------------------------------------
function AuthedApp({session,theme,onToggleTheme}:{session:Session;theme:"light"|"dark";onToggleTheme:()=>void}) {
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
  return <Shell profile={profile} theme={theme} onToggleTheme={onToggleTheme}/>;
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

function Shell({profile,theme,onToggleTheme}:{profile:Profile;theme:"light"|"dark";onToggleTheme:()=>void}) {
  const data = useGarageData(profile.id);
  const [page, setPageState] = useState<Page>(readHash);
  const [menu, setMenu] = useState(false);
  const [mobile,setMobile]=useState(()=>typeof window!=="undefined"&&window.matchMedia(MOBILE_APP_QUERY).matches);
  useEffect(()=>{const m=window.matchMedia(MOBILE_APP_QUERY);const sync=()=>setMobile(m.matches);sync();m.addEventListener("change",sync);return()=>m.removeEventListener("change",sync);},[]);
  const setPage = useCallback((p: Page) => {
    setPageState(p);
    setMenu(false);
    window.location.hash = p;
    if(!window.matchMedia(MOBILE_APP_QUERY).matches)window.scrollTo({ top: 0, behavior: "auto" });
  }, []);
  useEffect(() => {
    const on = () => setPageState(readHash());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  useEffect(()=>{
    if(window.matchMedia(MOBILE_APP_QUERY).matches)document.querySelector(".garage-content-scroll")?.scrollTo({top:0,behavior:"auto"});
  },[page]);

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
    <nav className="garage-nav space-y-4" aria-label="Navegação principal">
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
    <div className="garage-sidebar-user rounded-xl border border-border bg-card p-3">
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
      <InstallAppButton className="w-full"/>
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
  else if (currentVehicle) content = <GarageContext.Provider value={{...data,vehicles:[currentVehicle],fuelings:data.fuelings.filter(x=>x.vehicle_id===currentVehicle.id),maintenances:data.maintenances.filter(x=>x.vehicle_id===currentVehicle.id),expenses:data.expenses.filter(x=>x.vehicle_id===currentVehicle.id)}}><VehicleView key={currentVehicle.id} vehicle={currentVehicle} /></GarageContext.Provider>;
  else if(page.startsWith("v:")) content=<VehiclesPage />;
  else if(mobile) content=<div className="space-y-3"><section className="rounded-xl border border-border bg-card p-4"><p className="text-xs font-semibold text-muted-foreground">MINHA GARAGEM</p><h1 className="mt-1 text-xl font-semibold">Escolha seu veículo</h1><p className="mt-1 text-sm text-muted-foreground">Cada veículo possui seu próprio painel e histórico.</p></section><VehiclesPage /></div>;
  else content = <Dashboard userName={name} />;

  return (
    <GarageContext.Provider value={data}>
      <ActionsContext.Provider value={actions}>
        <div className="garage-app-shell flex min-h-screen">
          <aside className="garage-sidebar sticky top-0 hidden h-dvh w-56 xl:w-60 shrink-0 flex-col justify-between border-r border-border p-3 lg:flex">
            <div className="min-h-0 space-y-5 overflow-y-auto">
              <Brand />
              <SidebarArtwork count={data.vehicles.length}/>
              {nav}
            </div>
            {extras}
          </aside>
          <div className="garage-app-column min-w-0 flex-1">
            <header className="garage-app-header sticky top-0 z-30 flex min-h-14 items-center justify-between gap-2 border-b border-border bg-card px-3 py-2 text-card-foreground sm:px-4 lg:px-5">
              <div className="garage-mobile-wordmark min-w-0 lg:hidden"><img src="/icon-192.png?v=3" width={32} height={32} alt=""/><span>GARAGEM <b>PRO</b></span></div>
              <div className="hidden min-w-0 items-center gap-2 lg:flex">
                <LayoutDashboard className="size-4 shrink-0 text-muted-foreground" aria-hidden="true"/>
                <span className="truncate text-sm font-semibold">{currentVehicle?currentVehicle.brand+" "+currentVehicle.model:page==="financeiro"?"Controle financeiro":page==="veiculos"?"Veículos":page==="admin"&&isAdmin?"Usuários e acessos":"Painel geral"}</span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <div className="garage-shell-fullscreen"><FullscreenButton toolbar/></div>
                <button type="button" className="garage-mobile-theme" onClick={onToggleTheme} aria-label={theme==="dark"?"Ativar modo claro":"Ativar modo escuro"} title={theme==="dark"?"Modo claro":"Modo escuro"}>{theme==="dark"?<Sun className="size-4"/>:<Moon className="size-4"/>}</button>
                <button type="button" onClick={() => setMenu(true)} className="flex size-10 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted lg:hidden" aria-label="Menu">
                  <Menu className="size-5" />
                </button>
              </div>
            </header>
            {menu ? (
              <div className="garage-mobile-menu fixed inset-0 z-50 lg:hidden">
                <div className="absolute inset-0 bg-black/70" onClick={() => setMenu(false)} />
                <div className="garage-sidebar absolute inset-y-0 left-0 flex w-72 max-w-[90vw] flex-col justify-between overflow-y-auto p-4">
                  <div className="space-y-8">
                    <div className="flex items-center justify-between">
                      <Brand />
                      <button onClick={() => setMenu(false)} className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800" aria-label="Fechar">
                        <X className="h-5 w-5" />
                      </button>
                    </div>
                    <SidebarArtwork count={data.vehicles.length}/>
                    {nav}
                  </div>
                  {extras}
                </div>
              </div>
            ) : null}
            <main key={page} className={`garage-content-scroll garage-in mx-auto max-w-[1600px] ${currentVehicle ? "p-3 sm:p-4" : "p-3 sm:p-4 lg:p-5"}`}>
              {mobile&&currentVehicle?<div className="garage-vehicle-switch mb-3 flex items-center gap-2 rounded-xl border border-border bg-card p-2"><button type="button" className="flex min-h-10 shrink-0 items-center gap-1 px-2 text-xs font-semibold" onClick={()=>setPage("veiculos")}><ArrowLeft className="size-4"/>Garagem</button><select aria-label="Trocar veículo" className="min-h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-2 text-sm" value={currentVehicle.id} onChange={e=>setPage(`v:${e.target.value}`)}>{data.vehicles.map(v=><option key={v.id} value={v.id}>{v.brand} {v.model} · {v.year}</option>)}</select></div>:null}
              {content}
              <DevCredit className="mt-10 border-t border-white/[0.06] pt-4 text-center lg:hidden" />
            </main>
          </div>
        </div>

        <Dialog open={welcomeOpen} onOpenChange={setWelcomeOpen}>
          <DialogContent className="garage-welcome w-[calc(100%-24px)] max-w-[420px] sm:max-w-[420px] max-h-[90dvh] overflow-y-auto gap-0 rounded-xl border-border bg-card p-0 text-card-foreground">
            <div className="garage-welcome-art" aria-hidden="true"><span>GARAGEM PRO</span></div>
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

function SidebarArtwork({count}:{count:number}){return <div className="garage-sidebar-art"><img src="/brand/garagem-wide.webp?v=3" width={1672} height={941} alt="" loading="lazy"/><div><span>MINHA GARAGEM</span><strong>{count} {count===1?"veículo":"veículos"}</strong></div></div>;}

function NavItem({ active, onClick, icon, label, dot }: { active: boolean; onClick: () => void; icon: ReactNode; label: string; dot?: string | undefined }) {
  return (
    <button
      onClick={onClick}
      aria-current={active?"page":undefined}
      className={`garage-nav-item flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${active?"is-active":""}`}
    >
      {icon}
      <span className="flex-1 truncate text-left">{label}</span>
      {dot ? <span className="h-2 w-2 rounded-full" style={{ background: dot }} /> : null}
    </button>
  );
}
