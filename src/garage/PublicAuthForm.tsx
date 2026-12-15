import {useState,type FormEvent} from "react";
import {Eye,EyeOff,Loader2,CheckCircle2,Circle,Download} from "lucide-react";
import {toast} from "sonner";
import {supabase} from "@/integrations/supabase/client";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Logo,LogoMark,useInstallApp} from "./Brand";

function checks(p:string){return [{ok:/^[0-9]{8,32}$/.test(p),label:"8 a 32 dígitos numéricos (12 ou mais é melhor)"},{ok:new Set(p).size>=4,label:"Pelo menos 4 números diferentes"},{ok:!/(\d)\1{3}/.test(p)&&!/(012345|123456|234567|345678|456789|567890|987654|876543|765432|654321|543210)/.test(p)&&!/^(\d{1,4})\1+$/.test(p)&&p.length>0,label:"Sem sequências ou repetições fáceis"}];}
const field="h-11 border-zinc-700 bg-zinc-900 text-zinc-100";
export function PublicAuthForm({recovery=false,onRecovered}:{recovery?:boolean;onRecovered?:()=>void}){
 const [mode,setMode]=useState<"login"|"signup"|"forgot">("login");
 const [email,setEmail]=useState("");const [name,setName]=useState("");const [password,setPassword]=useState("");const [confirm,setConfirm]=useState("");const [show,setShow]=useState(false);const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");
 const {canInstall,install}=useInstallApp();
 const strong=checks(password);
 const valid=strong.every(x=>x.ok)&&confirm===password;
 const creating=mode==="signup"||recovery;
 const redirect=()=>window.location.origin+window.location.pathname;
 const switchMode=(m:typeof mode)=>{setMode(m);setPassword("");setConfirm("");setMessage("");setShow(false);};
 const submit=async(e:FormEvent)=>{e.preventDefault();if(busy)return;setMessage("");if(creating&&!valid){toast.error("Confira os requisitos e a confirmação da senha.");return;}if(mode==="signup"&&!recovery&&name.trim().length<2){toast.error("Informe seu nome.");return;}setBusy(true);try{
 if(recovery){const {error}=await supabase.auth.updateUser({password});if(error)throw error;await supabase.auth.signOut();onRecovered?.();toast.success("Senha alterada. Entre novamente.");return;}
 if(mode==="login"){const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});if(error)throw error;return;}
 if(mode==="forgot"){const {error}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:redirect()});if(error)throw error;setMessage("Se a conta estiver cadastrada, você receberá um link para redefinir a senha. Confira também o spam.");return;}
 const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{data:{full_name:name.trim()},emailRedirectTo:redirect()}});if(error)throw error;setPassword("");setConfirm("");if(!data.session){setMessage("Confira seu e-mail para confirmar o cadastro. Se já tiver conta, utilize Entrar ou Esqueci a senha.");}else{toast.success("Conta criada.");}
 }catch(e){const raw=e instanceof Error?e.message:String((e as {message?:string})?.message||"");toast.error(/invalid login/i.test(raw)?"E-mail ou senha incorretos.":/email not confirmed/i.test(raw)?"Confirme o e-mail antes de entrar.":/rate|too many/i.test(raw)?"Muitas tentativas. Aguarde e tente novamente.":/signup.*disabled/i.test(raw)?"Cadastro público ainda não está habilitado.": "Não foi possível concluir. Confira os dados e tente novamente.");}finally{setBusy(false);}};
 return <form onSubmit={submit} className="garage-in w-full max-w-sm space-y-4">
 <div className="lg:hidden"><Logo/></div><div className="hidden lg:block"><LogoMark size={52}/></div>
 {!recovery?<div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-card p-1"><button type="button" disabled={busy} onClick={()=>switchMode("login")} className={"rounded-lg py-2 text-sm "+(mode==="login"?"bg-amber-400 font-semibold text-black":"text-foreground")}>Entrar</button><button type="button" disabled={busy} onClick={()=>switchMode("signup")} className={"rounded-lg py-2 text-sm "+(mode==="signup"?"bg-amber-400 font-semibold text-black":"text-foreground")}>Criar conta</button></div>:null}
 <div><h1 className="font-display text-3xl font-bold text-white">{recovery?"Nova senha":mode==="signup"?"Crie sua garagem":mode==="forgot"?"Recuperar acesso":"Bem-vindo de volta"}</h1><p className="text-sm text-zinc-400">{recovery?"Escolha uma nova senha numérica.":mode==="signup"?"Cadastro gratuito de acesso à sua garagem pessoal.":mode==="forgot"?"Enviaremos instruções ao seu e-mail.":"Acesse seus veículos com segurança."}</p></div>
 {mode==="signup"&&!recovery?<label className="block space-y-1 text-xs">Nome completo<Input className={field} required minLength={2} maxLength={100} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label>:null}
 {!recovery?<label className="block space-y-1 text-xs">E-mail<Input className={field} required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="seu@email.com"/></label>:null}
 {mode!=="forgot"||recovery?<label className="block space-y-1 text-xs">Senha {creating?"numérica":""}<div className="relative"><Input className={field+" pr-10"} type={show?"text":"password"} inputMode={creating?"numeric":undefined} autoComplete={creating?"new-password":"current-password"} required maxLength={creating?32:undefined} value={password} onChange={e=>setPassword(creating?e.target.value.replace(/[^0-9]/g,""):e.target.value)}/><button type="button" aria-label={show?"Ocultar senha":"Mostrar senha"} onClick={()=>setShow(!show)} className="absolute right-3 top-3 text-zinc-400">{show?<EyeOff className="size-5"/>:<Eye className="size-5"/>}</button></div></label>:null}
 {creating?<><label className="block space-y-1 text-xs">Confirmar senha<Input className={field} required type={show?"text":"password"} inputMode="numeric" autoComplete="new-password" maxLength={32} value={confirm} onChange={e=>setConfirm(e.target.value.replace(/[^0-9]/g,""))}/></label><div aria-live="polite" className="rounded-xl border border-border bg-card p-3 space-y-1 text-xs"><strong>Verificador de senha</strong>{[...strong,{ok:password.length>0&&password===confirm,label:"As senhas coincidem"}].map(c=><div key={c.label} className={"flex gap-2 "+(c.ok?"text-emerald-600 dark:text-emerald-300":"text-muted-foreground")}>{c.ok?<CheckCircle2 className="size-4 shrink-0"/>:<Circle className="size-4 shrink-0"/>}{c.label}</div>)}<p className="text-muted-foreground">Evite datas de nascimento, telefone e números de documentos. Senhas somente numéricas são menos resistentes que senhas variadas.</p></div></>:null}
 {message?<p role="status" className="rounded-lg border border-border bg-card p-3 text-sm">{message}</p>:null}
 <Button type="submit" disabled={busy||(creating&&!valid)} className="h-11 w-full bg-amber-400 font-semibold text-black hover:bg-amber-300">{busy?<Loader2 className="size-5 animate-spin"/>:recovery?"Salvar nova senha":mode==="signup"?"Criar minha conta":mode==="forgot"?"Enviar link de recuperação":"Acessar garagem"}</Button>
 {!recovery?<button type="button" disabled={busy} onClick={()=>switchMode(mode==="forgot"?"login":"forgot")} className="block mx-auto text-xs text-amber-600 dark:text-amber-300 underline">{mode==="forgot"?"Voltar para entrar":"Esqueci minha senha"}</button>:null}
 {canInstall&&!recovery?<Button type="button" variant="outline" onClick={()=>void install()} className="w-full"><Download className="size-4"/> Instalar aplicativo</Button>:null}
 <p className="text-center text-xs text-zinc-400">Sua garagem é pessoal. Nunca compartilhe sua senha.</p>
 </form>;
}
