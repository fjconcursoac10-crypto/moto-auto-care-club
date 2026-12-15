import {golSelecaoFor,isGol2014} from "./golSelecao";
import type { MaintenanceCategory, Vehicle, VehicleType } from "./lib";

// ---------------------------------------------------------------------------
// Base de conhecimento por modelo (manuais, planos de revisão, dicas, problemas)
// ---------------------------------------------------------------------------

export interface Revision {
  key: string;
  label: string;
  km: number;
  months: number;
  items: string[];
}

export interface PlanItem {
  key: string;
  title: string;
  category: MaintenanceCategory;
  everyKm: number | null;
  everyMonths: number | null;
  detail: string;
}

export interface Problem {
  title: string;
  symptoms: string;
  cause: string;
  solution: string;
  urgency: "baixa" | "média" | "alta";
}

export interface VehicleKB {
  id: string;
  type: VehicleType;
  name: string;
  warrantyYears: number;
  warrantyText: string;
  revisionToleranceKm: number;
  revisions: Revision[];
  plan: PlanItem[];
  specs: { label: string; value: string }[];
  dailyChecks: string[];
  tips: string[];
  problems: Problem[];
  fuelAdvice: string;
  flex: boolean;
  sources: { label: string; url: string }[];
}

// ---------------------------------------------------------------------------
// Honda CB 650R 2024
// ---------------------------------------------------------------------------
const cbRevItems = (n: number): string[] => {
  const km = n===1 ? 1000 : (n-1)*6000;
  const items = ["Inspecionar itens de segurança e desgaste conforme manual"];
  if(km===1000 || km%12000===0) items.push("Trocar óleo do motor");
  if(km===1000 || km%24000===0) items.push("Trocar filtro de óleo");
  if(km%6000===0) items.push("Inspecionar pastilhas, nível do fluido de freio e embreagem");
  if(km%12000===0) items.push("Inspecionar suspensão, direção, pneus, arrefecimento e linha de combustível");
  if(km%18000===0) items.push("Trocar filtro de ar");
  if(km%24000===0) items.push("Inspecionar velas");
  if(km%48000===0) items.push("Trocar velas");
  if(km%36000===0) items.push("Inspecionar folga de válvulas");
  return items;
};

const cb650r: VehicleKB = {
  id: "honda-cb650r",
  type: "moto",
  name: "Honda CB 650R",
  warrantyYears: 3,
  warrantyText:
    "Garantia Honda de 3 anos sem limite de quilometragem, com Honda Assistance no período. As revisões precisam ser feitas em concessionária Honda dentro do prazo (tolerância de ±10% na quilometragem). A mão de obra das revisões de 1.000 km e 6.000 km é gratuita; óleo e peças ficam por conta do proprietário.",
  revisionToleranceKm: 0.1,
  revisions: [
    { key: "rev-1000", label: "1ª revisão", km: 1000, months: 6, items: cbRevItems(1) },
    ...[6000, 12000, 18000, 24000, 30000, 36000, 42000, 48000].map((k, i) => ({
      key: `rev-${k}`,
      label: `${i + 2}ª revisão`,
      km: k,
      months: 6 * (i + 2),
      items: cbRevItems(i + 2),
    })),
  ],
  plan: [
    { key: "oleo", title: "Óleo do motor", category: "oleo", everyKm: 12000, everyMonths: 12, detail: "Após a primeira revisão de 1.000 km. Pro Honda 10W-30 (JASO MA). Confira o nível pelo visor com a moto em pé, motor morno." },
    { key: "filtro-oleo", title: "Filtro de óleo", category: "filtro", everyKm: 24000, everyMonths: null, detail: "Primeira troca aos 1.000 km; depois conforme tabela Honda." },
    { key: "corrente", title: "Lubrificar e ajustar a corrente", category: "transmissao", everyKm: 1000, everyMonths: 1, detail: "Limpe e lubrifique a cada 1.000 km ou depois de chuva. Folga correta: 25–35 mm no meio do trecho inferior." },
    { key: "kit-relacao", title: "Kit relação (corrente, coroa e pinhão)", category: "transmissao", everyKm: 24000, everyMonths: null, detail: "Avalie o desgaste dos dentes e o limite de ajuste da corrente; troque sempre o kit completo." },
    { key: "pastilhas", title: "Pastilhas de freio", category: "freio", everyKm: 6000, everyMonths: 6, detail: "Inspeção a cada revisão; troque quando chegar ao sulco indicador de desgaste." },
    { key: "fluido-freio", title: "Fluido de freio DOT 4", category: "freio", everyKm: null, everyMonths: 24, detail: "Absorve umidade com o tempo: troque a cada 2 anos, independentemente da quilometragem." },
    { key: "filtro-ar", title: "Filtro de ar", category: "filtro", everyKm: 18000, everyMonths: null, detail: "Troca programada; antecipe em poeira ou umidade intensa." },
    { key: "velas", title: "Velas de ignição", category: "peca", everyKm: 48000, everyMonths: null, detail: "Inspecionar a cada 24.000 km. NGK IMR9E-9HES ou Denso VUH27ES." },
    { key: "valvulas", title: "Folga de válvulas", category: "servico", everyKm: 36000, everyMonths: null, detail: "Verificação e ajuste com calços. Serviço de oficina especializada." },
    { key: "arrefecimento", title: "Líquido de arrefecimento", category: "peca", everyKm: null, everyMonths: 36, detail: "Use o fluido Honda pronto para uso. Nunca abra a tampa do radiador com o motor quente." },
    { key: "pneus", title: "Pneus", category: "pneu", everyKm: 12000, everyMonths: null, detail: "Dianteiro 120/70 ZR17 e traseiro 180/55 ZR17. Calibre a frio toda semana; troque ao atingir o indicador TWI." },
    { key: "suspensao", title: "Inspeção da suspensão", category: "servico", everyKm: 12000, everyMonths: null, detail: "Verificar vazamentos, folgas e funcionamento; não é prazo de troca." },
    { key: "direcao", title: "Rolamentos da direção — inspeção", category: "servico", everyKm: 12000, everyMonths: null, detail: "Verificar folgas e pontos de travamento em oficina." },
    { key: "bateria", title: "Bateria", category: "eletrica", everyKm: null, everyMonths: 24, detail: "Bateria selada. Se a moto ficar parada mais de 2 semanas, use um mantenedor de carga." },
  ],
  specs: [
    { label: "Volume de óleo", value: "2,3 L sem filtro; 2,6 L com filtro" },
    { label: "Bateria original", value: "12 V / YTZ10S; confirmar dimensões e polaridade de equivalentes" },
    { label: "Velas", value: "NGK IMR9E-9HES ou DENSO VUH27ES" },
    { label: "Calibragem a frio", value: "36 psi dianteiro; 42 psi traseiro" },
    { label: "Relação original", value: "525, 118 elos, pinhão 15 e coroa 42 dentes" },
    { label: "Arrefecimento", value: "2,5 L; fluido compatível com especificação Honda" },
    { label: "Fusível principal", value: "30 A; nunca substituir por amperagem diferente" },
    { label: "Motor", value: "649 cc, 4 cilindros em linha, DOHC 16V, arrefecimento líquido" },
    { label: "Potência", value: "88,4 cv a 11.500 rpm" },
    { label: "Torque", value: "6,13 kgf·m a 8.000 rpm" },
    { label: "Câmbio", value: "6 marchas" },
    { label: "Alimentação", value: "Injeção eletrônica PGM-FI" },
    { label: "Combustível", value: "Gasolina (não é flex)" },
    { label: "Tanque", value: "15,4 litros" },
    { label: "Óleo", value: "Pro Honda 10W-30 semissintético (JASO MA)" },
    { label: "Pneus", value: "120/70 ZR17 (diant.) · 180/55 ZR17 (tras.)" },
    { label: "Freios", value: "Disco duplo 310 mm com pinças radiais de 4 pistões · disco 240 mm traseiro · ABS 2 canais" },
    { label: "Painel", value: "Digital LCD (Blackout)" },
    { label: "Garantia", value: "3 anos sem limite de km" },
  ],
  dailyChecks: [
    "Pressão e estado dos pneus (a frio)",
    "Folga e lubrificação da corrente",
    "Nível de óleo pelo visor (moto em pé, em piso plano)",
    "Freios dianteiro e traseiro respondendo firme",
    "Luzes, setas, luz de freio e buzina",
    "Nível do líquido de arrefecimento no reservatório",
    "Painel sem luzes de alerta (injeção, ABS, temperatura, óleo)",
  ],
  tips: [
    "Respeite o amaciamento: até 1.000 km, varie as rotações e evite giros muito altos.",
    "Lubrifique a corrente com o motor desligado e a roda girando à mão, por dentro dos roletes.",
    "Lave com água e shampoo neutro; evite jato de alta pressão em rolamentos, conectores e painel.",
    "Aqueça o motor por 1 a 2 minutos antes de sair; pilote suave até a temperatura subir.",
    "Use gasolina de posto confiável. A aditivada ajuda a manter os bicos limpos, mas não é obrigatória.",
    "Guarde as notas das revisões e o carimbo no manual: isso mantém a garantia e valoriza a moto na venda.",
    "Em viagens com garupa e bagagem, ajuste a pré-carga do amortecedor traseiro.",
  ],
  problems: [
    { title: "Corrente fazendo barulho ou com folga", symptoms: "Estalos, trancos nas trocas, corrente batendo na balança.", cause: "Falta de lubrificação ou folga fora da faixa de 25–35 mm.", solution: "Limpe e lubrifique a cada 1.000 km. Ajuste a folga pelos esticadores, mantendo as marcas iguais nos dois lados. Se os elos travarem ou a coroa tiver dentes em ‘gancho’, troque o kit relação.", urgency: "média" },
    { title: "Aquecimento no trânsito", symptoms: "Ventoinha ligando com frequência, calor nas pernas, indicador de temperatura alto.", cause: "Normal em trânsito parado; preocupante se houver pouco líquido ou radiador obstruído.", solution: "Verifique o nível no reservatório com o motor frio e limpe a colmeia do radiador. Se o alerta de temperatura acender, pare e desligue o motor.", urgency: "alta" },
    { title: "Bateria descarregando com a moto parada", symptoms: "Partida fraca depois de alguns dias sem uso.", cause: "Consumo em repouso do sistema elétrico ou bateria envelhecida.", solution: "Use um mantenedor de carga em paradas longas. Teste a bateria na revisão; com mais de 2 a 3 anos, troque.", urgency: "baixa" },
    { title: "Luz de injeção (PGM-FI) acesa", symptoms: "Ícone do motor aceso no painel, perda de desempenho.", cause: "Falha de sensor, conector com umidade ou combustível de má qualidade.", solution: "Não ignore: leve à concessionária para leitura do código de falha. Evite lavar o motor com jato forte.", urgency: "alta" },
    { title: "Freio com ruído ou alavanca ‘borrachuda’", symptoms: "Chiado, vibração ou alavanca indo longe demais.", cause: "Pastilhas gastas ou vitrificadas, disco sujo ou fluido velho com umidade.", solution: "Inspecione as pastilhas e troque o fluido DOT 4 a cada 2 anos. Nunca misture tipos de fluido.", urgency: "alta" },
    { title: "Embreagem patinando", symptoms: "Rotação sobe sem a moto acelerar, principalmente em marchas altas.", cause: "Folga incorreta na alavanca ou óleo errado (com aditivos de atrito).", solution: "Regule a folga da alavanca (10–20 mm na ponta) e use apenas óleo JASO MA para motos.", urgency: "média" },
  ],
  fuelAdvice:
    "A CB 650R não é flex: use somente gasolina. A comum atende ao motor; a aditivada ajuda na limpeza do sistema de injeção. Nunca abasteça com etanol.",
  flex: false,
  sources: [
    { label: "Manual do Proprietário CB 650R 2024 (Honda)", url: "https://www.honda.com.br/pos-venda/motos/sites/customer_service_motos/files/manuais/MP%20CB%20650R%20%282024%29%20D2203-MAN-1312_WEB.pdf" },
    { label: "Ficha técnica CB 650R 2024 (Garagem360)", url: "https://garagem360.com.br/?p=233299" },
  ],
};

// ---------------------------------------------------------------------------
// Volkswagen Gol G6 2014 (EA111 Total Flex)
// ---------------------------------------------------------------------------
const golG6: VehicleKB = {
  id: "vw-gol-g6",
  type: "carro",
  name: "Volkswagen Gol G6",
  warrantyYears: 3,
  warrantyText:
    "A garantia de fábrica da Volkswagen já terminou para um modelo 2014. Por isso, o sistema monta um plano de manutenção própria para o motorista, com base nos intervalos da VW para o motor EA111 (revisão a cada 10.000 km ou 6 meses) e nas recomendações de mercado.",
  revisionToleranceKm: 0.1,
  revisions: [],
  plan: [
    { key: "correia-acessorios", title: "Correia de acessórios — inspeção", category: "transmissao", everyKm: null, everyMonths: null, detail: "Conferir ruídos, rachaduras, tensor e aplicação pelo código do motor. Sem prazo universal." },
    { key: "sistema-carga", title: "Alternador e sistema de carga — teste", category: "eletrica", everyKm: null, everyMonths: null, detail: "Testar bateria, aterramentos e carga se houver dificuldade de partida ou luz de bateria." },
    { key: "oleo", title: "Óleo do motor + filtro de óleo", category: "oleo", everyKm: 10000, everyMonths: 6, detail: "5W-40 com norma VW 502.00 (sintético). Em uso severo (trânsito pesado, trechos curtos, poeira), troque a cada 5.000 km." },
    { key: "filtro-ar", title: "Filtro de ar do motor", category: "filtro", everyKm: 20000, everyMonths: 12, detail: "Em estrada de terra, inspecione a cada troca de óleo." },
    { key: "filtro-combustivel", title: "Filtro de combustível", category: "filtro", everyKm: 10000, everyMonths: 12, detail: "Essencial em carro flex: protege bomba e bicos injetores." },
    { key: "filtro-cabine", title: "Filtro de ar-condicionado (cabine)", category: "filtro", everyKm: 10000, everyMonths: 12, detail: "Evita mau cheiro e perda de vazão do ar." },
    { key: "velas", title: "Velas de ignição", category: "peca", everyKm: 30000, everyMonths: null, detail: "Use velas da especificação original. Verifique também os cabos ou a bobina." },
    { key: "correia-dentada", title: "Correia dentada + tensor (e bomba d'água)", category: "transmissao", everyKm: 50000, everyMonths: 48, detail: "Item crítico: se a correia romper, o motor sofre danos graves. Aproveite para trocar a correia poli-V e avaliar a bomba d'água." },
    { key: "fluido-freio", title: "Fluido de freio DOT 4", category: "freio", everyKm: null, everyMonths: 24, detail: "Troca a cada 2 anos, conforme a Volkswagen." },
    { key: "pastilhas", title: "Pastilhas e discos de freio", category: "freio", everyKm: 10000, everyMonths: 12, detail: "Inspeção a cada revisão; troque as pastilhas com menos de 3 mm." },
    { key: "arrefecimento", title: "Líquido de arrefecimento (G12)", category: "peca", everyKm: 10000, everyMonths: 48, detail: "Confira o nível a cada revisão e use somente aditivo G12/G12+ rosa diluído na proporção correta." },
    { key: "alinhamento", title: "Alinhamento e balanceamento", category: "pneu", everyKm: 10000, everyMonths: 12, detail: "Faça também ao trocar pneus ou após impactos em buracos." },
    { key: "suspensao", title: "Amortecedores e buchas", category: "peca", everyKm: 40000, everyMonths: null, detail: "Inspeção; troque amortecedores em pares (mesmo eixo)." },
    { key: "tbi", title: "Limpeza do corpo de borboleta (TBI)", category: "servico", everyKm: 30000, everyMonths: null, detail: "Evita marcha lenta irregular. Depois da limpeza, faça a readaptação eletrônica." },
    { key: "bateria", title: "Bateria", category: "eletrica", everyKm: null, everyMonths: 24, detail: "Teste a carga a cada 2 anos; a vida útil costuma ser de 2 a 4 anos." },
  ],
  specs: [
    { label: "Compatibilidade de peças", value: "Confirmar chassi, código do motor e versão do câmbio antes de comprar" },
    { label: "Lubrificante de referência", value: "VW 502 00 / 505 00; confirmar aplicação e volume no manual da versão" },
    { label: "Motor", value: "EA111 Total Flex 8V — 1.0 (76 cv etanol / 72 cv gasolina) ou 1.6 (104 / 101 cv)" },
    { label: "Combustível", value: "Flex: etanol e/ou gasolina" },
    { label: "Tanque", value: "55 litros" },
    { label: "Óleo", value: "5W-40, norma VW 502.00" },
    { label: "Câmbio", value: "Manual de 5 marchas (ou I-Motion automatizado, conforme versão)" },
    { label: "Distribuição", value: "Correia dentada" },
    { label: "Segurança", value: "Airbag duplo e freios ABS de série (obrigatórios a partir de 2014)" },
    { label: "Pneus", value: "Conforme versão — confira a etiqueta na coluna da porta do motorista" },
    { label: "Garantia de fábrica", value: "Encerrada — manutenção própria" },
  ],
  dailyChecks: [
    "Pressão dos pneus (incluindo o estepe) a cada 15 dias",
    "Nível do óleo com o carro no plano e o motor frio",
    "Nível do líquido de arrefecimento (reservatório de expansão)",
    "Nível do fluido de freio e do lavador do para-brisa",
    "Luzes externas, setas e luz de freio",
    "Palhetas do limpador sem trincas",
    "Painel sem luz de alerta (EPC, óleo, temperatura, ABS, airbag)",
  ],
  tips: [
    "Carro flex: abasteça com etanol quando o preço dele for até 70% do preço da gasolina — o sistema calcula isso para você.",
    "Se usar só etanol, rode com gasolina de vez em quando para ajudar a limpar o motor.",
    "A correia dentada é o item mais crítico: anote a data e a quilometragem da última troca.",
    "Use somente óleo com a norma VW 502.00. Óleo errado (15W-40, 20W-50) desgasta o motor EA111.",
    "Barulhos na suspensão dianteira costumam ser bieletas ou buchas — itens baratos se trocados cedo.",
    "Ligue o ar-condicionado pelo menos uma vez por semana, até no inverno, para lubrificar o compressor.",
    "Sem garantia de fábrica, você pode fazer a manutenção em oficina de confiança. Guarde as notas e registre tudo aqui.",
  ],
  problems: [
    { title: "Superaquecimento ou perda de líquido", symptoms: "Ponteiro de temperatura alto, cheiro adocicado, reservatório baixando.", cause: "Bomba d'água vazando, mangueira ressecada, reservatório trincado ou válvula termostática travada.", solution: "Pare o carro e desligue o motor. Com o motor frio, verifique vazamentos. Troque a peça defeituosa e complete com G12 na diluição correta. Não rode superaquecendo: pode empenar o cabeçote.", urgency: "alta" },
    { title: "Vazamento de óleo na tampa de válvulas", symptoms: "Óleo escorrendo pela lateral do motor e cheiro de queimado.", cause: "Junta da tampa de válvulas ressecada pelo tempo e pelo calor.", solution: "Troque a junta (peça barata) e limpe o motor. Confira o nível do óleo.", urgency: "média" },
    { title: "Marcha lenta irregular ou oscilando", symptoms: "Rotação sobe e desce parada, motor quase morrendo.", cause: "Corpo de borboleta (TBI) sujo, sensor de temperatura ou entrada falsa de ar.", solution: "Limpe o TBI e faça a readaptação com o scanner. Verifique mangueiras de vácuo.", urgency: "média" },
    { title: "Motor falhando / luz EPC acesa", symptoms: "Trepidação, perda de força, luz EPC ou da injeção acesa.", cause: "Vela gasta, bobina ou cabos de ignição com fuga de corrente.", solution: "Faça a leitura de falhas com scanner. Troque velas, cabos ou bobina conforme o diagnóstico.", urgency: "alta" },
    { title: "Barulhos na suspensão dianteira", symptoms: "Batidas secas em buracos e quebra-molas.", cause: "Bieletas da barra estabilizadora, buchas da bandeja ou coxim do amortecedor.", solution: "Faça a inspeção com o carro no elevador e troque as peças com folga.", urgency: "média" },
    { title: "Trancos no câmbio I-Motion", symptoms: "Trancos nas trocas e na saída, demora para engatar.", cause: "Desgaste da embreagem ou falta de adaptação do sistema automatizado.", solution: "Faça a adaptação/calibração com scanner e verifique o fluido e o atuador. Só vale para versões com I-Motion.", urgency: "média" },
    { title: "Partida difícil com etanol no frio", symptoms: "Motor demora a pegar de manhã.", cause: "Bateria fraca, velas gastas ou etanol puro em dias frios.", solution: "Teste a bateria e as velas. Em regiões frias, mantenha uma parte de gasolina no tanque.", urgency: "baixa" },
    { title: "Correia dentada vencida", symptoms: "Ruído de chiado na frente do motor ou quilometragem acima do intervalo.", cause: "Desgaste natural da borracha e do tensor.", solution: "Troque o kit (correia + tensor) antes do prazo. A quebra pode causar danos graves ao motor.", urgency: "alta" },
  ],
  fuelAdvice:
    "Motor Total Flex: aceita etanol, gasolina comum, aditivada ou qualquer mistura. Regra prática: o etanol compensa quando custa até 70% do preço da gasolina.",
  flex: true,
  sources: [
    { label: "Volkswagen — catálogo oficial de peças", url: "https://www.vw.com.br/pt/servicos-e-acessorios/servicos-e-produtos/pecas.html" },
    { label: "Volkswagen — manuais e garantia", url: "https://www.vw.com.br/pt/servicos-e-acessorios/servicos-e-produtos/manuais-e-garantia/manuais.html" },
    { label: "Plano de revisões VW (10.000 km ou 6 meses) — car.blog.br", url: "https://www.car.blog.br/2016/09/vw-brasil-tem-novo-plano-de-revisoes.html" },
    { label: "Óleo VW 502.00 para motores EA111 — Bate-Papo Automotivo", url: "https://www.batepapoautomotivo.com.br/post/motores-volkswagen-ea111-principais-defeitos" },
    { label: "Itens e intervalos de manutenção do Gol — AutoPapo", url: "https://autopapo.com.br/noticia/carros-baratos-de-comprar-e-manter/" },
  ],
};

// ---------------------------------------------------------------------------
// Genéricos (qualquer outro veículo cadastrado)
// ---------------------------------------------------------------------------
const genericMoto: VehicleKB = {
  ...cb650r,
  id: "moto",
  name: "Motocicleta",
  warrantyYears: 3,
  warrantyText:
    "Plano geral de manutenção para motocicletas. Se a moto ainda estiver na garantia, siga as revisões do manual do fabricante na rede autorizada.",
  revisions: [],
  specs: [],
  problems: cb650r.problems.filter((p) => !p.title.includes("PGM-FI")),
  fuelAdvice: "Siga o manual: a maioria das motos de média e alta cilindrada usa só gasolina. Motos flex aceitam etanol.",
  sources: [],
};

const genericCar: VehicleKB = {
  ...golG6,
  id: "carro",
  name: "Automóvel",
  warrantyText:
    "Plano geral de manutenção para automóveis. Se o carro ainda estiver na garantia, siga as revisões do manual na rede autorizada.",
  specs: [],
  problems: golG6.problems.filter((p) => !p.title.includes("I-Motion")),
  sources: [],
};

export function knowledgeFor(v: Pick<Vehicle, "type" | "brand" | "model" | "year" | "version">): VehicleKB {
 const selecao=golSelecaoFor(v);
 if(selecao)return {...golG6,id:"vw-gol-selecao-"+selecao.code,name:selecao.name,
 specs:[
  {label:"Modelo",value:"Gol G6 Seleção · ano-modelo 2014 · hatch 4 portas e 5 lugares"},
  {label:"Código FIPE",value:selecao.code},
  {label:"Motor",value:"EA111 1.598 cm³ · 4 cilindros · 8 válvulas · injeção multiponto"},
  {label:"Potência",value:"101 cv (gasolina) / 104 cv (etanol) a 5.250 rpm"},
  {label:"Torque",value:"15,4 kgf·m (gasolina) / 15,6 kgf·m (etanol) a 2.500 rpm"},
  {label:"Câmbio",value:selecao.transmission},
  {label:"Tração",value:"Dianteira"},
  {label:"Combustível",value:"Gasolina e/ou etanol (Total Flex)"},
  {label:"Tanque",value:"55 litros"},
  {label:"Porta-malas",value:"285 litros"},
  {label:"Consumo de referência — gasolina",value:"10,7 km/L urbano · "+selecao.gasRoad+" km/L rodoviário"},
  {label:"Consumo de referência — etanol",value:"7,3 km/L urbano · "+selecao.ethanolRoad+" km/L rodoviário"},
  {label:"Comprimento / entre-eixos",value:"3,895 m / 2,465 m"},
  {label:"Distribuição",value:"Correia dentada"},
  {label:"Direção",value:"Hidráulica"},
  {label:"Peças, óleo e pneus",value:"Confirmar especificação no manual e pelo chassi"}
 ],
 problems:golG6.problems.filter(p=>selecao.code==="005364-3"||!p.title.includes("I-Motion")),
 warrantyText:"Garantia original encerrada. Plano orientativo: confirme intervalos e especificações no manual da versão.",
 sources:[{label:"Ficha técnica da versão (AutoPapo)",url:selecao.source},{label:"Manuais Volkswagen",url:"https://www.vw.com.br/pt/servicos-e-acessorios/servicos-e-produtos/manuais-e-garantia/manuais.html"},{label:"Consulta oficial FIPE",url:"https://veiculos.fipe.org.br/"}]};

  const s = `${v.brand} ${v.model}`.toLowerCase();
  if (v.type === "moto" && s.includes("650")) return cb650r;
  if (isGol2014(v)) return golG6;
  return v.type === "moto" ? genericMoto : genericCar;
}

/** A garantia está ativa? (pela data de compra ou, sem ela, pelo ano-modelo). */
export function warrantyStatus(v: Vehicle, kb: VehicleKB) {
  const start = v.purchase_date ? new Date(v.purchase_date) : new Date(v.year, 6, 1);
  const end = new Date(start);
  end.setFullYear(end.getFullYear() + kb.warrantyYears);
  const active = kb.revisions.length > 0 && end.getTime() > Date.now();
  return { active, start, end };
}
