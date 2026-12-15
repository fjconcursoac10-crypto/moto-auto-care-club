import { createContext, useContext, useEffect, useId, useState, type ReactNode } from "react";
import { Download, Share, PlusSquare, Copy, Smartphone } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

// ---------------------------------------------------------------------------
// Logo Garagem Pro: emblema de velocímetro com ponteiro e chave
// ---------------------------------------------------------------------------
export function LogoMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  return <img src="/icon-192.png?v=3" width={size} height={size} alt="" className={"rounded-[22%] object-contain "+className}/>;
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <LogoMark size={compact ? 36 : 42} className="shrink-0" />
      <div className="leading-none">
        <div className="text-lg font-bold tracking-[0.08em] text-foreground">
          GARAGEM<span className="ml-1.5 text-amber-700 dark:text-amber-400">PRO</span>
        </div>
        <div className="mt-1 text-[9px] font-medium uppercase tracking-[0.24em] text-muted-foreground">Moto · Auto · Care</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Imagem de fundo (hero): estrada noturna com rastros de luz e painel
// ---------------------------------------------------------------------------
export function HeroBackdrop({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden>
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
        <defs>
          <radialGradient id={`hb-sky${id}`} cx="50%" cy="38%" r="75%">
            <stop offset="0" stopColor="#2a1208" />
            <stop offset="0.45" stopColor="#0d0b0d" />
            <stop offset="1" stopColor="#050608" />
          </radialGradient>
          <linearGradient id={`hb-road${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0b0c10" />
            <stop offset="1" stopColor="#15171d" />
          </linearGradient>
          <linearGradient id={`hb-amber${id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#f59e0b" stopOpacity="0" />
            <stop offset="0.6" stopColor="#fbbf24" stopOpacity="0.9" />
            <stop offset="1" stopColor="#fff7e6" stopOpacity="1" />
          </linearGradient>
          <linearGradient id={`hb-red${id}`} x1="1" y1="0" x2="0" y2="0">
            <stop offset="0" stopColor="#dc2626" stopOpacity="0" />
            <stop offset="0.6" stopColor="#ef4444" stopOpacity="0.85" />
            <stop offset="1" stopColor="#fecaca" stopOpacity="1" />
          </linearGradient>
          <radialGradient id={`hb-sun${id}`}>
            <stop offset="0" stopColor="#f97316" stopOpacity="0.55" />
            <stop offset="1" stopColor="#f97316" stopOpacity="0" />
          </radialGradient>
          <filter id={`hb-blur${id}`}>
            <feGaussianBlur stdDeviation="3" />
          </filter>
        </defs>
        <rect width="1600" height="900" fill={`url(#hb-sky${id})`} />
        <ellipse cx="800" cy="430" rx="620" ry="210" fill={`url(#hb-sun${id})`} />
        {/* skyline */}
        <path
          d="M0 470 L60 470 L60 430 L110 430 L110 455 L170 455 L170 400 L210 400 L210 445 L290 445 L290 420 L340 420 L340 460 L420 460 L420 410 L470 410 L470 450 L560 450 L560 435 L620 435 L620 462 L980 462 L980 430 L1040 430 L1040 455 L1110 455 L1110 405 L1160 405 L1160 448 L1240 448 L1240 418 L1300 418 L1300 452 L1380 452 L1380 425 L1440 425 L1440 458 L1520 458 L1520 438 L1600 438 L1600 480 L0 480 Z"
          fill="#0a0a0d"
          opacity="0.9"
        />
        {/* estrada em perspectiva */}
        <path d="M0 900 L700 470 L900 470 L1600 900 Z" fill={`url(#hb-road${id})`} />
        <path d="M800 470 L800 900" stroke="#f59e0b" strokeOpacity="0.35" strokeWidth="6" strokeDasharray="40 50" />
        <path d="M700 470 L0 900" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="3" />
        <path d="M900 470 L1600 900" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="3" />
        {/* rastros de luz */}
        <g filter={`url(#hb-blur${id})`}>
          <path className="hb-streak" d="M-200 860 C 300 640, 560 520, 780 476" stroke={`url(#hb-amber${id})`} strokeWidth="5" fill="none" />
          <path className="hb-streak hb-d2" d="M-200 820 C 280 620, 540 510, 770 474" stroke={`url(#hb-amber${id})`} strokeWidth="3" fill="none" />
          <path className="hb-streak hb-d3" d="M1800 860 C 1300 640, 1040 520, 820 476" stroke={`url(#hb-red${id})`} strokeWidth="5" fill="none" />
          <path className="hb-streak hb-d4" d="M1800 820 C 1320 620, 1060 510, 830 474" stroke={`url(#hb-red${id})`} strokeWidth="3" fill="none" />
        </g>
        {/* anel de velocímetro gigante */}
        <g opacity="0.16" transform="translate(800 470)">
          <path d="M-520 230 A 570 570 0 1 1 520 230" fill="none" stroke="#f97316" strokeWidth="2" />
          {Array.from({ length: 41 }).map((_, i) => {
            const a = ((-155 + i * 7.75 - 90) * Math.PI) / 180;
            const r1 = i % 5 === 0 ? 520 : 545;
            return <line key={i} x1={Math.cos(a) * r1} y1={Math.sin(a) * r1} x2={Math.cos(a) * 570} y2={Math.sin(a) * 570} stroke="#fbbf24" strokeWidth={i % 5 === 0 ? 3 : 1.5} />;
          })}
        </g>
      </svg>
      <div className="absolute inset-0 bg-[linear-gradient(transparent_96%,rgba(255,255,255,0.03)_96%),linear-gradient(90deg,transparent_96%,rgba(255,255,255,0.03)_96%)] bg-[length:36px_36px]" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#07080a] via-transparent to-[#07080a]/60" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Crédito do desenvolvedor
// ---------------------------------------------------------------------------
export function DevCredit({ className = "" }: { className?: string }) {
  return (
    <div className={`text-[11px] text-zinc-500 ${className}`}>
      Desenvolvido por <span className="font-semibold text-zinc-300">Franc D'nis</span> · Feijó – Acre · © {new Date().getFullYear()}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Instalação como aplicativo (PWA)
// ---------------------------------------------------------------------------
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
const INSTALL_URL="https://acgaragempro.lovable.app/";
const InstallContext = createContext<{installed:boolean;ios:boolean;request:()=>void}>({installed:false,ios:false,request:()=>{}});
export function InstallProvider({children}:{children:ReactNode}){
  const [evt,setEvt]=useState<BeforeInstallPromptEvent|null>(null);
  const [installed,setInstalled]=useState(false);
  const [guide,setGuide]=useState(false);
  const [ios,setIos]=useState(false);
  const [iosBrowser,setIosBrowser]=useState<"chrome"|"safari"|"other">("other");
  const [copied,setCopied]=useState(false);
  const [copyFailed,setCopyFailed]=useState(false);
  useEffect(()=>{
    const media=window.matchMedia("(display-mode: standalone)");
    const nav=navigator as Navigator & {standalone?:boolean};
    const sync=()=>setInstalled(media.matches||nav.standalone===true);
    sync();const ua=navigator.userAgent;setIos(/iPhone|iPad|iPod/i.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1));
    setIosBrowser(/CriOS/i.test(ua)?"chrome":/Safari/i.test(ua)&&!/FxiOS|EdgiOS|OPiOS|GSA/i.test(ua)?"safari":"other");
    const onPrompt=(e:Event)=>{e.preventDefault();setEvt(e as BeforeInstallPromptEvent);};
    const onInstalled=()=>{setInstalled(true);setEvt(null);setGuide(false);};
    window.addEventListener("beforeinstallprompt",onPrompt);
    window.addEventListener("appinstalled",onInstalled);
    media.addEventListener?.("change",sync);
    if("serviceWorker" in navigator&&window.self===window.top&&window.isSecureContext)navigator.serviceWorker.register("/sw.js",{scope:"/",updateViaCache:"none"}).then(registration=>registration.update()).catch(()=>{});
    return()=>{window.removeEventListener("beforeinstallprompt",onPrompt);window.removeEventListener("appinstalled",onInstalled);media.removeEventListener?.("change",sync);};
  },[]);
  const request=()=>{
    if(installed)return;
    setCopied(false);setCopyFailed(false);
    if(ios||!evt){setGuide(true);return;}
    void (async()=>{try{await evt.prompt();const result=await evt.userChoice;if(result.outcome==="accepted")setGuide(false);}catch{setGuide(true);}finally{setEvt(null);}})();
  };
  return <InstallContext.Provider value={{installed,ios,request}}>
    {children}
    <Dialog open={guide} onOpenChange={setGuide}>
      <DialogContent className="garage-install-guide max-w-[380px] gap-4 border-border bg-card text-card-foreground">
        <img src="/icon-192.png?v=3" width={54} height={54} className="rounded-xl" alt=""/>
        <DialogHeader>
          <DialogTitle>Instale o Garagem Pro</DialogTitle>
          <DialogDescription>Acesse sua garagem diretamente pela tela inicial.</DialogDescription>
        </DialogHeader>
        {ios?<div className="space-y-3">
          <div className="garage-ios-note"><Smartphone size={19} aria-hidden="true"/><p>Instalação pelo iPhone ou iPad, inclusive no Chrome. O iOS exige confirmação no menu do navegador; o botão do site não pode instalar sozinho.</p></div>
          <ol>
            <li><span className="garage-install-step">1</span><span>Abra o endereço oficial {iosBrowser==="chrome"?<>no <strong>Chrome</strong> (você já está nele).</>:iosBrowser==="safari"?<>no <strong>Safari</strong> (você já está nele).</>:<>no <strong>Chrome ou Safari</strong>, fora de navegadores internos de outros aplicativos.</>}</span></li>
            <li><span className="garage-install-step">2</span><span>{iosBrowser==="chrome"?<>No Chrome, toque em <strong>Compartilhar</strong> ao lado da barra de endereço.</>:<>Na barra do navegador, toque em <strong>Compartilhar</strong> (no Safari, pode estar no menu …).</>} <Share size={15} className="inline" aria-hidden="true"/>.</span></li>
            <li><span className="garage-install-step">3</span><span>Escolha <strong>Adicionar à Tela de Início</strong>. <PlusSquare size={15} className="inline" aria-hidden="true"/> Se não aparecer, role a lista, atualize o navegador e confira as ações disponíveis.</span></li>
            <li><span className="garage-install-step">4</span><span>Ative <strong>Abrir como App</strong>, quando disponível, e confirme em <strong>Adicionar</strong>. Abra o ícone Garagem Pro na tela inicial.</span></li>
          </ol>
          <div className="garage-install-url">
            <p className="select-all break-all text-xs">{INSTALL_URL}</p>
            <button type="button" className="garage-install-button w-full" onClick={async()=>{try{await navigator.clipboard.writeText(INSTALL_URL);setCopied(true);setCopyFailed(false);}catch{setCopyFailed(true);}}}><Copy size={16} aria-hidden="true"/>{copied?"Endereço copiado":"Copiar endereço do aplicativo"}</button>
            {copyFailed?<p role="status" className="text-xs">Toque e segure o endereço acima para copiar manualmente.</p>:null}
          </div>
        </div>:<ol><li>Abra o menu do navegador (⋮).</li><li>Escolha Instalar aplicativo ou Adicionar à tela inicial, se disponível.</li><li>Confirme a instalação.</li></ol>}
        <button type="button" className="garage-install-confirm" onClick={()=>setGuide(false)}>Entendi</button>
      </DialogContent>
    </Dialog>
  </InstallContext.Provider>;
}
export function InstallAppButton({className=""}:{className?:string}){
  const {installed,ios,request}=useContext(InstallContext);
  if(installed)return null;
  return <button type="button" onClick={request} className={"garage-install-button "+className}><Download className="size-4" aria-hidden="true"/> {ios?"Instalar no iPhone / iPad":"Instalar aplicativo"}</button>;
}

export const BRAND_CSS = `
.hb-streak{stroke-dasharray:420 1400;animation:none}
.hb-d2{animation-delay:-1.1s;animation-duration:2.6s}
.hb-d3{animation-delay:-.6s;animation-duration:3.6s}
.hb-d4{animation-delay:-2s;animation-duration:2.9s}
@keyframes hb-run{from{stroke-dashoffset:1820}to{stroke-dashoffset:0}}
#lovable-badge,[id^="lovable-badge"],a[href*="lovable.dev"][style*="position: fixed"]{display:none!important;visibility:hidden!important}
@media (prefers-reduced-motion: reduce){.hb-streak{animation:none}}
`;
