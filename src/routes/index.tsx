import { createFileRoute } from "@tanstack/react-router";
import { GarageApp } from "@/garage/App";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Garagem Pro — Manutenção e gastos de moto e carro" },
      { name: "description", content: "Controle profissional de manutenções, revisões, abastecimentos e gastos dos seus veículos, com gráficos em tempo real." },
      { property: "og:title", content: "Garagem Pro" },
      { property: "og:description", content: "Manutenção, revisões e gastos de moto e carro em tempo real." },
    ],
  }),
  component: GarageApp,
});
