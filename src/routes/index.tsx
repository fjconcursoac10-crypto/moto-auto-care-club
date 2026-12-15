import { createFileRoute } from "@tanstack/react-router";
import { GarageApp } from "@/garage/App";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Garagem Pro | Gestão automotiva gratuita — Feijó, Acre" },
      { name: "description", content: "Aplicativo gratuito de gestão automotiva desenvolvido em Feijó, Acre. Controle abastecimentos, manutenções, despesas e cotação FIPE." },
      { property: "og:title", content: "Garagem Pro — Seu veículo. Seu controle. 100% gratuito." },
      { property: "og:url", content: "https://acgaragempro.lovable.app/" },
      { property: "og:site_name", content: "Garagem Pro" },
      { property: "og:locale", content: "pt_BR" },
      { property: "og:image", content: "https://acgaragempro.lovable.app/brand/garagem-wide.webp?v=3" },
      { property: "og:image:width", content: "1672" },
      { property: "og:image:height", content: "941" },
      { property: "og:image:alt", content: "Garagem Pro — gestão de veículos" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Garagem Pro — Gestão automotiva gratuita" },
      { name: "twitter:description", content: "Feito em Feijó, Acre. Gerencie seus veículos, manutenção e gastos sem mensalidade." },
      { name: "twitter:image", content: "https://acgaragempro.lovable.app/brand/garagem-wide.webp?v=3" },
      { property: "og:description", content: "Feito em Feijó, Acre. Gerencie seus veículos, manutenção e gastos sem mensalidade." },
    ],
  }),
  component: GarageApp,
});
