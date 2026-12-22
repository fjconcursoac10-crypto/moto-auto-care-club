import { describe, expect, it } from "vitest";
import { timeSeries, type Fueling } from "@/garage/lib";
import { fillMetrics, periodSeries, vehicleSummary } from "@/garage/metrics";
import { inPeriod, periodKeys, weekStart } from "@/garage/periodos";

const fill = (
  id: string,
  date: string,
  km: number,
  liters: number,
  total: number,
  full = false,
): Fueling => ({
  id,
  vehicle_id: "v",
  date,
  km,
  liters,
  total,
  price_per_liter: total / liters,
  fuel_type: "gasolina_comum",
  full_tank: full,
  station: null,
  notes: null,
  created_at: date,
});

const rows = [
  fill("a", "2026-11-30", 1000, 10, 60),
  fill("b", "2026-12-10", 1250, 10, 60),
  fill("c", "2026-12-21", 1450, 10, 70),
];

describe("métricas por abastecimento", () => {
  it("mostra km entre um abastecimento e outro, com estimativa sem tanque cheio", () => {
    const [first, second] = fillMetrics(rows);
    expect(first).toMatchObject({ dist: null, kml: null });
    expect(second).toMatchObject({ dist: 250, days: 10, kml: 25, measured: false });
    expect(second!.costPerKm).toBeCloseTo(0.24);
  });
  it("usa o consumo medido entre tanques cheios", () => {
    const m = fillMetrics([
      fill("a", "2026-12-01", 0, 10, 60, true),
      fill("b", "2026-12-02", 100, 5, 30),
      fill("c", "2026-12-03", 300, 5, 30, true),
    ]);
    expect(m[2]).toMatchObject({ dist: 200, kml: 30, measured: true });
  });
  it("ignora distância de odômetro fora de ordem", () => {
    expect(
      fillMetrics([fill("a", "2026-12-01", 500, 10, 60), fill("b", "2026-12-02", 400, 10, 60)])[1]!
        .dist,
    ).toBeNull();
  });
  it("totaliza km, consumo e custo por km", () => {
    const s = vehicleSummary(rows, [], []);
    expect(s).toMatchObject({ km: 450, liters: 30, fuelCost: 190, kml: 22.5 });
    expect(s.costPerKm).toBeCloseTo(130 / 450);
  });
});

describe("períodos", () => {
  it("separa semana, mês e ano", () => {
    const week = periodSeries(rows, [], [], "semana", "2026-12-22").at(-1)!;
    expect(week).toMatchObject({ label: "21/12", km: 200, total: 70 });
    expect(periodSeries(rows, [], [], "mes", "2026-12-22").at(-1)).toMatchObject({
      label: "dez/26",
      km: 450,
      total: 130,
    });
    expect(periodSeries(rows, [], [], "ano", "2026-12-22").at(-1)).toMatchObject({
      label: "2026",
      km: 450,
      total: 190,
    });
  });
  it("trata a virada de ano e o fim de mês", () => {
    expect(weekStart("2027-01-03")).toBe("2026-12-28");
    expect(inPeriod("2027-01-01", "s:2026-12-28")).toBe(true);
    expect(periodKeys("mes", [], "2026-03-31").slice(-2)).toEqual(["2026-02", "2026-03"]);
  });
  it("agrupa gastos por semana no gráfico financeiro", () => {
    const series = timeSeries(
      [
        {
          date: "2026-12-22",
          vehicle_id: "v",
          kind: "combustivel",
          category: "x",
          label: "x",
          amount: 5,
        },
      ],
      "semana",
      new Date(2026, 11, 22),
    );
    expect(series.at(-1)).toMatchObject({ key: "s:2026-12-21", total: 5 });
  });
});
