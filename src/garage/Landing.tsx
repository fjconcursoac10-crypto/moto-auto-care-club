import { useState } from "react";
import { ArrowRight, BarChart3, Check, Fuel, Gauge, Moon, ShieldCheck, Smartphone, Sun, Wallet, Wrench } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { InstallAppButton, Logo } from "./Brand";
import { PublicAuthForm } from "./PublicAuthForm";

const features = [
  { icon: Fuel, title: "Abastecimentos", text: "Informe o km do painel e o valor. Veja quanto rodou desde o último abastecimento, o km por litro e o custo de cada km." },
  { icon: BarChart3, title: "Gráficos por período", text: "Gastos, quilometragem, litros e consumo comparados por semana, mês e ano." },
  { icon: Wrench, title: "Manutenção e revisões", text: "Histórico de peças e serviços, com alertas das próximas trocas e revisões." },
  { icon: Wallet, title: "Controle financeiro", text: "IPVA, seguro, licenciamento, lavagem e outras despesas somadas por veículo." },
  { icon: Gauge, title: "Cotação FIPE", text: "Consulte o valor de referência da versão do seu carro ou moto." },
  { icon: Smartphone, title: "No celular como aplicativo", text: "Instale pela tela inicial do Android ou iPhone, sem precisar de loja de aplicativos." },
];
const steps = [
  { title: "Crie sua conta", text: "Cadastro gratuito com e-mail e senha." },
  { title: "Cadastre o veículo", text: "Moto ou carro, com placa, ano e quilometragem atual." },
  { title: "Registre o dia a dia", text: "A cada abastecimento ou serviço, os indicadores se atualizam." },
];
const faq = [
  ["O Garagem Pro é pago?", "Não. O uso é gratuito e não há mensalidade."],
  ["Posso ter moto e carro na mesma conta?", "Sim. Cada veículo tem painel, histórico, gastos e gráficos independentes."],
  ["Preciso encher o tanque para calcular o consumo?", "O consumo medido exige tanque cheio em dois abastecimentos. Sem isso, o sistema mostra uma estimativa marcada com o sinal ≈."],
  ["Funciona no computador?", "Sim, no navegador do computador, tablet e celular."],
];

const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

export function Landing({ theme, onToggleTheme }: { theme: "light" | "dark"; onToggleTheme: () => void }) {
  const [auth, setAuth] = useState<"login" | "signup" | null>(null);
  return (
    <div className="gp-site">
      <header className="gp-top">
        <div className="gp-wrap">
          <Logo compact />
          <nav className="gp-nav" aria-label="Seções da página">
            <button type="button" onClick={() => go("recursos")}>Recursos</button>
            <button type="button" onClick={() => go("como-funciona")}>Como funciona</button>
            <button type="button" onClick={() => go("duvidas")}>Dúvidas</button>
          </nav>
          <div className="gp-actions">
            <button type="button" className="gp-icon" onClick={onToggleTheme} aria-label={theme === "dark" ? "Ativar modo claro" : "Ativar modo escuro"}>
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            <button type="button" className="gp-btn gp-ghost" onClick={() => setAuth("signup")}>Criar conta</button>
            <button type="button" className="gp-btn gp-primary" onClick={() => setAuth("login")}>Entrar</button>
          </div>
        </div>
      </header>
      <main>
        <section className="gp-wrap gp-hero">
          <div>
            <span className="gp-kicker">Gestão de motos e carros</span>
            <h1>Saiba quanto seu veículo roda, gasta e precisa.</h1>
            <p className="gp-lead">Abastecimentos, manutenções, despesas e revisões organizados em um só lugar, com números claros para cada veículo.</p>
            <div className="gp-cta-row">
              <button type="button" className="gp-btn gp-primary" onClick={() => setAuth("signup")}>Começar gratuitamente <ArrowRight className="size-4" aria-hidden="true" /></button>
              <button type="button" className="gp-btn gp-ghost" onClick={() => setAuth("login")}>Acessar minha garagem</button>
            </div>
            <div className="gp-proof">
              {["Sem mensalidade", "Moto e carro separados", "Funciona no celular"].map((t) => (
                <span key={t}><Check className="size-4" aria-hidden="true" />{t}</span>
              ))}
            </div>
          </div>
          <div>
            <div className="gp-shot">
              <img src="/brand/garagem-wide.webp?v=3" width={1672} height={941} alt="Carro e moto em uma garagem" fetchPriority="high" />
              <div className="gp-preview">
                <div><small>Rodados no trecho</small><strong>312 km</strong></div>
                <div><small>Consumo</small><strong>24,8 km/l</strong></div>
                <div><small>Custo por km</small><strong>R$ 0,27</strong></div>
              </div>
            </div>
            <p className="gp-note">Valores de exemplo.</p>
          </div>
        </section>

        <section id="recursos" className="gp-section gp-alt">
          <div className="gp-wrap">
            <header><span className="gp-kicker">Recursos</span><h2>Tudo que um dono de veículo precisa acompanhar</h2></header>
            <div className="gp-grid gp-features">
              {features.map((f) => (
                <article key={f.title} className="gp-card"><span className="gp-badge"><f.icon className="size-5" aria-hidden="true" /></span><h3>{f.title}</h3><p>{f.text}</p></article>
              ))}
            </div>
          </div>
        </section>

        <section id="como-funciona" className="gp-section">
          <div className="gp-wrap">
            <header><span className="gp-kicker">Como funciona</span><h2>Três passos para começar</h2></header>
            <div className="gp-grid">
              {steps.map((s, i) => (
                <article key={s.title} className="gp-card"><span className="gp-badge">{i + 1}</span><h3>{s.title}</h3><p>{s.text}</p></article>
              ))}
            </div>
          </div>
        </section>

        <section className="gp-section gp-alt">
          <div className="gp-wrap">
            <header><span className="gp-kicker">Painéis independentes</span><h2>Moto é moto, carro é carro</h2><p>Os lançamentos de um veículo nunca se misturam com os do outro.</p></header>
            <div className="gp-grid gp-duo">
              <article className="gp-card"><img src="/brand/cb650r-studio.webp" alt="Motocicleta esportiva" loading="lazy" /><div><h3>Painel da moto</h3><p>Consumo, tanque, corrente, pneus, óleo e revisões.</p></div></article>
              <article className="gp-card"><img src="/brand/gol-g6-studio.webp" alt="Carro hatch" loading="lazy" /><div><h3>Painel do carro</h3><p>Combustível flex, filtros, freios, documentos e revisões.</p></div></article>
            </div>
          </div>
        </section>

        <section id="duvidas" className="gp-section">
          <div className="gp-wrap">
            <header><span className="gp-kicker">Dúvidas</span><h2>Perguntas frequentes</h2></header>
            <div className="gp-faq">
              {faq.map(([q, a]) => (
                <details key={q} className="gp-card"><summary>{q}</summary><p>{a}</p></details>
              ))}
            </div>
          </div>
        </section>

        <section className="gp-section gp-alt gp-final">
          <div className="gp-wrap">
            <ShieldCheck className="mx-auto mb-3 size-8" aria-hidden="true" />
            <h2>Comece sua garagem hoje</h2>
            <div className="gp-cta-row">
              <button type="button" className="gp-btn gp-primary" onClick={() => setAuth("signup")}>Criar conta grátis</button>
              <InstallAppButton className="gp-btn gp-ghost" />
            </div>
          </div>
        </section>
      </main>
      <footer className="gp-foot">
        <div className="gp-wrap"><span>© {new Date().getFullYear()} Garagem Pro</span><span>Desenvolvido por Franc D'nis · Feijó, Acre · Brasil</span></div>
      </footer>

      <Dialog open={auth !== null} onOpenChange={(open) => { if (!open) setAuth(null); }}>
        <DialogContent className="max-h-[92dvh] w-[calc(100%-24px)] max-w-[420px] overflow-y-auto rounded-2xl border-border bg-card p-5 text-card-foreground sm:max-w-[420px]">
          <DialogTitle className="sr-only">Acesso à conta</DialogTitle>
          <DialogDescription className="sr-only">Entre ou crie sua conta no Garagem Pro.</DialogDescription>
          {auth ? <PublicAuthForm key={auth} initialMode={auth} /> : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
