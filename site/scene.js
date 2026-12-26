// loads geometry on demand and assembles item scenes
(function(){
window.Studio=async function(canvas,o){const S=DRG3D(canvas,o);if(!S)return null;const b=o?.base||'3d/';
 const js=async f=>{const r=await fetch(b+f);if(!r.ok)throw Error('missing model file');return r.json()},bin=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
 const inf=async u=>new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
 // o.from: a provider that reads the player's own game file (game/models.js); without it, the prepared files in 3d/ are used
 let I,need,ready=async()=>{},picture,ink=async n=>I.tats[n];
 if(o?.from){const L=o.from;I=L.I;L.attach(S);need=async i=>{const m=await L.need(i);if(!S.has(i))S.addRaw(i,m.h,m.V,m.idx)};ready=l=>Promise.all([...new Set(l)].filter(i=>i>=0).map(L.mat));const done={};picture=i=>done[i]??=L.pic(i).then(t=>S.setBC(i,t)).catch(e=>{delete done[i];throw e});ink=L.tat}
 else{const[I_,Z]=await Promise.all([js('index.json'),js('mats.json')]),packs={},pics={};I=I_;
 // the shaders, and for each one a table of constants with a row per material (stored as changes from row to row)
 const src=JSON.parse(new TextDecoder().decode(await inf(bin(Z.src)))),raw=await inf(bin(Z.M)),tabs=[];let at=0;
 for(const[r,c]of Z.n){const n=r*c,u=new Uint32Array(n),k=raw.subarray(at,at+=n*4),t=[];for(let i=0;i<c;i++)for(let j=0,v=0;j<r;j++){const q=i*r+j;v^=k[q]|k[n+q]<<8|k[2*n+q]<<16|k[3*n+q]<<24;u[j*c+i]=v}const f=new Float32Array(u.buffer);for(let j=0;j<r;j++)t.push(f.subarray(j*c,j*c+c));tabs.push(t)}
 S.setMaterials(I.mats,src,tabs);
 picture=i=>pics[i]??=(async()=>{const r=await fetch(b+'x'+i+'.webp');if(!r.ok)throw Error('missing picture');S.setTexture(i,await createImageBitmap(await r.blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'}),I.tx[i])})().catch(e=>{delete pics[i];throw e});
 need=async i=>{if(S.has(i))return;const h=I.H[i],p=await(packs[h.k[0]]??=js('h'+h.k[0]+'.json').then(t=>bin(t).buffer).catch(e=>{delete packs[h.k[0]];throw e}));const u=await inf(new Uint8Array(p,h.k[1],h.k[2]));if(!S.has(i))S.addMesh(i,h,u)}}
 // spec: {p:[[asset,yaw]], cam?, hair?, paint?, pick?, skin?} with indexes into I.hairs, I.paints, I.picks; skin is a material
 async function scene(v){const L=v.p.map(([n,w])=>[I.items[n],w,n]).filter(l=>l[0]),x=L[0]?.[0],gun=x?.c==='Weapon',pk=x?.c==='Pickaxe'||gun,sk=v.skin??I.SKIN,head=pk?-1:x?.h??0,body=!pk&&x?.c!=='Armor'&&v.cam!=='Armor',parts=[];
  await Promise.all([...(body?[1]:[]),...(head>=0?[head]:[]),...L.map(l=>l[0].m)].map(need));
  const hr=I.hairs[v.hair]||null,pt=I.paints[v.paint]||null,pp=v.wmat>=0?[0,v.wmat]:I.picks[v.pick]||null;
  if(body)parts.push({m:1,mt:I.H[1].g.map(()=>sk)});if(head>=0)parts.push({m:head,mt:I.H[head].g.map(()=>sk),fit:x&&x.c!=='Armor'?0:1});
  for(const[y,w,n]of L){const hd=n.includes('eadwear')||n.includes('eadWear');parts.push({m:y.m,yaw:L.length>1?w||0:0,fit:1,mt:y.s.map(([id,k])=>k==='h'&&hr?hr[hd?1:2]:k==='t'&&hr?hr[3]:k==='l'?y.cm[v.cls]??id:k==='p'&&pp?pp[1]:k==='p'&&pt?pt[1]:k==='p'&&id===I.STD&&v.cls?I.std[v.cls]:k==='c'&&pt?(pt[4]<0?pt[1]:pt[4]):v.arms!=null&&id===I.SKIN?v.arms:id)})}
  await ready([...parts.flatMap(p=>p.mt),...(v.tat?[I.ruddy]:[])]);const sc={...(v.tight?{ex:.8}:{}),plain:I.SKIN,parts,cam:gun?{pick:1,pos:[215,62,34],rot:[-8.5,-163.9,0],fov:22}:pk?{pick:L.length>1?'Full':x.pt}:v.cam||x.c};
  // tattoos are painted by the skin itself, one slot for each arm
  if(v.tat){sc.tat=await Promise.all(v.tat.map(n=>n&&ink(n)));for(const p of parts)p.ink=v.arms;const R=sc.cam==='RightArm';sc.gain=R?[1.205,1.121,.594]:[.857,1.219,1.246];sc.ex=R?.1:.52}
  if(gun){const q=S.pts(parts[0].m),c=[0,2,4].map(i=>(q[i]+q[i+1])/2);sc.pivot=[c[0],c[1]];sc.ctr=c;sc.gun=1;sc.amb=[.42,.39,.35];sc.rad=Math.hypot(q[1]-q[0],q[3]-q[2],q[5]-q[4])/2+4;const d=c.map((v,i)=>v*(i===1?-1:1));sc.cam.pos=sc.cam.pos.map((v,i)=>v+c[i]*(i===1?-1:1)*(i===1?-1:1));const at=(x,y,z,col,k)=>[[c[0]+x,-(c[1]+y),c[2]+z],col,k];sc.li=[at(190,-150,210,[1,.94,.84],7),at(230,190,40,[1,.88,.74],2.6),at(-170,60,190,[1,.8,.55],6),at(60,-40,-220,[1,.75,.5],1.2)]}
  else if(pk){sc.lw=[1.6,1.9,1.1,1];sc.amb=[.2,.21,.22];sc.ctr=[0,0,14];sc.rad=48;if(L.length===1){const q=S.pts(parts[0].m);sc.pivot=[(q[0]+q[1])/2,(q[2]+q[3])/2];sc.ctr=[...sc.pivot,(q[4]+q[5])/2]}}
  await Promise.all([...new Set([...S.texOf(sc),...(sc.tat||[]).flatMap(q=>q?q.T.map(t=>t[1]):[])])].filter(t=>t>=0).map(picture));
  // the game's framing, widened only when the item would be cut off; full is the framing that shows everything
  sc.refit=()=>{
  const box=f=>{const o=S.draw({...sc,measure:1,all:f});return[(o[0]+o[1])/2,(o[2]+o[3])/2,(o[1]-o[0])/2,(o[3]-o[2])/2]},ar=/Arm$/.test(sc.cam),m=.96,[cx,cy,w,h]=box(false);let k=1,fx=0,fy=0;
  if(pk&&!v.tight){const[a,b,c,d]=box(2);fx=a;fy=b;k=.9/Math.max(c,d);sc.full=[a,b,k*.6]} // weapons and tools: room for every angle, so turning never cuts one off
   else if(pk||v.tight){k=(pk?.88:.96)/Math.max(w,h);fx=cx;fy=cy;sc.full=[fx,fy,k]}else{if(!ar){k=Math.min(1,m/Math.max(w,h));const r=1/k,cl=(c,h2)=>{const a=c+h2-m*r,b=c-h2+m*r;return Math.max(a,Math.min(b,0))};fx=cl(cx,w);fy=cl(cy,h)}
   const[a,b,c,d]=box(true);sc.full=[a,b,.92/Math.max(c,d)]}
  sc.fit=[fx,fy,k]};
  sc.refit();return sc}
 return{S,I,scene,need}}
})();
