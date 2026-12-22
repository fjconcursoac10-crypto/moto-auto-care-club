/** Agrupamento por semana (segunda a domingo), mês e ano, sempre sobre datas ISO locais. */
export type Period = "semana" | "mes" | "ano";
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const iso = (d: Date) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
const parts = (date: string) =>
  date.slice(0, 10).split("-").map(Number) as [number, number, number];

export function weekStart(date: string) {
  const [y, m, d] = parts(date);
  return iso(new Date(y, m - 1, d - ((new Date(y, m - 1, d).getDay() + 6) % 7)));
}

/** Semanas usam o prefixo "s:" para não se confundirem com um dia. */
export function periodKey(date: string, period: Period) {
  return period === "semana" ? "s:" + weekStart(date) : date.slice(0, period === "mes" ? 7 : 4);
}

/** Verdadeiro se a data pertence à chave (semana, dia, mês ou ano). */
export function inPeriod(date: string, key: string) {
  return key.startsWith("s:") ? "s:" + weekStart(date) === key : date.startsWith(key);
}

/** Últimas 12 semanas, últimos 12 meses ou todos os anos com registro (mínimo 3). */
export function periodKeys(period: Period, dates: string[], today: string) {
  const [y, m, d] = parts(today);
  if (period === "ano") {
    const first = Math.min(y - 2, ...dates.map((x) => Number(x.slice(0, 4))).filter(Boolean));
    return Array.from({ length: y - first + 1 }, (_, i) => String(first + i));
  }
  return Array.from({ length: 12 }, (_, i) =>
    periodKey(
      iso(
        period === "semana"
          ? new Date(y, m - 1, d - 7 * (11 - i))
          : new Date(y, m - 1 - (11 - i), 1),
      ),
      period,
    ),
  );
}

export function periodLabel(key: string, period: Period) {
  if (period === "semana") return key.slice(10, 12) + "/" + key.slice(7, 9);
  if (period === "mes") return MONTHS[Number(key.slice(5, 7)) - 1] + "/" + key.slice(2, 4);
  return key;
}
