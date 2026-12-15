import { createContext, useContext, useEffect, useId, useState, type ReactNode } from "react";
import { Download, Share, PlusSquare, X } from "lucide-react";

// ---------------------------------------------------------------------------
// Logo Garagem Pro: emblema de velocímetro com ponteiro e chave
// ---------------------------------------------------------------------------
export function LogoMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} role="img" aria-label="Garagem Pro">
      <defs>
        <linearGradient id={`lg-bg${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1a1d24" />
          <stop offset="1" stopColor="#07080b" />
        </linearGradient>
        <linearGradient id={`lg-arc${id}`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#fbbf24" />
          <stop offset="0.55" stopColor="#f97316" />
          <stop offset="1" stopColor="#dc2626" />
        </linearGradient>
        <filter id={`lg-glow${id}`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <rect x="1" y="1" width="62" height="62" rx="15" fill={`url(#lg-bg${id})`} stroke="#ffffff1f" />
      <path d="M14.7 45.3 A21 21 0 1 1 49.3 45.3" fill="none" stroke="#ffffff14" strokeWidth="6" strokeLinecap="round" />
      <path d="M14.7 45.3 A21 21 0 1 1 49.3 45.3" fill="none" stroke={`url(#lg-arc${id})`} strokeWidth="6" strokeLinecap="round" filter={`url(#lg-glow${id})`} />
      {[-120, -80, -40, 0, 40, 80, 120].map((a) => {
        const r1 = 13.5;
        const r2 = 16;
        const rad = ((a - 90) * Math.PI) / 180;
        return (
          <line
            key={a}
            x1={32 + r1 * Math.cos(rad)}
            y1={34 + r1 * Math.sin(rad)}
            x2={32 + r2 * Math.cos(rad)}
            y2={34 + r2 * Math.sin(rad)}
            stroke="#ffffff66"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        );
      })}
      <path d="M32 34 L44.5 21.5" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" filter={`url(#lg-glow${id})`} />
      <circle cx="32" cy="34" r="5" fill="#0b0d11" stroke="#f97316" strokeWidth="2.4" />
      <path d="M24 52 h16" stroke="#ffffff55" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <LogoMark size={compact ? 36 : 42} className="shrink-0 drop-shadow-[0_6px_18px_rgba(249,115,22,0.35)]" />
      <div className="leading-none">
        <div className="font-display text-[22px] font-bold tracking-[0.12em] text-white">
          GARAGEM<span className="ml-1.5 bg-gradient-to-r from-amber-400 to-red-500 bg-clip-text text-transparent">PRO</span>
        </div>
        <div className="mt-1 text-[9px] font-medium uppercase tracking-[0.42em] text-zinc-500">Moto · Auto · Care</div>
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
const InstallContext = createContext<{installed:boolean;request:()=>void}>({installed:false,request:()=>{}});
export function InstallProvider({children}:{children:ReactNode}){
  const [evt,setEvt]=useState<BeforeInstallPromptEvent|null>(null);
  const [installed,setInstalled]=useState(false);
  const [guide,setGuide]=useState(false);
  const [ios,setIos]=useState(false);
  useEffect(()=>{
    const media=window.matchMedia("(display-mode: standalone)");
    const nav=navigator as Navigator & {standalone?:boolean};
    const sync=()=>setInstalled(media.matches||nav.standalone===true);
    sync();setIos(/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1));
    const onPrompt=(e:Event)=>{e.preventDefault();setEvt(e as BeforeInstallPromptEvent);};
    const onInstalled=()=>{setInstalled(true);setEvt(null);setGuide(false);};
    window.addEventListener("beforeinstallprompt",onPrompt);
    window.addEventListener("appinstalled",onInstalled);
    media.addEventListener?.("change",sync);
    if("serviceWorker" in navigator&&window.self===window.top)navigator.serviceWorker.register("/sw.js").catch(()=>{});
    return()=>{window.removeEventListener("beforeinstallprompt",onPrompt);window.removeEventListener("appinstalled",onInstalled);media.removeEventListener?.("change",sync);};
  },[]);
  const request=()=>{
    if(installed)return;
    if(!evt){setGuide(true);return;}
    void (async()=>{try{await evt.prompt();const result=await evt.userChoice;if(result.outcome==="accepted")setGuide(false);}catch{setGuide(true);}finally{setEvt(null);}})();
  };
  return <InstallContext.Provider value={{installed,request}}>
    {children}
    {guide?<div className="garage-install-backdrop" onClick={()=>setGuide(false)}>
      <section className="garage-install-guide" role="dialog" aria-modal="true" aria-labelledby="install-title" onClick={e=>e.stopPropagation()}>
        <button type="button" className="garage-install-close" aria-label="Fechar instruções" onClick={()=>setGuide(false)}><X size={20}/></button>
        <img src="/favicon.svg" width={48} height={48} alt=""/>
        <h2 id="install-title">Instale o Garagem Pro</h2>
        <p>Acesse sua garagem diretamente pela tela inicial.</p>
        {ios?<ol><li><Share size={18}/> Abra o site no Safari e toque em Compartilhar.</li><li><PlusSquare size={18}/> Escolha Adicionar à Tela de Início.</li><li>Se disponível, ative Abrir como app e toque em Adicionar.</li></ol>:<ol><li>Abra o menu do navegador (⋮).</li><li>Escolha Instalar aplicativo ou Adicionar à tela inicial, se disponível.</li><li>Confirme a instalação.</li></ol>}
        <button type="button" className="garage-install-confirm" onClick={()=>setGuide(false)}>Entendi</button>
      </section>
    </div>:null}
  </InstallContext.Provider>;
}
export function InstallAppButton({className=""}:{className?:string}){
  const {installed,request}=useContext(InstallContext);
  if(installed)return null;
  return <button type="button" onClick={request} className={"garage-install-button "+className}><Download className="size-4" aria-hidden="true"/> Instalar aplicativo</button>;
}

export const BRAND_CSS = `
.hb-streak{stroke-dasharray:420 1400;animation:hb-run 3.2s linear infinite}
.hb-d2{animation-delay:-1.1s;animation-duration:2.6s}
.hb-d3{animation-delay:-.6s;animation-duration:3.6s}
.hb-d4{animation-delay:-2s;animation-duration:2.9s}
@keyframes hb-run{from{stroke-dashoffset:1820}to{stroke-dashoffset:0}}
#lovable-badge,[id^="lovable-badge"],a[href*="lovable.dev"][style*="position: fixed"]{display:none!important;visibility:hidden!important}
@media (prefers-reduced-motion: reduce){.hb-streak{animation:none}}
`;
