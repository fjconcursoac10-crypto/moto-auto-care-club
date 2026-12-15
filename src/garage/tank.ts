import type { Vehicle } from "./lib";

export function tankSpec(v: Vehicle) {
  const model = v.model.toLowerCase().replace(/[^a-z0-9]/g, "");
  const honda = /honda/i.test(v.brand) && model === "cb650r" && Number(v.year) === 2024;
  const gol = /^(volkswagen|vw)$/i.test(v.brand.trim()) && /^gol(g6)?$/.test(model) && Number(v.year) === 2014;
  const official = honda ? 15.4 : gol ? 55 : null;
  const custom = Number(v.fuel_tank);
  return { capacity: custom > 0 ? custom : official, reserve: honda ? 3.2 : gol ? 8 : null,
    source: honda ? "https://www.honda.com.br/pos-venda/motos/sites/customer_service_motos/files/manuais/MP%20CB%20650R%20%282024%29%20D2203-MAN-1312_WEB.pdf#page=135" : gol ? "https://www.vw.com.br/idhub/content/dam/onehub_pkw/importers/br/literatura-de-bordo/manual-gol/my-2015_154-5b1-gol-66.pdf#page=188" : null };
}

export function classifyFill(liters: number, capacity: number | null) {
  const percent = capacity && liters > 0 ? liters / capacity * 100 : null;
  const large = percent !== null && percent >= 95 && percent <= 105;
  return { percent, large, label: percent === null ? "Sem estimativa" : percent > 105 ? "Volume acima da capacidade" : large ? "Volume próximo de um tanque cheio" : "Volume parcial" };
}
