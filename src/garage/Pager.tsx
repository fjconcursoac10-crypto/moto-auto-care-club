import { useState } from "react";

export function usePages<T>(items: T[], size = 5) {
  const [requested, setPage] = useState(0);
  const count = Math.max(1, Math.ceil(items.length / size));
  const page = Math.min(requested, count - 1);
  return { items: items.slice(page * size, (page + 1) * size), page, count, total: items.length, size, setPage };
}
export function Pager({page,count,total,size,setPage}: {page:number;count:number;total:number;size:number;setPage:(n:number)=>void}) {
  if(count <= 1) return null;
  const cls = "min-h-9 rounded-lg border border-white/10 bg-zinc-900 px-3 text-sm text-zinc-100 hover:bg-zinc-800 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-amber-400";
  return <nav aria-label="Paginação" className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
    <span className="text-xs text-zinc-300" aria-live="polite">{page*size+1}–{Math.min((page+1)*size,total)} de {total}</span>
    <div className="flex items-center gap-2">
      <button type="button" className={cls} disabled={page===0} onClick={()=>setPage(page-1)}>Anterior</button>
      <span className="text-xs tabular-nums text-zinc-300">{page+1}/{count}</span>
      <button type="button" className={cls} disabled={page>=count-1} onClick={()=>setPage(page+1)}>Próxima</button>
    </div>
  </nav>;
}
