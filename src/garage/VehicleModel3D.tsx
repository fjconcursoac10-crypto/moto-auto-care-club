import { useMemo, useRef, useState } from "react";
import { RotateCcw, RotateCw, ZoomIn, ZoomOut } from "lucide-react";

type Vec = [number, number, number];
type Face = { points: Vec[]; color: string };
const dark = "#171a20", tire = "#101217", metal = "#858d99", glass = "#33475b";
function mesh(type: "moto" | "carro", paint: string): Face[] {
  const faces: Face[] = [];
  const box = (x:number,y:number,z:number,w:number,h:number,d:number,c:string) => {
    const p: Vec[] = [[x-w/2,y-h/2,z-d/2],[x+w/2,y-h/2,z-d/2],[x+w/2,y+h/2,z-d/2],[x-w/2,y+h/2,z-d/2],[x-w/2,y-h/2,z+d/2],[x+w/2,y-h/2,z+d/2],[x+w/2,y+h/2,z+d/2],[x-w/2,y+h/2,z+d/2]];
    [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]].forEach(f=>faces.push({points:f.map(i=>p[i]!),color:c}));
  };
  const ellipsoid = (x:number,y:number,z:number,rx:number,ry:number,rz:number,c:string) => {
    const p=(i:number,j:number):Vec=>{const a=i*Math.PI/10,b=j*Math.PI/10;return [x+rx*Math.sin(a)*Math.cos(b),y+ry*Math.cos(a),z+rz*Math.sin(a)*Math.sin(b)];};
    for(let i=0;i<10;i++)for(let j=0;j<20;j++)faces.push({points:[p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1)],color:c});
  };
  const wheel=(x:number,y:number,z:number,r:number,w:number)=>{
    const p=(i:number,rr:number,zz:number):Vec=>[x+rr*Math.cos(i*Math.PI/12),y+rr*Math.sin(i*Math.PI/12),zz];
    for(let i=0;i<24;i++){
      faces.push({points:[p(i,r,z-w/2),p(i+1,r,z-w/2),p(i+1,r,z+w/2),p(i,r,z+w/2)],color:tire});
      for(const side of [-1,1]){
        const zz=z+side*w/2;
        faces.push({points:[p(i,r,zz),p(i+1,r,zz),p(i+1,r*.72,zz),p(i,r*.72,zz)],color:dark});
        faces.push({points:[p(i,r*.72,zz),p(i+1,r*.72,zz),p(i+1,r*.63,zz),p(i,r*.63,zz)],color:metal});
        if(i%3===0)faces.push({points:[[x,y,zz],p(i,r*.65,zz),p(i+1,r*.65,zz)],color:metal});
      }
    }
    ellipsoid(x,y,z,r*.16,r*.16,w*.65,metal);
  };
  const beam=(a:Vec,b:Vec,r:number,c:string)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;
    const px=-dy/l*r,py=dx/l*r;
    const v:Vec[]=[[a[0]+px,a[1]+py,a[2]-r],[a[0]-px,a[1]-py,a[2]-r],[b[0]-px,b[1]-py,b[2]-r],[b[0]+px,b[1]+py,b[2]-r],[a[0]+px,a[1]+py,a[2]+r],[a[0]-px,a[1]-py,a[2]+r],[b[0]-px,b[1]-py,b[2]+r],[b[0]+px,b[1]+py,b[2]+r]];
    [[0,1,2,3],[4,7,6,5],[0,4,5,1],[3,2,6,7],[0,3,7,4],[1,5,6,2]].forEach(f=>faces.push({points:f.map(i=>v[i]!),color:c}));
  };
  if(type==="moto"){
    wheel(-1.04,.46,0,.46,.22);wheel(1.04,.46,0,.46,.16);
    for(const z of [-.13,.13]){
      beam([-.98,.48,z],[-.3,.89,z],.05,metal);
      beam([-.42,1.05,z],[.65,1.39,z],.06,dark);
      beam([.65,1.39,z],[1.04,.46,z],.055,metal);
      beam([-.42,1.05,z],[.18,.62,z],.045,dark);
    }
    box(.04,.76,0,.58,.45,.52,metal);
    for(let i=0;i<4;i++)box(.18,.95,-.21+i*.14,.22,.28,.105,dark);
    ellipsoid(.18,1.24,0,.53,.27,.34,paint);
    ellipsoid(-.62,1.18,0,.46,.095,.24,dark);
    ellipsoid(-.96,1.1,0,.28,.12,.19,paint);
    ellipsoid(.86,1.32,0,.13,.19,.19,metal);
    ellipsoid(.96,1.32,0,.035,.14,.14,"#daeaf3");
    beam([.58,1.44,0],[.46,1.64,0],.05,metal);
    box(.46,1.64,0,.07,.07,.78,dark);
    for(const z of [-.39,.39]){beam([.46,1.64,z],[.40,1.84,z],.025,metal);ellipsoid(.4,1.84,z,.12,.055,.10,dark);}
    beam([.21,.78,.23],[.43,.34,.23],.04,metal);beam([.43,.34,.23],[-.58,.34,.23],.05,metal);
    ellipsoid(-.63,.4,.25,.35,.09,.10,metal);
  }else{
    for(const x of [-1.13,1.13])for(const z of [-.75,.75])wheel(x,.36,z,.36,.22);
    box(0,.57,0,3.35,.42,1.45,paint);
    ellipsoid(.1,.78,0,1.75,.32,.78,paint);
    box(.93,.93,0,1.22,.20,1.42,paint);
    // tapered hatchback cabin, with separate glazed panels
    const l:Vec[]=[[-1.12,.91,-.68],[-.84,1.51,-.52],[.38,1.51,-.52],[.94,.91,-.68]];
    const r=l.map(p=>[p[0],p[1],-p[2]] as Vec);
    faces.push({points:l,color:glass},{points:r,color:glass},{points:[l[1]!,r[1]!,r[2]!,l[2]!],color:paint},{points:[l[2]!,r[2]!,r[3]!,l[3]!],color:glass},{points:[l[0]!,r[0]!,r[1]!,l[1]!],color:glass});
    for(const z of [-.57,.57])beam([-.18,.92,z],[-.2,1.51,z],.035,paint);
    box(1.66,.51,0,.09,.25,1.38,dark);box(-1.66,.51,0,.09,.22,1.38,dark);
    for(const z of [-.49,.49]){box(1.67,.83,z,.06,.14,.38,"#eef3f8");box(-1.67,.82,z,.06,.20,.28,"#d81b35");}
    box(1.69,.72,0,.04,.11,.48,metal);
    for(const z of [-.77,.77])box(.51,1.12,z,.18,.13,.16,paint);
  }
  return faces;
}
function shade(hex:string, factor:number){
  const n=/^#[0-9a-f]{6}$/i.test(hex)?parseInt(hex.slice(1),16):0x888888;
  return "rgb("+[n>>16&255,n>>8&255,n&255].map(v=>Math.round(Math.min(255,v*factor))).join(",")+")";
}
export function VehicleModel3D({type,color}:{type:"moto"|"carro";color:string}){
  const faces=useMemo(()=>mesh(type,color),[type,color]);
  const [yaw,setYaw]=useState(-.55),[pitch,setPitch]=useState(.24),[zoom,setZoom]=useState(1);
  const drag=useRef<{x:number;y:number}|null>(null);
  const project=([x,y,z]:Vec):Vec=>{
    const xx=x*Math.cos(yaw)+z*Math.sin(yaw),zz=-x*Math.sin(yaw)+z*Math.cos(yaw);
    const yy=y-.85;
    return [xx,yy*Math.cos(pitch)-zz*Math.sin(pitch),yy*Math.sin(pitch)+zz*Math.cos(pitch)];
  };
  const projected=faces.map(f=>{
    const p=f.points.map(project),a=p[0]!,b=p[1]!,c=p[2]!;
    const u=b.map((v,i)=>v-a[i]!),v=c.map((n,i)=>n-a[i]!);
    const nx=u[1]!*v[2]!-u[2]!*v[1]!,ny=u[2]!*v[0]!-u[0]!*v[2]!,nz=u[0]!*v[1]!-u[1]!*v[0]!;
    const len=Math.hypot(nx,ny,nz)||1;
    return {p,depth:p.reduce((s,q)=>s+q[2],0)/p.length,fill:shade(f.color,.52+.48*Math.abs((nx*.3+ny*.75+nz*.58)/len))};
  }).sort((a,b)=>a.depth-b.depth);
  const scale=(type==="moto"?92:70)*zoom;
  const control="rounded-md border border-white/15 bg-zinc-900 p-1.5 text-zinc-100 hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-amber-400";
  return <div className="relative flex h-full w-full flex-col">
    <svg viewBox="0 0 340 205" role="img" aria-label="Modelo tridimensional aproximado do veículo" className="min-h-0 flex-1 w-full cursor-grab touch-none active:cursor-grabbing" onPointerDown={e=>{drag.current={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);}} onPointerMove={e=>{if(!drag.current)return;const dx=e.clientX-drag.current.x,dy=e.clientY-drag.current.y;drag.current={x:e.clientX,y:e.clientY};setYaw(a=>a+dx*.012);setPitch(a=>Math.max(-.5,Math.min(1.1,a+dy*.008)));}} onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}} onLostPointerCapture={()=>{drag.current=null;}}>
      <ellipse cx="170" cy="169" rx="125" ry="15" fill="#000" opacity=".45"/>
      {projected.map((f,i)=><polygon key={i} points={f.p.map(p=>[170+p[0]*scale,105-p[1]*scale].join(",")).join(" ")} fill={f.fill} stroke={f.fill} strokeWidth=".45"/>)}
    </svg>
    <div className="flex items-center justify-between gap-1 px-1 text-[10px] text-zinc-300"><span>3D ilustrativo · arraste</span><div className="flex gap-1">
      <button type="button" aria-label="Girar à esquerda" className={control} onClick={()=>setYaw(a=>a-.35)}><RotateCcw className="size-3.5"/></button>
      <button type="button" aria-label="Girar à direita" className={control} onClick={()=>setYaw(a=>a+.35)}><RotateCw className="size-3.5"/></button>
      <button type="button" aria-label="Diminuir zoom" className={control} onClick={()=>setZoom(a=>Math.max(.65,a-.15))}><ZoomOut className="size-3.5"/></button>
      <button type="button" aria-label="Aumentar zoom" className={control} onClick={()=>setZoom(a=>Math.min(1.5,a+.15))}><ZoomIn className="size-3.5"/></button>
    </div></div>
  </div>;
}
