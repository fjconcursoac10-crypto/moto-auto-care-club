import { Pager, usePages } from "./Pager";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Ban, CheckCircle2, Clock, Copy, KeyRound, Pencil, Plus, RefreshCw, Search, Shield, Trash2, UserPlus, Users, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, num } from "./lib";
import { Empty, Kpi, Panel, Seg } from "./Charts";
import { Field, NativeSelect } from "./Forms";

interface AdminUser {
  id: string;
  email: string;
  full_name: string | null;
  role: "admin" | "user";
  is_test: boolean;
  active: boolean;
  expires_at: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  vehicles: number;
}

const DURATIONS = [
  { value: "none", label: "Sem limite" },
  { value: "1", label: "1 dia" },
  { value: "3", label: "3 dias" },
  { value: "7", label: "7 dias" },
  { value: "15", label: "15 dias" },
  { value: "30", label: "30 dias" },
  { value: "90", label: "90 dias" },
  { value: "180", label: "6 meses" },
  { value: "365", label: "1 ano" },
  { value: "custom", label: "Data personalizada" },
];

const genPassword = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const arr = new Uint32Array(10);
  crypto.getRandomValues(arr);
  return Array.from(arr, (n) => chars[n % chars.length]).join("");
};

const expiryFrom = (dur: string, custom: string): string | null => {
  if (dur === "none") return null;
  if (dur === "custom") return custom ? new Date(`${custom}T23:59:59`).toISOString() : null;
  const d = new Date();
  d.setDate(d.getDate() + Number(dur));
  return d.toISOString();
};

const status = (u: AdminUser) => {
  if (!u.active) return { label: "Bloqueado", cls: "bg-red-500/15 text-red-300" };
  if (u.expires_at && new Date(u.expires_at) < new Date()) return { label: "Expirado", cls: "bg-zinc-500/20 text-zinc-300" };
  if (u.is_test) return { label: "Teste", cls: "bg-sky-500/15 text-sky-300" };
  return { label: "Ativo", cls: "bg-emerald-500/15 text-emerald-300" };
};

const remaining = (iso: string | null) => {
  if (!iso) return "sem limite";
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "expirou";
  const days = Math.floor(ms / 86400000);
  const hours = Math.floor((ms % 86400000) / 3600000);
  return days > 0 ? `${days} dia(s) restantes` : `${hours} h restantes`;
};

export function AdminPanel({ selfId }: { selfId: string }) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"todos" | "ativos" | "teste" | "expirados" | "bloqueados">("todos");
  const [createOpen, setCreateOpen] = useState(false);
  const [edit, setEdit] = useState<AdminUser | null>(null);
  const [pwd, setPwd] = useState<AdminUser | null>(null);
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_list_users");
    setLoading(false);
    if (error) { toast.error(errMsg(error)); return; }
    setUsers((data ?? []) as AdminUser[]);
  }, []);

  useEffect(() => {
    void load();
    const ch = supabase
      .channel("admin-profiles")
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, () => void load())
      .subscribe();
    const t = setInterval(() => void load(), 60000);
    return () => {
      clearInterval(t);
      void supabase.removeChannel(ch);
    };
  }, [load]);

  const stats = useMemo(() => {
    const now = new Date();
    return {
      total: users.length,
      ativos: users.filter((u) => u.active && (!u.expires_at || new Date(u.expires_at) > now)).length,
      teste: users.filter((u) => u.is_test).length,
      expirados: users.filter((u) => u.expires_at && new Date(u.expires_at) <= now).length,
      bloqueados: users.filter((u) => !u.active).length,
    };
  }, [users]);

  const list = users.filter((u) => {
    const s = status(u).label;
    const okF =
      filter === "todos" ||
      (filter === "ativos" && (s === "Ativo" || s === "Teste")) ||
      (filter === "teste" && u.is_test) ||
      (filter === "expirados" && s === "Expirado") ||
      (filter === "bloqueados" && s === "Bloqueado");
    return okF && `${u.full_name ?? ""} ${u.email}`.toLowerCase().includes(q.toLowerCase());
  });

  const pages = usePages(list, 5);
  const update = async (u: AdminUser, patch: Partial<AdminUser>) => {
    const n = { ...u, ...patch };
    const { error } = await supabase.rpc("admin_update_user", {
      p_id: u.id,
      p_name: n.full_name ?? "",
      p_role: n.role,
      p_active: n.active,
      p_expires_at: n.expires_at,
      p_is_test: n.is_test,
    });
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Usuário atualizado");
    void load();
  };

  const extend = (u: AdminUser, days: number) => {
    const base = u.expires_at && new Date(u.expires_at) > new Date() ? new Date(u.expires_at) : new Date();
    base.setDate(base.getDate() + days);
    void update(u, { expires_at: base.toISOString() });
  };

  const del = async (u: AdminUser) => {
    if (!window.confirm(`Excluir ${u.email}? Todos os veículos e lançamentos dessa conta serão apagados. Essa ação não pode ser desfeita.`)) return;
    const { error } = await supabase.rpc("admin_delete_user", { p_id: u.id });
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Usuário excluído");
    void load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-amber-400">
            <Shield className="h-4 w-4" /> Administração geral
          </div>
          <h1 className="font-display text-3xl font-bold text-white">Usuários e acessos</h1>
          <p className="text-sm text-zinc-400">Crie contas, senhas, contas de teste e controle o tempo de acesso de cada usuário.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => void load()} className="bg-zinc-800 text-zinc-100 hover:bg-zinc-700">
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button onClick={() => setCreateOpen(true)} className="bg-amber-500 font-semibold text-black hover:bg-amber-400">
            <UserPlus className="mr-1.5 h-4 w-4" /> Novo usuário
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label="Usuários" value={num(stats.total)} icon={<Users className="h-3.5 w-3.5" />} />
        <Kpi label="Com acesso" value={num(stats.ativos)} accent="#22c55e" icon={<CheckCircle2 className="h-3.5 w-3.5" />} />
        <Kpi label="Contas de teste" value={num(stats.teste)} accent="#38bdf8" icon={<Wand2 className="h-3.5 w-3.5" />} />
        <Kpi label="Expirados" value={num(stats.expirados)} accent="#a1a1aa" icon={<Clock className="h-3.5 w-3.5" />} />
        <Kpi label="Bloqueados" value={num(stats.bloqueados)} accent="#ef4444" icon={<Ban className="h-3.5 w-3.5" />} />
      </div>

      <Panel
        title="Contas"
        right={
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-zinc-500" />
              <Input value={q} onChange={(e) => { setQ(e.target.value); pages.setPage(0); }} placeholder="Buscar nome ou e-mail" className="w-56 border-zinc-700 bg-zinc-900 pl-8 text-zinc-100" />
            </div>
            <Seg
              value={filter}
              onChange={(value) => { setFilter(value); pages.setPage(0); }}
              options={[
                { value: "todos", label: "Todos" },
                { value: "ativos", label: "Ativos" },
                { value: "teste", label: "Teste" },
                { value: "expirados", label: "Expirados" },
                { value: "bloqueados", label: "Bloqueados" },
              ]}
            />
          </div>
        }
      >
        {loading ? (
          <Empty text="Carregando..." />
        ) : list.length === 0 ? (
          <Empty text="Nenhum usuário encontrado." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead>
                <tr className="border-b border-zinc-800 text-left text-[11px] uppercase tracking-widest text-zinc-500">
                  <th className="py-2 pr-3">Usuário</th>
                  <th className="pr-3">Perfil</th>
                  <th className="pr-3">Status</th>
                  <th className="pr-3">Validade</th>
                  <th className="pr-3">Último acesso</th>
                  <th className="pr-3 text-center">Veículos</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {pages.items.map((u) => {
                  const st = status(u);
                  const self = u.id === selfId;
                  return (
                    <tr key={u.id} className="border-b border-zinc-900 text-zinc-200 hover:bg-white/[0.02]">
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-amber-500 to-red-600 font-display font-bold text-black">
                            {(u.full_name || u.email).slice(0, 1).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-medium">
                              {u.full_name || "—"} {self ? <span className="text-xs text-amber-400">(você)</span> : null}
                            </div>
                            <div className="text-xs text-zinc-500">{u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="pr-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs ${u.role === "admin" ? "bg-amber-500/15 text-amber-300" : "bg-zinc-800 text-zinc-300"}`}>
                          {u.role === "admin" ? "Administrador" : "Usuário"}
                        </span>
                      </td>
                      <td className="pr-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs ${st.cls}`}>{st.label}</span>
                      </td>
                      <td className="pr-3">
                        <div>{u.expires_at ? new Date(u.expires_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "Sem limite"}</div>
                        <div className="text-xs text-zinc-500">{remaining(u.expires_at)}</div>
                      </td>
                      <td className="pr-3 text-zinc-400">{u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "nunca"}</td>
                      <td className="pr-3 text-center">{u.vehicles}</td>
                      <td className="whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-0.5">
                          <button title="+7 dias" onClick={() => extend(u, 7)} className="rounded px-1.5 py-1 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100">
                            +7d
                          </button>
                          <button title="+30 dias" onClick={() => extend(u, 30)} className="rounded px-1.5 py-1 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100">
                            +30d
                          </button>
                          <button title="Editar" onClick={() => setEdit(u)} className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button title="Redefinir senha" onClick={() => setPwd(u)} className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100">
                            <KeyRound className="h-3.5 w-3.5" />
                          </button>
                          {!self ? (
                            <>
                              <button
                                title={u.active ? "Bloquear" : "Desbloquear"}
                                onClick={() => void update(u, { active: !u.active })}
                                className={`rounded p-1.5 hover:bg-zinc-800 ${u.active ? "text-zinc-400 hover:text-red-300" : "text-emerald-400"}`}
                              >
                                {u.active ? <Ban className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                              </button>
                              <button title="Excluir" onClick={() => void del(u)} className="rounded p-1.5 text-zinc-400 hover:bg-red-500/10 hover:text-red-300">
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pager {...pages} />
      </Panel>

      <CreateUserDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={(c) => {
          setCreated(c);
          void load();
        }}
      />
      <EditUserDialog user={edit} onClose={() => setEdit(null)} onSave={(u, p) => void update(u, p).then(() => setEdit(null))} selfId={selfId} />
      <PasswordDialog user={pwd} onClose={() => setPwd(null)} />
      <Dialog open={!!created} onOpenChange={(o) => !o && setCreated(null)}>
        <DialogContent className="border-zinc-700 bg-zinc-950 text-zinc-100">
          <DialogHeader className="border-b border-white/10 pb-3 pr-8 text-left">
            <DialogTitle className="font-display text-2xl">Usuário criado</DialogTitle>
            <DialogDescription className="text-zinc-400">Envie estes dados de acesso ao usuário. A senha não será mostrada de novo.</DialogDescription>
          </DialogHeader>
          {created ? (
            <div className="space-y-2 rounded-xl border border-zinc-800 bg-black/40 p-4 font-mono text-sm">
              <div>E-mail: {created.email}</div>
              <div>Senha: {created.password}</div>
            </div>
          ) : null}
          <DialogFooter className="border-t border-white/10 pt-3">
            <Button
              onClick={() => {
                if (created) void navigator.clipboard.writeText(`Acesso Garagem Pro\nE-mail: ${created.email}\nSenha: ${created.password}\nLink: ${window.location.origin}`);
                toast.success("Copiado");
              }}
              className="bg-amber-500 text-black hover:bg-amber-400"
            >
              <Copy className="mr-1.5 h-4 w-4" /> Copiar acesso
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const inputCls = "border-zinc-700 bg-zinc-900 text-zinc-100";

function CreateUserDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: (c: { email: string; password: string }) => void }) {
  const [f, setF] = useState({ name: "", email: "", password: "", role: "user", isTest: false, dur: "none", custom: "" });
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (open) setF({ name: "", email: "", password: genPassword(), role: "user", isTest: false, dur: "none", custom: "" });
  }, [open]);
  const submit = async () => {
    if (!f.email.includes("@")) { toast.error("E-mail inválido."); return; }
    if (f.password.length < 6) { toast.error("A senha precisa ter pelo menos 6 caracteres."); return; }
    setSaving(true);
    const { error } = await supabase.rpc("admin_create_user", {
      p_email: f.email.trim(),
      p_password: f.password,
      p_name: f.name.trim() || f.email.split("@")[0],
      p_role: f.role,
      p_expires_at: expiryFrom(f.dur, f.custom),
      p_is_test: f.isTest,
    });
    setSaving(false);
    if (error) { toast.error(errMsg(error)); return; }
    onOpenChange(false);
    onCreated({ email: f.email.trim(), password: f.password });
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-zinc-700 bg-zinc-950 text-zinc-100 sm:max-w-2xl">
        <DialogHeader className="border-b border-white/10 pb-3 pr-8 text-left">
          <DialogTitle className="font-display text-2xl">Novo usuário</DialogTitle>
          <DialogDescription className="text-zinc-400">A conta já nasce confirmada e pronta para entrar.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Nome">
            <Input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="E-mail">
            <Input className={inputCls} type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          </Field>
          <Field label="Senha" className="col-span-full" hint="Mínimo de 6 caracteres">
            <div className="flex gap-2">
              <Input className={`${inputCls} font-mono`} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
              <Button type="button" variant="secondary" onClick={() => setF({ ...f, password: genPassword() })} className="bg-zinc-800 text-zinc-100 hover:bg-zinc-700" title="Gerar senha">
                <Wand2 className="h-4 w-4" />
              </Button>
            </div>
          </Field>
          <Field label="Perfil">
            <NativeSelect value={f.role} onChange={(v) => setF({ ...f, role: v })} options={[{ value: "user", label: "Usuário" }, { value: "admin", label: "Administrador" }]} />
          </Field>
          <Field label="Tempo de acesso">
            <NativeSelect value={f.dur} onChange={(v) => setF({ ...f, dur: v })} options={DURATIONS} />
          </Field>
          {f.dur === "custom" ? (
            <Field label="Acesso até" className="col-span-full">
              <Input className={inputCls} type="date" value={f.custom} onChange={(e) => setF({ ...f, custom: e.target.value })} />
            </Field>
          ) : null}
          <div className="col-span-full flex items-center justify-between rounded-xl border border-sky-500/30 bg-sky-500/5 px-4 py-3">
            <div>
              <div className="text-sm font-medium text-sky-200">Conta de teste</div>
              <div className="text-xs text-zinc-400">Marca a conta como teste (sugere 7 dias de acesso)</div>
            </div>
            <Switch checked={f.isTest} onCheckedChange={(c) => setF({ ...f, isTest: c, dur: c && f.dur === "none" ? "7" : f.dur })} />
          </div>
        </div>
        <DialogFooter className="border-t border-white/10 pt-3">
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="text-zinc-300 hover:bg-zinc-800">
            Cancelar
          </Button>
          <Button disabled={saving} onClick={() => void submit()} className="bg-amber-500 font-semibold text-black hover:bg-amber-400">
            <Plus className="mr-1.5 h-4 w-4" /> {saving ? "Criando..." : "Criar usuário"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditUserDialog({ user, onClose, onSave, selfId }: { user: AdminUser | null; onClose: () => void; onSave: (u: AdminUser, p: Partial<AdminUser>) => void; selfId: string }) {
  const [f, setF] = useState({ name: "", role: "user", isTest: false, active: true, dur: "keep", custom: "" });
  useEffect(() => {
    if (user) setF({ name: user.full_name ?? "", role: user.role, isTest: user.is_test, active: user.active, dur: "keep", custom: user.expires_at ? user.expires_at.slice(0, 10) : "" });
  }, [user]);
  if (!user) return null;
  const self = user.id === selfId;
  return (
    <Dialog open={!!user} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="border-zinc-700 bg-zinc-950 text-zinc-100 sm:max-w-2xl">
        <DialogHeader className="border-b border-white/10 pb-3 pr-8 text-left">
          <DialogTitle className="font-display text-2xl">Editar usuário</DialogTitle>
          <DialogDescription className="text-zinc-400">{user.email}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nome" className="col-span-full">
            <Input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="Perfil">
            <NativeSelect value={f.role} onChange={(v) => setF({ ...f, role: v })} options={[{ value: "user", label: "Usuário" }, { value: "admin", label: "Administrador" }]} />
          </Field>
          <Field label="Validade">
            <NativeSelect value={f.dur} onChange={(v) => setF({ ...f, dur: v })} options={[{ value: "keep", label: "Manter atual" }, ...DURATIONS]} />
          </Field>
          {f.dur === "custom" ? (
            <Field label="Acesso até" className="col-span-full">
              <Input className={inputCls} type="date" value={f.custom} onChange={(e) => setF({ ...f, custom: e.target.value })} />
            </Field>
          ) : null}
          <label className="flex items-center justify-between rounded-lg border border-zinc-800 px-3 py-2 text-sm">
            Conta de teste <Switch checked={f.isTest} onCheckedChange={(c) => setF({ ...f, isTest: c })} />
          </label>
          <label className="flex items-center justify-between rounded-lg border border-zinc-800 px-3 py-2 text-sm">
            Acesso ativo <Switch checked={f.active} disabled={self} onCheckedChange={(c) => setF({ ...f, active: c })} />
          </label>
        </div>
        <DialogFooter className="border-t border-white/10 pt-3">
          <Button variant="ghost" onClick={onClose} className="text-zinc-300 hover:bg-zinc-800">
            Cancelar
          </Button>
          <Button
            onClick={() =>
              onSave(user, {
                full_name: f.name,
                role: f.role as AdminUser["role"],
                is_test: f.isTest,
                active: f.active,
                expires_at: f.dur === "keep" ? user.expires_at : expiryFrom(f.dur, f.custom),
              })
            }
            className="bg-amber-500 font-semibold text-black hover:bg-amber-400"
          >
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PasswordDialog({ user, onClose }: { user: AdminUser | null; onClose: () => void }) {
  const [p, setP] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (user) setP(genPassword());
  }, [user]);
  if (!user) return null;
  const save = async () => {
    if (p.length < 6) { toast.error("A senha precisa ter pelo menos 6 caracteres."); return; }
    setSaving(true);
    const { error } = await supabase.rpc("admin_set_password", { p_id: user.id, p_password: p });
    setSaving(false);
    if (error) { toast.error(errMsg(error)); return; }
    void navigator.clipboard?.writeText(p).catch(() => undefined);
    toast.success("Senha redefinida", { description: "A nova senha foi copiada para a área de transferência." });
    onClose();
  };
  return (
    <Dialog open={!!user} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="border-zinc-700 bg-zinc-950 text-zinc-100 sm:max-w-md">
        <DialogHeader className="border-b border-white/10 pb-3 pr-8 text-left">
          <DialogTitle className="font-display text-2xl">Redefinir senha</DialogTitle>
          <DialogDescription className="text-zinc-400">{user.email}</DialogDescription>
        </DialogHeader>
        <Field label="Nova senha">
          <div className="flex gap-2">
            <Input className={`${inputCls} font-mono`} value={p} onChange={(e) => setP(e.target.value)} />
            <Button type="button" variant="secondary" onClick={() => setP(genPassword())} className="bg-zinc-800 text-zinc-100 hover:bg-zinc-700">
              <Wand2 className="h-4 w-4" />
            </Button>
          </div>
        </Field>
        <DialogFooter className="border-t border-white/10 pt-3">
          <Button variant="ghost" onClick={onClose} className="text-zinc-300 hover:bg-zinc-800">
            Cancelar
          </Button>
          <Button disabled={saving} onClick={() => void save()} className="bg-amber-500 font-semibold text-black hover:bg-amber-400">
            Salvar senha
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
