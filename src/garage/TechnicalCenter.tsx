import {isGol2014,golSelecaoFor} from "./golSelecao";
import { MotoCare } from "./MotoCare";
import { TechnicalVideos } from "./TechnicalVideos";
import {useMemo,useState} from "react";
import {BookOpen,ExternalLink,Search,ShieldAlert,Wrench,ShoppingBag} from "lucide-react";
import {Panel,Seg,Empty} from "./Charts";
import {vehicleName,type Vehicle} from "./lib";
type Guide={title:string;area:string;causes:string;check:string;stop?:boolean};
type Resource={title:string;area:string;url:string;note:string;kind:"manual"|"catalogo"|"produto"};
const honda="https://www.honda.com.br/pos-venda/motos/";
const vw="https://www.vw.com.br/pt/servicos-e-acessorios/servicos-e-produtos/";
const motoGuides:Guide[]=[
{title:"Partida difícil ou painel piscando",area:"Elétrica",causes:"Bateria descarregada, terminais frouxos, aterramento, relé ou motor de partida.",check:"Inspecione conexões com ignição desligada. Solicite teste de bateria sob carga e queda de tensão antes de comprar peças."},
{title:"Bateria perde carga rapidamente",area:"Elétrica",causes:"Bateria deteriorada, fuga de corrente, estator ou regulador/retificador.",check:"Oficina deve medir carga e corrente parasita conforme manual; não desconecte a bateria com motor funcionando."},
{title:"Fusível queima repetidamente",area:"Elétrica",causes:"Curto, chicote danificado ou acessório incompatível.",check:"Use somente a amperagem especificada no manual. Não faça ponte ou instale fusível maior; procure diagnóstico.",stop:true},
{title:"Corrente com ruído ou folga irregular",area:"Transmissão",causes:"Lubrificação insuficiente, tensão incorreta ou desgaste de corrente, coroa e pinhão.",check:"Confira folga e desgaste pelo manual, com motor desligado. Ajuste e troca conforme especificação."},
{title:"Temperatura excessiva ou vapor",area:"Motor",causes:"Vazamento, nível baixo, ventoinha ou circulação do líquido.",check:"Pare em local seguro, desligue e aguarde esfriar. Não abra a tampa quente; solicite inspeção.",stop:true},
{title:"Freio fraco ou ruído metálico",area:"Freios",causes:"Pastilhas gastas, discos danificados, fluido ou vazamento.",check:"Não continue rodando se a frenagem estiver comprometida. Inspeção profissional.",stop:true},
{title:"Motor falhando ou luz de injeção",area:"Motor",causes:"Ignição, alimentação, sensores ou conexão elétrica.",check:"Registre quando ocorre; peça leitura de falhas e teste antes de substituir componentes."},
{title:"Pneu perdendo pressão ou vibração",area:"Rodagem",causes:"Furo, válvula, roda, balanceamento ou rolamentos.",check:"Confira pressão a frio conforme manual; não rode com dano estrutural ou pressão insegura.",stop:true}
];
const carGuides:Guide[]=[
{title:"Não dá partida ou painel pisca",area:"Elétrica",causes:"Bateria, terminais, aterramento, relé ou motor de partida.",check:"Solicite teste de bateria sob carga e queda de tensão; tensão em repouso sozinha não confirma a saúde."},
{title:"Marcha lenta irregular ou falhas",area:"Motor",causes:"Velas, cabos/bobinas conforme versão, entrada falsa de ar ou injeção.",check:"Leitura OBD e testes de ignição/alimentação antes de trocar componentes."},
{title:"Consumo de combustível elevado",area:"Motor",causes:"Pressão dos pneus, percurso, ignição, sensores ou vazamentos.",check:"Compare ciclos de tanque cheio em condições semelhantes. Investigue alterações persistentes."},
{title:"Superaquecimento ou perda de líquido",area:"Arrefecimento",causes:"Vazamento, válvula termostática, bomba, radiador ou ventoinha.",check:"Pare com segurança, desligue e deixe esfriar; nunca abra o reservatório quente.",stop:true},
{title:"Ruído na suspensão ou direção",area:"Rodagem",causes:"Buchas, bieletas, pivôs, amortecedores ou rolamentos.",check:"Solicite inspeção de folgas e fixações; se houver perda de controle, não dirija.",stop:true},
{title:"Embreagem patina ou marcha difícil",area:"Transmissão",causes:"Disco, platô, acionamento ou câmbio; depende da versão.",check:"Confirme transmissão e peça avaliação profissional; evite forçar engates."},
{title:"Luz de óleo acesa com motor ligado",area:"Motor",causes:"Nível baixo, pressão insuficiente ou falha de sensor.",check:"Pare e desligue imediatamente. Confira conforme manual e solicite teste de pressão.",stop:true},
{title:"Freio fraco ou pedal anormal",area:"Freios",causes:"Fluido, vazamento, pastilhas, discos ou sistema hidráulico.",check:"Não continue dirigindo com frenagem comprometida; providencie assistência.",stop:true}
];
const motoResources:Resource[]=[
{title:"Manual brasileiro CB 650R 2024",area:"Documentação",url:honda+"manual-e-guia",note:"Selecione CB 650R e ano 2024 no portal oficial.",kind:"manual"},
{title:"Revisão periódica Honda",area:"Manutenção",url:honda+"revisao-periodica",note:"Intervalos e serviços conforme modelo.",kind:"manual"},
{title:"Peças genuínas Honda",area:"Peças",url:"https://www.honda.com.br/pecas/motos/",note:"Confirme a referência pelo chassi.",kind:"catalogo"},
{title:"Diagramas CB 650R 2024",area:"Peças",url:"https://www.moto-pecas-honda.com/honda-motociclos/650-MOTO/CB/2024/CB650RAR/51433",note:"Catálogo internacional; confirme versão brasileira e frete.",kind:"catalogo"},
{title:"Filtro de óleo Honda",area:"Motor",url:"https://www.pernambucomotopecas.com.br/pecas-motocicletas/filtro-oleo-honda-cb-500-650-1000-x-adv-nc750-africa-twin",note:"Loja informa aplicação CB 650R 2020–2024; confira código.",kind:"produto"},
{title:"Filtro de ar K&N HA-6519",area:"Motor",url:"https://www.motosavages.com.br/produto/filtro-ar-cb-650r-cbr-650r-2019-2025-ken-ha-6519-188948",note:"Alternativo; confirme aplicação, manutenção e garantia.",kind:"produto"},
{title:"Cuidados com a moto",area:"Manutenção",url:honda+"como-cuidar-da-sua-moto",note:"Orientações oficiais sobre conservação.",kind:"manual"}
];
const carResources:Resource[]=[
{title:"Manual Volkswagen Gol",area:"Documentação",url:vw+"manuais-e-garantia/manuais.html",note:"Selecione o ano-modelo e versão corretos.",kind:"manual"},
{title:"Revisões Volkswagen",area:"Manutenção",url:vw+"Revisoes.html",note:"Consulte o manual específico para os intervalos.",kind:"manual"},
{title:"Loja oficial de peças Gol",area:"Peças",url:"https://pecas.vw.com.br/todas-categorias?ano=2014&veiculo=gol",note:"Filtre por versão e confirme pelo chassi.",kind:"catalogo"},
{title:"Kit óleo e filtros EA111 1.0/1.6",area:"Motor",url:"https://pecas.vw.com.br/kit/troca-de-oleo-motor-ea111-10-e-16-gol-parati-saveiro-fox-kitvwtrocadeoleomotorea11110e16gol/KIT-10000004",note:"Somente se o código do motor for EA111 e a aplicação for confirmada.",kind:"produto"},
{title:"Correias dentadas Gol",area:"Motor",url:"https://www.pecas.vw.com.br/pecas-vw/motor/correias-dentadas?ano=2013&ano=2014&veiculo=gol",note:"Não escolha apenas pelo ano: confirme código de motor e peça.",kind:"catalogo"},
{title:"Itens de revisão Gol",area:"Manutenção",url:"https://pecas.vw.com.br/itens-de-revisao?=&veiculo=gol",note:"Catálogo oficial de itens de revisão.",kind:"catalogo"}
];
export function TechnicalCenter({vehicle}:{vehicle:Vehicle}){
 const moto=vehicle.type==="moto";
 const model=(vehicle.brand+" "+vehicle.model).toLowerCase();
 const supported=moto?/honda/.test(model)&&/650\s*r/.test(model):isGol2014(vehicle);
 const [tab,setTab]=useState<"diagnostico"|"pecas"|"manuais"|"videos"|"cuidados">("diagnostico");
 const cb2024=moto&&supported&&Number(vehicle.year)===2024;
 const [query,setQuery]=useState("");
 const [area,setArea]=useState("Todas");
 const guides=moto?motoGuides:carGuides;
 const selecao=golSelecaoFor(vehicle);
 const resources=moto?motoResources:selecao?[{title:"Ficha técnica Gol Seleção 1.6 2014",area:"Documentação",url:selecao.source,note:"Dados da versão "+selecao.transmission+"; consumo de referência, não medição do seu carro.",kind:"manual" as const},...carResources]:carResources;
 const normalize=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const match=(s:string)=>normalize(s).includes(normalize(query));
 const visibleGuides=guides.filter(g=>(area==="Todas"||g.area===area)&&match(Object.values(g).join(" ")));
 const visibleResources=resources.filter(r=>(tab==="manuais"?r.kind==="manual":r.kind!=="manual")&&match(r.title+" "+r.area+" "+r.note));
 const areas=useMemo(()=>["Todas",...new Set(guides.map(g=>g.area))],[guides]);
 return <div className="space-y-3">
 <Panel title={"Central técnica · "+vehicleName(vehicle)} subtitle="Diagnóstico orientativo, referências de manutenção e fornecedores separados por veículo.">
 <div className="grid grid-cols-3 gap-2">{[{name:"Sintomas",count:guides.length,icon:Wrench},{name:"Peças e catálogos",count:resources.filter(r=>r.kind!=="manual").length,icon:ShoppingBag},{name:"Fontes técnicas",count:resources.filter(r=>r.kind==="manual").length,icon:BookOpen}].map(x=><div key={x.name} className="rounded-lg border border-border bg-card p-2 text-card-foreground"><x.icon className="size-4 text-amber-500"/><strong className="mt-1 block text-xl">{x.count}</strong><span className="text-xs text-muted-foreground">{x.name}</span></div>)}</div>
 {!supported?<p className="mt-2 text-xs text-muted-foreground">Orientações gerais para esta categoria. Os links específicos podem não corresponder ao seu modelo.</p>:null}
 <div className="mt-3 flex flex-wrap items-center gap-2"><Seg value={tab} onChange={v=>{setTab(v);setArea("Todas");setQuery("");}} options={[{value:"diagnostico",label:"Diagnóstico"},{value:"pecas",label:"Peças e acessórios"},{value:"manuais",label:"Manuais e revisão"},{value:"videos",label:"Vídeos"},...(cb2024?[{value:"cuidados" as const,label:"Relação, óleo e acessórios"}]:[])]}/><label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-border bg-background px-2"><Search className="size-4 shrink-0 text-muted-foreground"/><input aria-label="Pesquisar central técnica" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar sintoma ou peça" className="h-9 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none"/></label></div>
 </Panel>
 {tab==="cuidados"&&cb2024?<MotoCare/>:tab==="videos"?<TechnicalVideos key={vehicle.id} vehicle={vehicle}/>:tab==="diagnostico"?<Panel title="Investigar um sintoma" subtitle="Possíveis causas, não diagnóstico confirmado."><div className="mb-2 flex flex-wrap gap-1">{areas.map(a=><button type="button" key={a} aria-pressed={a===area} onClick={()=>setArea(a)} className={"rounded-full border border-border px-2 py-1 text-xs "+(area===a?"bg-amber-400 text-black":"text-foreground")}>{a}</button>)}</div><div className="grid gap-2 lg:grid-cols-2">{visibleGuides.map(g=><details key={g.title} className="rounded-lg border border-border bg-card p-3 text-card-foreground"><summary className="cursor-pointer text-sm font-semibold">{g.title}<span className="ml-2 text-xs font-normal text-muted-foreground">{g.area}</span></summary><p className="mt-2 text-xs"><strong>Possíveis causas:</strong> {g.causes}</p><p className="mt-2 text-xs"><strong>O que fazer:</strong> {g.check}</p>{g.stop?<p className="mt-2 flex gap-1 text-xs font-semibold text-red-600 dark:text-red-300"><ShieldAlert className="size-4 shrink-0"/> Atenção à segurança</p>:null}</details>)}</div>{!visibleGuides.length?<Empty text="Nenhum sintoma encontrado."/>:null}</Panel>:<Panel title={tab==="pecas"?"Catálogos e compra":"Documentação oficial"} subtitle="Links consultados em 15/12/2026. Preços, estoque, frete e aplicação devem ser confirmados no fornecedor."><div className="grid gap-2 lg:grid-cols-2">{visibleResources.filter(r=>supported||r.kind==="manual").map(r=><article key={r.url} className="rounded-lg border border-border bg-card p-3 text-card-foreground"><span className="text-xs text-muted-foreground">{r.area} · {r.kind==="produto"?"Página de produto":r.kind==="catalogo"?"Catálogo":"Referência"}</span><h4 className="mt-1 text-sm font-semibold">{r.title}</h4><p className="mt-1 text-xs text-muted-foreground">{r.note}</p><a className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-300" href={r.url} target="_blank" rel="noopener noreferrer">{r.kind==="produto"?"Consultar compra":"Abrir fonte"}<ExternalLink className="size-3"/></a></article>)}</div>{!visibleResources.filter(r=>supported||r.kind==="manual").length?<Empty text="Nenhum resultado específico. Consulte o catálogo oficial pelo modelo e chassi."/>:null}</Panel>}
 <p className="text-xs text-muted-foreground">Base informativa inicial: documentação dos fabricantes e páginas comerciais consultadas. Não substitui diagnóstico mecânico. Não há atualização automática de estoque ou preços.</p>
 </div>;
}
