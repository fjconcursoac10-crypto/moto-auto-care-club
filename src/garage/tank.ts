import type { Vehicle } from "./lib";
import {isGol2014,golSelecaoFor} from "./golSelecao";

export function tankSpec(v: Vehicle) {
  const model = v.model.toLowerCase().replace(/[^a-z0-9]/g, "");
  const honda = /honda/i.test(v.brand) && model === "cb650r" && Number(v.year) === 2024;
  const gol = isGol2014(v);
  const official = honda ? 15.4 : gol ? 55 : null;
  const custom = Number(v.fuel_tank);
  return { capacity: custom > 0 ? custom : official, reserve: honda ? 3.2 : null,
    source: honda ? "https://www.honda.com.br/pos-venda/motos/sites/customer_service_motos/files/manuais/MP%20CB%20650R%20%282024%29%20D2203-MAN-1312_WEB.pdf#page=135" : gol ? (golSelecaoFor(v)?.source??"https://www.vw.com.br/pt/servicos-e-acessorios/servicos-e-produtos/manuais-e-garantia/manuais.html") : null };
}

export function classifyFill(liters: number, capacity: number | null) {
  const percent = capacity && liters > 0 ? liters / capacity * 100 : null;
  const large = percent !== null && percent >= 95 && percent <= 105;
  return { percent, large, label: percent === null ? "Sem estimativa" : percent > 105 ? "Volume acima da capacidade" : large ? "Volume próximo de um tanque cheio" : "Volume parcial" };
}
