import { createFileRoute } from "@tanstack/react-router";
import { GarageApp } from "@/garage/App";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Garagem Pro" },
      { name: "description", content: "Controle profissional de manutenções, revisões, abastecimentos e gastos dos seus veículos, com gráficos em tempo real." },
      { property: "og:title", content: "Garagem Pro" },
      { property: "og:url", content: "https://acgaragempro.lovable.app/" },
      { property: "og:site_name", content: "Garagem Pro" },
      { property: "og:locale", content: "pt_BR" },
      { property: "og:image", content: "https://acgaragempro.lovable.app/icon-512.png?v=3" },
      { property: "og:image:width", content: "512" },
      { property: "og:image:height", content: "512" },
      { property: "og:image:alt", content: "Garagem Pro — gestão de veículos" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Garagem Pro" },
      { name: "twitter:description", content: "Seus veículos, manutenção e gastos em um só lugar." },
      { name: "twitter:image", content: "https://acgaragempro.lovable.app/icon-512.png?v=3" },
      { property: "og:description", content: "Seus veículos, manutenção e gastos em um só lugar." },
    ],
  }),
  component: GarageApp,
});
