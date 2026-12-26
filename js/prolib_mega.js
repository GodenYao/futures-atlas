// Futures Atlas | Libertarian Utopia · Freeholds II. Requires prorev.js and prolib.js.
(function(){
'use strict';
const FA=window.FA=window.FA||{};if(!window.THREE)return;
// ---- metre basis: U = 8 m per unit ----
const UM=8,S=3.2/UM;                                   // storey .4 u
const WALL_H=[7/UM,7/UM,2.6/UM],WALL_T=.4,COPE_H=.05,PIER_K=1.12,PYL_K=1.5,PIER_W=.6,GATE_W=1.6,GH=GATE_W/2+PIER_W;   // walls 1.25 / 1.25 / .75 u
const PLZ0=5,PLZ1=1.5;                                 // plaza radius 5 .. 6.5 u (40-52 m)
const HALL=[6,2.8,1.6],STALL=[.45,.4,.6],LAMP_H=.5,HEDGE_H=.18,HEDGE_T=.12,POD=.5;
const HW=.96,MW=2.44,BP_=2.3,NJ=2.6;                   // mixed half-width, machine width (rad), machine grid pitch, wall joint spacing
// ---- shared uniforms + material wrapper (key light, fresnel rim, height + distance fog) ----
const KEY=new THREE.Vector3(-.48,.75,.30).normalize(),SHD=[.848,-.53];   // key light direction (world) and ground shadow direction (+x / -z)
const DK=+(new URLSearchParams(location.search).get('megash')||1.55);   // r2 Opus: contact-shadow strength (GPU review: decals too faint)
// r2 Opus: GPU review 11-24 'lit vs unlit faces only mildly different' -> stronger key term + darker unlit faces
const MU={uKeyW:{value:KEY},uKeyC:{value:new THREE.Color('#6A6050')},uShade:{value:.62},uRimC:{value:new THREE.Color('#5E7A98')},
 uY0:{value:0},uHF:{value:6},uHT:{value:.45},uD0:{value:60},uD1:{value:140},uDA:{value:0}};
const FDECL='varying vec3 vMgW;uniform vec3 uKeyW;uniform vec3 uKeyC;uniform vec3 uRimC;uniform float uShade;uniform float uY0;uniform float uHF;uniform float uHT;uniform float uD0;uniform float uD1;uniform float uDA;';
// fog chunk: whole block under USE_FOG (vFogDepth / fogColor only exist there)
const fogChunk=cap=>['#ifdef USE_FOG','	#ifdef FOG_EXP2','		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );','	#else',
 '		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );','	#endif','	fogFactor = max( fogFactor, uDA * smoothstep( uD0, uD1, vFogDepth ) );',
 '	fogFactor *= mix( 1., uHT, clamp( ( vMgW.y - uY0 ) / uHF, 0., 1. ) );','	fogFactor = min( fogFactor, '+cap.toFixed(3)+' );',
 '	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );','#endif'].join('\n');
// lit chunk (MeshStandardMaterial only: normal / vViewPosition / diffuseColor / outgoingLight are in scope before output_fragment)
const litChunk=rim=>'{vec3 mgN=normalize(normal);float kd=max(dot(mgN,normalize((viewMatrix*vec4(uKeyW,0.)).xyz)),0.);outgoingLight*=mix(uShade,1.,kd);'+
 'outgoingLight+=diffuseColor.rgb*uKeyC*kd;outgoingLight+=uRimC*pow(1.-abs(dot(mgN,normalize(vViewPosition))),3.)*'+rim.toFixed(2)+';}\n';
// Filter module joints by pixel footprint. All coordinates are site-local, 8 m per unit.
// No textures or additional material batches. The same code works on merged geometry.
const finishGLSL=`
float faHash(vec2 a){
 vec3 p=fract(a.xyx*vec3(.1031,.1030,.0973));
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float faJoint(vec2 p,vec2 footprint,float width){
 vec2 a=abs(fract(p+.5)-.5);
 vec2 d=1.-smoothstep(vec2(width*.25),vec2(width)+footprint*.62,a);
 d*=1.-smoothstep(vec2(.22),vec2(.85),footprint);
 return max(d.x,d.y);
}
vec3 faFinish(vec3 c,vec3 p,vec3 n,float kind){
 if(kind==6.){
  vec2 q=vec2(p.x+.39*p.z,p.y-.77*p.z)*27.;
  float detail=1.-smoothstep(.48,1.55,length(fwidth(q)));
  float dots=faHash(floor(q))-.5;
  return c*(.83+.34*n.y+.47*detail*dots);
 }
 vec3 a=abs(n);
 vec2 uv=a.y>.74?p.xz:vec2(a.x>a.z?p.z:p.x,p.y);
 vec2 unit=vec2(.115,.052);
 float groove=.32,variation=.24;
 bool metal=kind==2.||kind==8.;
 bool roof=kind==3.;
 bool greenRoof=roof&&c.g>c.r;
 bool glazing=kind==5.;
 if(metal){unit=vec2(.39,.40);groove=.54;variation=.36;}
 if(glazing&&a.y>.99&&p.y<.22&&c.b>c.r*4.){
  float ripple=sin(31.*p.z+sin(14.*p.x)+sin(4.*p.z)+.8*sin(7.*p.x+13.*p.z));
  return c*(1.+.106*ripple)+vec3(.018,.045,.052)*max(ripple,0.);
 }
 if(glazing){unit=vec2(.23,.4);groove=.68;variation=.55;}
 if(roof){
  // Along the eave and up the pitch, for arbitrary house orientations.
  if(a.y<.997)uv=vec2(dot(p.xz,normalize(vec2(-n.z,n.x))),p.y);
  unit=greenRoof?vec2(.137,.32):vec2(.055,.032);
  groove=greenRoof?.43:.35;variation=.39;
 }
 if(kind==4.)unit=vec2(.4,.051);
 if(kind==9.)unit=vec2(.55,.31);
 if(kind==10.){unit=vec2(.19,.105);groove=.34;variation=.27;}
 vec2 q=uv/unit;
 vec2 fw=fwidth(q);
 if(!(metal||greenRoof||glazing||kind==9.))q.x+=.5*mod(floor(q.y),2.);
 float f=1.-smoothstep(.25,1.,max(fw.x,fw.y));
 float tile=faHash(floor(q))-.5;
 float grain=(faHash(floor(uv*116.))-.5)*(1.-smoothstep(.36,1.6,length(fwidth(uv))*116.));
 float patina=sin(uv.x*17.+sin(uv.y*13.))*sin(uv.y*19.+uv.x*2.);
 c*=1.+variation*tile*f+.28*grain+.059*patina;
 if(greenRoof)c+=vec3(.014,.035,.024)*(.5+.5*patina);
 if(glazing&&a.y<.1)c+=vec3(.045,.091,.124)*smoothstep(.1,4.,p.y)*(.42+tile*f);
 if(kind==10.){float zone=1.-smoothstep(4.95,5.6,length(p.xz));groove*=zone;variation*=zone;}
 return c*(1.-groove*faJoint(q,fw,.046));
}
`;

const mgPatch=(m,cap,rim,std,key,finish=0)=>{m.onBeforeCompile=s=>{if(s.vertexShader.indexOf('vMgW')>=0)return;Object.assign(s.uniforms,MU);   // guard: never declare twice
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vMgW;').replace('#include <fog_vertex>',
   '#include <fog_vertex>\n{vec4 mgP=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nmgP=instanceMatrix*mgP;\n#endif\nvMgW=(modelMatrix*mgP).xyz;}');
  let f=s.fragmentShader.replace('#include <common>','#include <common>\n'+FDECL).replace('#include <fog_fragment>',fogChunk(cap));
  if(finish && s.vertexShader.includes('#include <begin_vertex>') && f.includes('#include <color_fragment>')){
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSite; varying vec3 vAxis;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvSite=position;vAxis=normal;');
   f=f.replace('#include <common>','#include <common>\nvarying vec3 vSite; varying vec3 vAxis;\n'+finishGLSL)
    .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=faFinish(diffuseColor.rgb,vSite,normalize(vAxis),'+finish.toFixed(1)+');');
  }
  if(std)f=f.replace(/#include <(?:output|opaque)_fragment>/,q=>litChunk(rim)+q);s.fragmentShader=f;};if(finish)m.extensions={...m.extensions,derivatives:true};m.customProgramCacheKey=()=>key;return m;};
const KIND={mono:[.38,.55],wall:[.38,.25],std:[.5,.15]},MC=new Map();   // [FOGMAX, RIM]
// mgMat(base,kind): cached clone of a host material (userData reset so the host g1Patch chains on top); base null -> own standard material
const mgMat=(base,kind,finish=0)=>{kind=KIND[kind]?kind:'std';const own=!base||!base.isMaterial,key=own?'own_'+kind:base;const slot=kind+finish;let c=MC.get(key);if(!c)MC.set(key,c={});
 if(!c[slot]){const m=own?new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,metalness:.1}):base.clone();m.userData={};
  m.name='g1z_mg_'+kind+(own?'':'_'+(base.name||base.uuid.slice(0,5)));const std=!!m.isMeshStandardMaterial;
  mgPatch(m,KIND[kind][0],KIND[kind][1],std,'g1zmg_'+kind+(std?'_s':'_b')+finish,finish);c[slot]=m;}return c[slot];};
// ground: fog-floor clone with the same height + distance chunk (cap .5), fog only
const GMC=new Map();
const megaGround=(base,near)=>{if(!base||!base.isMaterial)return base;const cacheKey=near?base.uuid:base;if(!GMC.has(cacheKey)){const g=base.clone();g.userData={};g.name='g1z_megaground';mgPatch(g,.5,0,false,'g1zmegaground3'+near,near?10:0);GMC.set(cacheKey,g);}return GMC.get(cacheKey);};
// contact-shadow decal material (unfogged so distant decals never turn into pale fog quads)
const SHM=new THREE.MeshBasicMaterial({color:'#04050A',vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,fog:false});SHM.name='g1z_mg_cshadow';
FA.PROLIB_MEGA={U:MU,mgMat,build(site,ctx){const Z=FA.G1Z,k=FA.G1KIT;if(!Z||!k)throw new Error('FA.G1Z / FA.G1KIT missing (js/prolib.js, js/prorev.js)');MU.uY0.value=site.y||0;
// Design in a fixed local frame and rotate both LODs to the incoming spur.
const params=site.params||{}, yaw=Math.PI/2-(params.keepA??Math.PI/2);
const c=Math.cos(yaw),s=Math.sin(yaw);
const local={...site,params:{...params,keepA:Math.PI/2,avoid:(params.avoid||[]).map(([x,z,r])=>[c*x-s*z,s*x+c*z,r])}};
const terrain=ctx.heightAt?(x,z)=>ctx.heightAt(site.x+c*(x-site.x)+s*(z-site.z),site.z-s*(x-site.x)+c*(z-site.z)):undefined;
const result=Z.city(local,{...ctx,heightAt:terrain},'libertarian',E=>{
 const{smooth,vn,hash}=k,segD=Z.segD,R=E.R,r=E.r,d=E.d,M=E.M,H=E.H,cv=E.cv,jc=E.jc,mx=E.mix,PI=Math.PI,TAU=PI*2,BOX=E.G.box(),near=E.near;
 const W={B:mgMat(M.B,'std',near?5:0),ST:mgMat(M.ST,'std',near?1:0),ME:mgMat(M.ME,'std',near?2:0),FO:mgMat(M.FO,'std',near?6:0),RF:mgMat(M.RF,'std',near?3:0),WD:mgMat(M.WD,'std',near?4:0),LT:mgMat(M.LT),MO:mgMat(null,'mono',near?8:0),WL:mgMat(null,'wall',near?9:0)};
 const P=local.params,kA=P.keepA!=null?P.keepA:PI/2,avoid=P.avoid||[],free=(x,z,m)=>!avoid.some(a=>Math.hypot(x-a[0],z-a[1])<a[2]+(m||0));
 const wrap=a=>((a%TAU)+TAU)%TAU,angd=a=>wrap(a+PI)-PI;
 const CY8=E.G.cyl(8,1),CYD=[.1,.3,.36];   // 8-seg cylinder, dim cyan (unlit)
 const lb=(m,x,z,ry,lx,lz,y,sx,sy,sz,c)=>{const p=E.L2W(x,z,ry,lx,lz);E.box(m,p[0],y,p[1],sx,sy,sz,ry,c);return p;};   // box at a local offset
 // ---- cached geometries: chamfered box (45-deg corner bevels, 28 tris), hip pyramid, barrel vault ----
 const chGeo=(w,dd,c)=>Z.geo('mgc'+w.toFixed(2)+'_'+dd.toFixed(2)+'_'+c.toFixed(2),()=>{const a=w/2,b=dd/2,p=[[a-c,-b],[a,c-b],[a,b-c],[a-c,b],[c-a,b],[-a,b-c],[-a,c-b],[c-a,-b]],v=[],V=(i,y)=>v.push(p[i%8][0],y,p[i%8][1]);
  for(let i=0;i<8;i++){V(i,0);V(i+1,1);V(i+1,0);V(i,0);V(i,1);V(i+1,1);}for(let i=1;i<7;i++){V(0,1);V(i+1,1);V(i,1);V(0,0);V(i,0);V(i+1,0);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));return g;});
 const PYR=Z.geo('mgpyr',()=>{const g=new THREE.ConeGeometry(Math.SQRT1_2,1,4,1,false,PI/4);g.translate(0,.5,0);return g;});
 const VAULT=Z.geo('mgvault',()=>{const g=new THREE.CylinderGeometry(.5,.5,1,6,1,false,-PI/2,PI);g.rotateX(-PI/2);return g;});
 // ---- contact-shadow decals (4x4 grid draped on the terrain, alpha 0 at the rim, tail away from the key light) ----
 const SP=[],SC=[],SI=[];let SN=0;
 const shadow=(x,z,w,dd,ry,h,a,nearOnly)=>{if(!near&&(nearOnly||Math.max(w,dd)<.8||SN>=110))return;SN++;ry=ry||0;
  const tl=Math.min(4,.35*h),c=Math.cos(ry),s=Math.sin(ry),tu=(SHD[0]*c-SHD[1]*s)*tl,tv=(SHD[0]*s+SHD[1]*c)*tl,hw=(w+.5+Math.abs(tu))/2,hd=(dd+.5+Math.abs(tv))/2,b=SP.length/3,
   ix=Math.max(.3,1-.45/hw),iz=Math.max(.3,1-.45/hd),fx=[-1,-ix,ix,1],fz=[-1,-iz,iz,1];
  for(let j=0;j<4;j++)for(let i=0;i<4;i++){const p=E.L2W(x,z,ry,tu/2+fx[i]*hw,tv/2+fz[j]*hd);SP.push(p[0],H(p[0],p[1])+.05,p[1]);SC.push(1,1,1,(i%3&&j%3)?Math.min(.9,a*DK):0);}
  for(let j=0;j<3;j++)for(let i=0;i<3;i++){const q=b+j*4+i;SI.push(q,q+4,q+1,q+1,q+4,q+5);}};
 // ---- sectors (r1): the road (kA) stays inside the mixed zone; machine zone faces -z (far side) ----
 let mir=1,sh=0,be=1e9;for(const m of[1,-1]){const res=angd(-PI/2-(kA+m*(HW+MW/2))),s=Math.max(-.3,Math.min(.3,res)),e=Math.abs(res-s);if(e<be-1e-6){be=e;mir=m;sh=s;}}
 const c0=kA+sh,BA=[c0+mir*HW,c0+mir*(HW+MW),c0-mir*HW],aC=c0+mir*(HW+MW/2),aH=c0+mir*(HW+MW+(TAU-2*HW-MW)/2);   // borders: mixed|machine, machine|human, human|mixed
 const R0=PLZ0+PLZ1+1.1,RMAX=R*1.42,RG=R0+1.9;        // walls start >= 1 u outside the plaza kerb; gate radius
 const bp=[0,1,2].map(()=>[r()*TAU,r()*TAU]);
 const bAng=(q,rr)=>BA[q]+smooth(R0-1,R0+2.5,rr)*(.038*Math.sin(rr*.3+bp[q][0])+.02*Math.sin(rr*.64+bp[q][1]));
 const cr=(Pt,u)=>{const n=Pt.length-1,i=Math.max(0,Math.min(n-1,Math.floor(u))),t=u-i,a=Pt[Math.max(0,i-1)],b=Pt[i],c=Pt[i+1],e=Pt[Math.min(n,i+2)],o=[0,0];   // Catmull-Rom
  for(let j=0;j<2;j++)o[j]=.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-e[j])*t*t+(3*b[j]-3*c[j]+e[j]-a[j])*t*t*t);return o;};
 const NP=[0,1,2].map(q=>{const nd=[];for(let i=0;;i++){const rr=R0+i*NJ,a=bAng(q,rr);nd.push([rr*Math.cos(a),rr*Math.sin(a)]);if(i>=1&&rr>=RMAX)break;}return nd;});   // joints every 2.6 u
 const wp=(q,rr)=>cr(NP[q],(rr-R0)/NJ),tanA=(q,rr)=>{const a=wp(q,rr-.2),b=wp(q,rr+.2);return Math.atan2(b[1]-a[1],b[0]-a[0]);};
 const zoneOf=(x,z)=>{const rr=Math.hypot(x,z);if(rr<4)return'C';const a=Math.atan2(z,x),b0=bAng(0,rr),rel=wrap(mir*(a-b0));if(rel<wrap(mir*(bAng(1,rr)-b0)))return'M';if(rel<wrap(mir*(bAng(2,rr)-b0)))return'H';return'X';};
 const ph=[0,1,2].map(i=>hash((site.seed||3)*.13+i,2.2)*TAU),ZF={M:1.14,X:1.07,H:1.2,C:1.07};
 const rOut=(a,zn)=>{let v=R*ZF[zn]*(1+.07*Math.sin(2*a+ph[0])+.05*Math.sin(5*a+ph[1])+.03*Math.sin(9*a+ph[2]));if(zn==='M'){const q=angd(a-aC)/.9;v*=1+.12*Math.exp(-q*q);}return Math.min(RMAX,v);};
 const SIDES=[['X','M'],['M','H'],['H','X']],LIM=[0,1,2].map(q=>{const a=bAng(q,RMAX*.85);return Math.min(RMAX,Math.max(rOut(a+.05,SIDES[q][0]),rOut(a-.05,SIDES[q][1]))*.97);});
 const BP=[0,1,2].map(q=>{const p=[];for(let rr=R0;;rr+=.9){p.push(wp(q,Math.min(rr,LIM[q])));if(rr>=LIM[q])break;}return p;});   // dense wall polylines (distance queries)
 const borderD=(x,z)=>{let b=1e9;for(const p of BP)for(let i=0;i+1<p.length;i++)b=Math.min(b,segD(x,z,p[i][0],p[i][1],p[i+1][0],p[i+1][1]));return b;};
 const ca=Math.cos(kA),sa=Math.sin(kA),avD=(x,z)=>{const t=x*ca+z*sa;return t>0?Math.abs(-x*sa+z*ca):1e9;};
 // market plaza outline: rough triangle, corners point down the three borders (never a disc); radius 5 .. 6.5 u
 const pr=a=>{let m=0;for(let q=0;q<3;q++){const t=angd(a-BA[q])/.42;m=Math.max(m,Math.exp(-t*t));}return PLZ0+PLZ1*m;};
 const st=[],gates=[];
 // ---- hero position (r1 search, no rng): far side of the machine zone ----
 let hx=0,hz=0,hb=1e9;
 for(let t=-.5;t<=.501;t+=.1)for(const f of[.66,.72,.78]){const a=aC+t,rr=rOut(a,'M')*f,x=Math.cos(a)*rr,z=Math.sin(a)*rr;
  let s=z+Math.max(0,6.4-borderD(x,z))*4+Math.max(0,10.8-rr)*3+(free(x,z,6.5)?0:60)+(zoneOf(x,z)==='M'?0:99);
  for(const sx of[-5.9,5.9]){const cx=x+sx,cz=z-1.9;if(Math.hypot(cx,cz)>rOut(Math.atan2(cz,cx),'M')*.95)s+=6;}
  if(s<hb){hb=s;hx=x;hz=z;}}
 // ---- colours ----
 const WT=[{h:WALL_H[0],c:cv('#98938A')},{h:WALL_H[1],c:cv('#9C968C')},{h:WALL_H[2],c:cv('#A8A296')}],COPE=cv('#BCB6AA'),PYL=cv('#A39D91'),WSK=cv('#4A4844'),WJ=cv('#B0AAA0');
 const SEAM=[.2,.31,.4],EDGE=cv('#9FB4C6',.82),EDGE2=cv('#9FB4C6',.5),AMB=[.6,.44,.24],MKL=[.8,.72,.55],COOLB=[.3,.42,.5],WARMB=[.58,.44,.27],HEDGE=cv('#38422E');
 const G0=cv('#171A20'),G1=cv('#1D2128'),G2=cv('#272C35'),SK=cv('#0A0C0F'),EQ=cv('#2A2F38'),FC=cv('#4A525C'),FB=cv('#B4AC9C'),STN=cv('#7A746A');
 // NEAR street furniture (hash / position only)
 const bench=(x,z,ry)=>{const gy=H(x,z)-.03,c=cv('#6A5644');E.box(W.WD,x,gy+.07,z,.24,.02,.08,ry,c);for(const s of[-1,1])lb(W.ME,x,z,ry,s*.09,0,gy,.02,.07,.07,cv('#3E424A'));lb(W.WD,x,z,ry,0,.04,gy+.09,.24,.07,.015,c);};
 const lamp=(x,z,cool)=>{if(!free(x,z,.1))return;const gy=H(x,z)-.03;E.box(W.ME,x,gy,z,.03,LAMP_H,.03,0,cv('#4A4E56'));E.box(W.ME,x,gy,z,.07,.05,.07,0,cv('#3A3E46'));
  E.box(W.LT,x,gy+LAMP_H,z,.08,.04,.08,0,cool?SEAM:AMB);E.glow(x,gy+LAMP_H+.06,z,.4,cool?'#8FB0C8':'#D9A066',.45,null);};
 // ---- border walls: smooth curve, <= .9 u segments, level top per segment, footing follows the slope ----
 const pier=(q,rr,cap)=>{if(Math.abs(Math.abs(rr-RG)-GH)<.02)return;const T=WT[q],p=wp(q,rr),ry=-tanA(q,rr),y=E.lowY(p[0],p[1],PIER_W,PIER_W)-.2,top=H(p[0],p[1])+T.h*PIER_K,hh=top-y;
  E.add(W.WL,BOX,p[0],y,p[1],PIER_W,hh,PIER_W,0,ry,0,PYL);E.add(W.WL,BOX,p[0],top,p[1],PIER_W+.08,COPE_H,PIER_W+.08,0,ry,0,COPE);E.add(W.WL,BOX,p[0],y,p[1],PIER_W+.12,.33,PIER_W+.12,0,ry,0,WSK);
  E.add(W.WL,BOX,p[0],top+COPE_H,p[1],PIER_W-.22,.06,PIER_W-.22,0,ry,0,WJ,1);E.add(W.WL,BOX,p[0],y,p[1],PIER_W+.26,.25,PIER_W+.26,0,ry,0,WSK,1);   // cap stone + battered footing (NEAR)
  shadow(p[0],p[1],PIER_W,PIER_W,ry,T.h*PIER_K,.5);
  if(cap)for(const[o,f]of[[.5,.6],[.92,.3]]){const e=wp(q,rr+o),ey=E.lowY(e[0],e[1],.45,.45)-.2;E.add(W.WL,BOX,e[0],ey,e[1],.45,T.h*f+.2,.45,0,ry,0,PYL);E.add(W.WL,BOX,e[0],ey+T.h*f+.2,e[1],.5,COPE_H,.5,0,ry,0,COPE);}};   // end cap steps down to the terrain
 const wseg=(q,ra,rb)=>{const T=WT[q],a=wp(q,ra),b=wp(q,rb),px=(a[0]+b[0])/2,pz=(a[1]+b[1])/2;if(!free(px,pz,.35))return false;
  // r2 Opus (GPU review 11-24: level-top segments stair-stepped on slopes = 'zigzag / crenellated'): every segment piece is TILTED
  // along its length (rz = slope) so the wall top and coping follow the terrain as one continuous sloped line; footing stays buried.
  const L=Math.hypot(b[0]-a[0],b[1]-a[1]),ang=Math.atan2(b[1]-a[1],b[0]-a[0]),ry=-ang,nx=-Math.sin(ang),nz=Math.cos(ang),l=L*1.03,ha=H(a[0],a[1]),hc=H(b[0],b[1]),gm=(ha+hc)/2,
   sl=Math.atan2(hc-ha,L),y=Math.min(gm,E.lowY(px,pz,.5,.5))-.3,top=gm+T.h,hh=top-y;
  E.add(W.WL,BOX,px,y,pz,l,hh,WALL_T,0,ry,sl,jc(T.c,px,pz,.04));E.add(W.WL,BOX,px,top,pz,l,COPE_H,WALL_T+.08,0,ry,sl,COPE);   // wall + thin coping
  E.add(W.WL,BOX,px,y,pz,l,gm-y+.13,WALL_T+.1,0,ry,sl,WSK);   // dark plinth line
  if(q<2)E.add(W.LT,BOX,px,top+COPE_H,pz,l,.025,.1,0,ry,sl,SEAM);   // cool seam on machine-side walls
  E.add(W.WL,BOX,a[0],Math.min(ha,hc)-.3,a[1],.04,ha+T.h-Math.min(ha,hc)+.28,WALL_T+.05,0,ry,0,WJ,1);   // panel joint relief (NEAR)
  if(near){const zz=zoneOf(px+nx*.8,pz+nz*.8),o=WALL_T/2+.02;
   E.add(W.WL,BOX,px,y,pz,l,gm-y+.05,WALL_T+.22,0,ry,sl,WSK);   // battered footing step
   for(const f of[.3,.68])E.add(W.WL,BOX,px,gm+T.h*f,pz,l,.02,WALL_T+.03,0,ry,sl,WJ);   // course lines (both faces)
   if(q===2)E.add(W.WL,BOX,px,top+COPE_H,pz,l,.03,WALL_T-.14,0,ry,sl,WJ);   // cap stone
   if(q<2){const s=zz==='M'?1:-1;E.add(W.LT,BOX,px+nx*o*s,gm+T.h*.5,pz+nz*o*s,l,.025,.03,0,ry,sl,CYD);   // cyan conduit on the machine face + brackets
    for(const e of[[a,ha],[b,hc]])E.box(W.ME,e[0][0]+nx*o*s,e[1]+T.h*.5-.03,e[0][1]+nz*o*s,.05,.08,.05,ry,FC);}
   if(q>0){const s=zz==='H'?1:-1,qx=px+nx*.5*s,qz=pz+nz*.5*s;E.box(W.FO,qx,H(qx,qz)-.03,qz,l,HEDGE_H,HEDGE_T,ry,jc(HEDGE,px,pz,.12));   // hedge on the human side
    if(hash(px*3.1,pz*2.3)<.45)for(let i=0;i<4;i++){const sz=.2+.2*hash(px+i,pz),u=(hash(pz+i,px)-.5)*l*.7;   // climbing plants
     E.box(W.FO,px+nz*u+nx*o*s,gm+hash(px-i,pz+i)*(T.h-sz*1.4),pz-nx*u+nz*o*s,sz,sz*(.8+.6*hash(i,px)),.05,ry,jc(cv('#3A4A34'),px+i,pz,.2));}}}
  shadow(px,pz,l,WALL_T,ry,T.h,.5);return true;};
 for(let q=0;q<3;q++){const T=WT[q],lim=LIM[q];if(lim<R0+1)continue;const cuts=[];for(let rr=R0+NJ;rr<lim-.4;rr+=NJ)cuts.push(rr);
  // gate: 1.6 u opening between two pylons (1.5 x wall height), thin lintel (NEAR), one lamp per pylon
  const g=wp(q,RG),ang=tanA(q,RG),ry=-ang,ux=Math.cos(ang),uz=Math.sin(ang),nx=-uz,nz=ux;gates.push({x:g[0],z:g[1],ang,q,nx,nz,ux,uz});let lt=1e9;
  for(const s of[-1,1]){const px=g[0]+ux*(GATE_W/2+PIER_W/2)*s,pz=g[1]+uz*(GATE_W/2+PIER_W/2)*s,y=E.lowY(px,pz,PIER_W,PIER_W)-.2,top=H(px,pz)+T.h*PYL_K;lt=Math.min(lt,top);
   E.add(W.WL,BOX,px,y,pz,PIER_W,top-y,PIER_W,0,ry,0,PYL);E.add(W.WL,BOX,px,top,pz,PIER_W+.1,COPE_H,PIER_W+.1,0,ry,0,COPE);E.add(W.WL,BOX,px,y,pz,PIER_W+.12,.33,PIER_W+.12,0,ry,0,WSK);
   E.add(W.WL,BOX,px,y,pz,PIER_W+.26,.25,PIER_W+.26,0,ry,0,WSK,1);E.add(W.WL,BOX,px,H(px,pz)+T.h,pz,PIER_W+.05,.04,PIER_W+.05,0,ry,0,WJ,1);
   E.box(W.LT,px,top+COPE_H,pz,.22,.06,.22,ry,q<2?SEAM:AMB);E.glow(px,top+.25,pz,.6,q<2?'#8FB0C8':'#D9A066',.5,[.2,6,s,0]);shadow(px,pz,PIER_W,PIER_W,ry,T.h*PYL_K,.5);
  }
  E.add(W.WL,BOX,g[0],lt-.2,g[1],GATE_W+.1,.1,.3,0,ry,0,COPE,1);   // lintel beam (NEAR)
  // runs: piers at every joint, at both ends, and on both sides of a gap blocked by free()
  for(const[a,b]of[[R0,RG-GH],[RG+GH,lim]]){if(b-a<.15)continue;const br=[a,...cuts.filter(c=>c>a+.3&&c<b-.3),b];let prev=false;
   for(let i=0;i+1<br.length;i++){const n=Math.max(1,Math.ceil((br[i+1]-br[i])/.9));
    for(let j=0;j<n;j++){const r0=br[i]+(br[i+1]-br[i])*j/n,r1=br[i]+(br[i+1]-br[i])*(j+1)/n,ok=wseg(q,r0,r1);if(ok?(j===0||!prev):prev)pier(q,r0,0);prev=ok;}}
   if(prev)pier(q,b,b===lim);}}
 // outer gate where the road arrives (avenue to the market starts here): two posts + beam, 12 m
 {const rg=rOut(kA,'X')*.95,gx=ca*rg,gz=sa*rg,gy=E.lowY(gx,gz,2.2,2.2)-.1,ry=-(kA+PI/2),ux=-sa,uz=ca,C=cv('#6A6860');for(const s of[-1,1]){E.box(W.ST,gx+ux*.95*s,gy,gz+uz*.95*s,.4,1.6,.4,ry,C);E.glow(gx+ux*.95*s,gy+1.8,gz+uz*.95*s,.55,'#D9A066',.5,null);
   E.box(W.ST,gx+ux*.95*s,gy,gz+uz*.95*s,.52,.3,.52,ry,cv('#4A4844'),1);E.box(W.ST,gx+ux*.95*s,gy+1.66,gz+uz*.95*s,.3,.08,.4,ry,cv('#8A867C'),1);}
  E.box(W.ST,gx,gy+1.5,gz,2.4,.16,.3,ry,C);shadow(gx,gz,2.3,.4,ry,1.6,.45);E.anchors.gate={x:gx,y:gy,z:gz};}
 // machine-zone private perimeter wall along its outer edge (10 m): a run always ends with a capped pier (also at gaps blocked by free())
 {let pv=null,prev=false;const PC=cv('#6A6E76'),PK=cv('#8A8E96'),pp=q=>{const y=E.lowY(q[0],q[1],.4,.4)-.2,t=H(q[0],q[1])+WALL_H[0]*1.12,ry=-Math.atan2(q[1],q[0]);
   E.add(W.WL,BOX,q[0],y,q[1],.4,t-y,.4,0,ry,0,cv('#5E626A'));E.add(W.WL,BOX,q[0],t,q[1],.46,.05,.46,0,ry,0,PK);};
  for(let t=.03;t<=MW-.03;t+=.09){const a=BA[0]+mir*t,rr=rOut(a,'M')*.985,x=Math.cos(a)*rr,z=Math.sin(a)*rr;let ok=false;
   if(pv){const xm=(x+pv[0])/2,zm=(z+pv[1])/2;ok=free(x,z,.3)&&free(xm,zm,.3)&&free(pv[0],pv[1],.3);
    if(ok){const L=Math.hypot(x-pv[0],z-pv[1]),h0=H(x,z),h1=H(pv[0],pv[1]),y=Math.min(h0,h1,H(xm,zm))-.2,top=Math.max(h0,h1)+WALL_H[0],ry=-Math.atan2(z-pv[1],x-pv[0]);
     E.add(W.WL,BOX,xm,y,zm,L*1.04,top-y,.24,0,ry,0,PC);E.add(W.WL,BOX,xm,top,zm,L*1.04,.04,.32,0,ry,0,PK,1);E.add(W.WL,BOX,xm,y,zm,L*1.04,Math.max(h0,h1)-y+.1,.36,0,ry,0,WSK,1);
     shadow(xm,zm,L,.24,ry,WALL_H[0],.45,1);if(!prev)pp(pv);}else if(prev)pp(pv);}
   prev=ok;pv=[x,z];}
  if(prev)pp(pv);}
 // ---- cargo path = Catmull-Rom spline depot -> machine gate (centred) -> market corner; pods ride the same polyline ----
 let PL=null,CL=[0],LT=0;{const g=gates.find(q=>q.q===0);if(g){const s=zoneOf(g.x+g.nx*.9,g.z+g.nz*.9)==='M'?1:-1,b=BA[0],rc=PLZ0+PLZ1-.4;
  const PATH=[[hx+.4,hz+4.9],[g.x+g.nx*1.8*s,g.z+g.nz*1.8*s],[g.x,g.z],[g.x-g.nx*1.8*s,g.z-g.nz*1.8*s],[Math.cos(b)*rc-g.nx*s,Math.sin(b)*rc-g.nz*s]];
  PL=[];for(let i=0;i<=32;i++)PL.push(cr(PATH,i/8));for(let i=1;i<PL.length;i++){LT+=Math.hypot(PL[i][0]-PL[i-1][0],PL[i][1]-PL[i-1][1]);CL.push(LT);}}}
 const pathD=(x,z)=>{let b=1e9;if(PL)for(let i=0;i+1<PL.length;i++)b=Math.min(b,segD(x,z,PL[i][0],PL[i][1],PL[i+1][0],PL[i+1][1]));return b;};
 const FP=gates.filter(g=>g.q>0).map(g=>[g.x+g.nx*2.2,g.z+g.nz*2.2,g.x-g.nx*2.2,g.z-g.nz*2.2]),fpD=(x,z)=>{let b=1e9;for(const f of FP)b=Math.min(b,segD(x,z,f[0],f[1],f[2],f[3]));return b;};   // foot paths through the other two gates
 // Independent compute parcels. Repeated firebreaks, bus ducts and heat
 // exchangers replace the original human-sized windows and roof crane.
 const FTC=[hx,hz,5.7,2.25],FTA=[hx,hz+3.35,3.7,1.17];
 const steel=cv('#526578'),alloy=cv('#344352'),graphite=cv('#1B2630'),pale=cv('#93A6B1');
 const stacks=[[-3.75,.25,3.18,4.1,7.9],[0,0,3.36,4.58,10.15],[3.75,.0,3.2,4.26,9.15],
 [-1.88,3.7,3.35,2.27,4.47],[1.88,3.7,3.35,2.27,3.35]];
 // Bob service panels and Blender balcony profiles, positions in thousandths.
 const detail=near?[[[419,35,41,419,35,75,-419,35,75,-419,35,41,-419,965,41,-419,965,75,419,965,75,419,965,41,-419,924,116,-419,76,116,419,76,116,419,924,116,419,924,0,419,76,0,-419,76,0,-419,924,0,-460,924,41,-460,76,41,-460,76,75,-460,924,75,460,924,75,460,76,75,460,76,41,460,924,41],[0,1,2,0,2,3,4,5,6,4,6,7,8,9,10,8,10,11,16,17,18,16,18,19,20,21,22,20,22,23,10,9,2,10,2,1,3,2,18,3,18,17,9,8,19,9,19,18,22,21,1,22,1,0,21,20,11,21,11,10,0,3,14,0,14,13,15,14,17,15,17,16,23,22,13,23,13,12,11,6,5,11,5,8,5,4,16,5,16,19,20,23,7,20,7,6,7,12,15,7,15,4,2,9,18,21,10,1,14,3,17,8,5,19,22,0,13,20,6,11,4,15,16,23,12,7]],[[-403,94,168,403,94,168,-403,94,104,403,94,104,-403,906,168,403,906,168,-403,906,104,403,906,104],[0,2,3,0,3,1,4,5,7,4,7,6,0,1,5,0,5,4,0,4,6,0,6,2,1,3,7,1,7,5]],[[-368,130,210,-28,130,210,-368,130,152,-28,130,152,-368,167,210,-28,167,210,-368,167,152,-28,167,152,-368,246,210,-28,246,210,-368,246,152,-28,246,152,-368,282,210,-28,282,210,-368,282,152,-28,282,152,-368,361,210,-28,361,210,-368,361,152,-28,361,152,-368,397,210,-28,397,210,-368,397,152,-28,397,152,-368,476,210,-28,476,210,-368,476,152,-28,476,152,-368,512,210,-28,512,210,-368,512,152,-28,512,152,-368,590,210,-28,590,210,-368,590,152,-28,590,152,-368,628,210,-28,628,210,-368,628,152,-28,628,152,-368,706,210,-28,706,210,-368,706,152,-28,706,152,-368,742,210,-28,742,210,-368,742,152,-28,742,152,-368,820,210,-28,820,210,-368,820,152,-28,820,152,-368,858,210,-28,858,210,-368,858,152,-28,858,152,368,130,210,28,130,210,368,130,152,28,130,152,368,167,210,28,167,210,368,167,152,28,167,152,368,246,210,28,246,210,368,246,152,28,246,152,368,282,210,28,282,210,368,282,152,28,282,152,368,361,210,28,361,210,368,361,152,28,361,152,368,397,210,28,397,210,368,397,152,28,397,152,368,476,210,28,476,210,368,476,152,28,476,152,368,512,210,28,512,210,368,512,152,28,512,152,368,590,210,28,590,210,368,590,152,28,590,152,368,628,210,28,628,210,368,628,152,28,628,152,368,706,210,28,706,210,368,706,152,28,706,152,368,742,210,28,742,210,368,742,152,28,742,152,368,820,210,28,820,210,368,820,152,28,820,152,368,858,210,28,858,210,368,858,152,28,858,152],[0,2,3,0,3,1,4,5,7,4,7,6,0,1,5,0,5,4,8,10,11,8,11,9,12,13,15,12,15,14,8,9,13,8,13,12,16,18,19,16,19,17,20,21,23,20,23,22,16,17,21,16,21,20,24,26,27,24,27,25,28,29,31,28,31,30,24,25,29,24,29,28,32,34,35,32,35,33,36,37,39,36,39,38,32,33,37,32,37,36,40,42,43,40,43,41,44,45,47,44,47,46,40,41,45,40,45,44,48,50,51,48,51,49,52,53,55,52,55,54,48,49,53,48,53,52,57,59,58,57,58,56,62,63,61,62,61,60,60,61,57,60,57,56,65,67,66,65,66,64,70,71,69,70,69,68,68,69,65,68,65,64,73,75,74,73,74,72,78,79,77,78,77,76,76,77,73,76,73,72,81,83,82,81,82,80,86,87,85,86,85,84,84,85,81,84,81,80,89,91,90,89,90,88,94,95,93,94,93,92,92,93,89,92,89,88,97,99,98,97,98,96,102,103,101,102,101,100,100,101,97,100,97,96,105,107,106,105,106,104,110,111,109,110,109,108,108,109,105,108,105,104]],[[-20,81,235,20,81,235,-20,81,139,20,81,139,-20,919,235,20,919,235,-20,919,139,20,919,139],[0,2,3,0,3,1,4,5,7,4,7,6,0,1,5,0,5,4,0,4,6,0,6,2,1,3,7,1,7,5]],[[-449,118,151,-413,118,151,-449,118,103,-413,118,103,-449,882,151,-413,882,151,-449,882,103,-413,882,103,449,118,151,413,118,151,449,118,103,413,118,103,449,882,151,413,882,151,449,882,103,413,882,103],[0,2,3,0,3,1,4,5,7,4,7,6,0,1,5,0,5,4,0,4,6,0,6,2,1,3,7,1,7,5,9,11,10,9,10,8,14,15,13,14,13,12,12,13,9,12,9,8,10,14,12,10,12,8,13,15,11,13,11,9]],[[766,17,0,1126,17,0,1166,54,0,1166,126,0,766,126,0,751,17,244,1093,17,355,1131,54,368,1131,126,368,751,126,244,568,17,412,859,17,624,891,54,647,891,126,647,568,126,412,318,17,438,530,17,729,553,54,762,553,126,762,318,126,438,124,17,382,235,17,724,248,54,762,248,126,762,124,126,382,0,17,364,0,17,724,0,54,764,0,126,764,0,126,364,-138,17,426,-250,17,768,-262,54,806,-262,126,806,-138,126,426,-351,17,482,-562,17,774,-586,54,806,-586,126,806,-351,126,482,-582,17,423,-873,17,634,-906,54,658,-906,126,658,-582,126,423,-719,17,234,-1061,17,345,-1099,54,357,-1099,126,357,-719,126,234,-708,17,0,-1068,17,0,-1108,54,0,-1108,126,0,-708,126,0,-597,17,-194,-940,17,-305,-978,54,-318,-978,126,-318,-597,126,-194,-461,17,-335,-752,17,-546,-784,54,-570,-784,126,-570,-461,126,-335,-322,17,-443,-533,17,-734,-557,54,-767,-557,126,-767,-322,126,-443,-167,17,-514,-278,17,-857,-291,54,-895,-291,126,-895,-167,126,-514,0,17,-522,0,17,-882,0,54,-922,0,126,-922,0,126,-522,153,17,-470,264,17,-812,276,54,-850,276,126,-850,153,126,-470,290,17,-399,501,17,-690,525,54,-722,525,126,-722,290,126,-399,446,17,-324,737,17,-536,770,54,-559,770,126,-559,446,126,-324,630,17,-205,972,17,-316,1010,54,-328,1010,126,-328,630,126,-205,766,17,0,1126,17,0,1166,54,0,1166,126,0,766,126,0],[6,5,0,1,6,0,7,6,1,2,7,1,8,7,2,3,8,2,9,8,3,4,9,3,11,10,5,6,11,5,12,11,6,7,12,6,13,12,7,8,13,7,14,13,8,9,14,8,16,15,10,11,16,10,17,16,11,12,17,11,18,17,12,13,18,12,19,18,13,14,19,13,21,20,15,16,21,15,22,21,16,17,22,16,23,22,17,18,23,17,24,23,18,19,24,18,26,25,20,21,26,20,27,26,21,22,27,21,28,27,22,23,28,22,29,28,23,24,29,23,31,30,25,26,31,25,32,31,26,27,32,26,33,32,27,28,33,27,34,33,28,29,34,28,36,35,30,31,36,30,37,36,31,32,37,31,38,37,32,33,38,32,39,38,33,34,39,33,41,40,35,36,41,35,42,41,36,37,42,36,43,42,37,38,43,37,44,43,38,39,44,38,46,45,40,41,46,40,47,46,41,42,47,41,48,47,42,43,48,42,49,48,43,44,49,43,51,50,45,46,51,45,52,51,46,47,52,46,53,52,47,48,53,47,54,53,48,49,54,48,56,55,50,51,56,50,57,56,51,52,57,51,58,57,52,53,58,52,59,58,53,54,59,53,61,60,55,56,61,55,62,61,56,57,62,56,63,62,57,58,63,57,64,63,58,59,64,58,66,65,60,61,66,60,67,66,61,62,67,61,68,67,62,63,68,62,69,68,63,64,69,63,71,70,65,66,71,65,72,71,66,67,72,66,73,72,67,68,73,67,74,73,68,69,74,68,76,75,70,71,76,70,77,76,71,72,77,71,78,77,72,73,78,72,79,78,73,74,79,73,81,80,75,76,81,75,82,81,76,77,82,76,83,82,77,78,83,77,84,83,78,79,84,78,86,85,80,81,86,80,87,86,81,82,87,81,88,87,82,83,88,82,89,88,83,84,89,83,91,90,85,86,91,85,92,91,86,87,92,86,93,92,87,88,93,87,94,93,88,89,94,88,96,95,90,91,96,90,97,96,91,92,97,91,98,97,92,93,98,92,99,98,93,94,99,93,101,100,95,96,101,95,102,101,96,97,102,96,103,102,97,98,103,97,104,103,98,99,104,98]],[[1151,128,0,1151,213,0,1127,222,0,1117,128,363,1117,213,363,1094,222,356,879,128,639,879,213,639,860,222,625,545,128,750,545,213,750,531,222,730,243,128,748,243,213,748,236,222,725,0,128,749,0,213,749,0,222,725,-257,128,792,-257,213,792,-250,222,769,-577,128,794,-577,213,794,-563,222,775,-893,128,649,-893,213,649,-874,222,635,-1085,128,353,-1085,213,353,-1062,222,345,-1093,128,0,-1093,213,0,-1069,222,0,-964,128,-313,-964,213,-313,-941,222,-306,-772,128,-561,-772,213,-561,-753,222,-547,-548,128,-754,-548,213,-754,-534,222,-735,-286,128,-880,-286,213,-880,-279,222,-858,0,128,-907,0,213,-907,0,222,-883,272,128,-836,272,213,-836,264,222,-813,516,128,-710,516,213,-710,502,222,-691,758,128,-550,758,213,-550,738,222,-536,996,128,-324,996,213,-324,973,222,-316,1151,128,0,1151,213,0,1127,222,0],[4,3,0,1,4,0,5,4,1,2,5,1,7,6,3,4,7,3,8,7,4,5,8,4,10,9,6,7,10,6,11,10,7,8,11,7,13,12,9,10,13,9,14,13,10,11,14,10,16,15,12,13,16,12,17,16,13,14,17,13,19,18,15,16,19,15,20,19,16,17,20,16,22,21,18,19,22,18,23,22,19,20,23,19,25,24,21,22,25,21,26,25,22,23,26,22,28,27,24,25,28,24,29,28,25,26,29,25,31,30,27,28,31,27,32,31,28,29,32,28,34,33,30,31,34,30,35,34,31,32,35,31,37,36,33,34,37,33,38,37,34,35,38,34,40,39,36,37,40,36,41,40,37,38,41,37,43,42,39,40,43,39,44,43,40,41,44,40,46,45,42,43,46,42,47,46,43,44,47,43,49,48,45,46,49,45,50,49,46,47,50,46,52,51,48,49,52,48,53,52,49,50,53,49,55,54,51,52,55,51,56,55,52,53,56,52,58,57,54,55,58,54,59,58,55,56,59,55,61,60,57,58,61,57,62,61,58,59,62,58]],[[1021,121,0,1021,208,0,1133,208,0,1133,130,0,1026,121,219,1026,208,219,1135,208,242,1135,130,242,938,121,419,938,208,419,1040,208,464,1040,130,464,772,121,563,772,208,563,863,208,629,863,130,629,568,121,634,568,208,634,643,208,717,643,130,717,369,121,643,369,208,643,425,208,740,425,130,740,200,121,624,200,208,624,235,208,731,235,130,731,62,121,614,62,208,614,73,208,725,73,130,725],[5,4,0,1,5,0,6,5,1,2,6,1,7,6,2,3,7,2,9,8,4,5,9,4,10,9,5,6,10,5,11,10,6,7,11,6,13,12,8,9,13,8,14,13,9,10,14,9,15,14,10,11,15,10,17,16,12,13,17,12,18,17,13,14,18,13,19,18,14,15,19,14,21,20,16,17,21,16,22,21,17,18,22,17,23,22,18,19,23,18,25,24,20,21,25,20,26,25,21,22,26,21,27,26,22,23,27,22,29,28,24,25,29,24,30,29,25,26,30,25,31,30,26,27,31,26]]].map(([v,ix],i)=>Z.geo('lib-canopy-'+i,()=>{
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(ix.flatMap(j=>v.slice(j*3,j*3+3).map(a=>a*.001)),3));
  g.computeVertexNormals();return g;
 })):null;
 const vents=[];
 const cool=(x,y,z,r)=>{
  E.add(W.ME,CY8,x,y,z,r,.26,r,0,0,0,steel);
  if(near)E.add(W.MO,CY8,x,y+.26,z,.84*r,.02,.84*r,0,0,0,SK);
  if(near){
   vents.push({x,y:y+.297,z,r,phase:hash(z,x)*TAU,speed:1.44+.89*hash(x,z)});
   E.add(W.ME,CY8,x,y+.29,z,r*.19,.04,r*.19,0,0,0,pale);
  }
 };
 for(const [dx,dz,w,depth,h] of stacks){
  const x=hx+dx,z=hz+dz,y=E.lowY(x,z,w,depth)-.14,top=y+h;
  const cap=dx===0?steel:alloy;
  E.add(W.MO,chGeo(w,depth,.13),x,y,z,1,h,1,0,0,0,graphite);
  E.box(W.MO,x,y,z,w+.18,.54,depth+.18,0,SK);
  E.box(W.ME,x,top-.29,z,w+.08,.30,depth+.08,0,cap);
  E.box(W.MO,x,top,z,w-.19,.1,depth-.19,0,SK);
 // A second owner uses most of its roof for radiator banks.
 if(dx!==0 && dz<1){
  for(let i=-1;i<=1;i++){
   const u=x+i*.91;
   E.box(W.MO,u,top+.1,z,.8,.36,depth-.51,0,SK);
   if(near)for(const s of [-1,1])E.box(W.ME,u+.39*s,top+.43,z,.053,.085,depth-.5,0,steel);
   if(near)for(let j=-7;j<=7;j++)E.add(W.ME,BOX,u,top+.432,z+j*.215,.72,.042,.18,.52,0,0,alloy);
  }
 }else{
  for(let j=0;j<(dz>1?1:3);j++)for(const side of [-1,1]){
   cool(x+side*.76,top+.1,z+(j-(dz>1?0:1))*1.19,.542);
  }
  for(const s of [-1,1])E.box(W.ME,x+s*.086,top+.115,z,.106,.16,depth-.28,0,steel);
 }
  for(const s of [-1,1]){
   const front=z+s*depth/2;
   const face=(u,a,b,c,d,e,f,m=W.ME)=>E.box(m,x+u,y+a,front+s*b,c,d,e,0,f);
   for(const a of [-1,1]){
    face(a*(w/2-.255),.26,.046,.25,h-.33,.2,cap);
    face(a*(w/2-.255),.48,.15,.046,h-.95,.022,SEAM,W.LT);
   }
   if(near){
    const colors=[steel,SK,alloy,cap,cv('#AD7049')];
    const rows=Math.max(2,Math.round((h-.65)/2.12)),rh=(h-.63)/rows;
    for(let row=0;row<rows;row++)for(let i=0;i<5;i++)
     E.add(W.ME,detail[i],x,y+.34+row*rh,front,w-.69,rh,1,0,s>0?0:PI,0,colors[i]);
   }
   const count=near?10:3;
   for(let j=0;j<count;j++){
    const off=(j/(count-1)-.5)*(depth-.48);
    E.box(W.ME,x+s*(w/2+.042),y+.31,z+off,.132,h-.42,.075,0,cap);
   }
   for(let j=near?1.04:1.18;j<h-.5;j+=near?2.12:4.24){
    if(!near)face(0,j,.11,w-.52,.111,.22,cap);
    if(near)face(-.69,j+.026,.245,.34,.044,.009,CYD,W.LT);
   }
  }
  shadow(x,z,w,depth,0,h,.76);
 }
 for(const side of [-1,1])for(let j=0;j<3;j++){
  const x=hx+side*1.88,yy=1.23+j*2.25;
  E.box(W.ME,x,yy,hz-.4,.98,.41,1.86,0,alloy);
  E.box(W.ME,x,yy+.05,hz+.7,.9,.13,.13,0,steel);
 }
 E.anchors.machine={x:hx,y:10.32,z:hz};E.anchors.hero={...E.anchors.machine,top:10.32,h:10.15,w:3.36};
 // Ten installations share a single rotor mesh. The rotor plane sits below
 // the hub and above the stationary intake. No new objects during animation.
 if(near&&vents.length){
  const pos=[],colors=[];
  for(let i=0;i<7;i++){
   const polar=(r,a,h)=>[r*Math.cos(a+i*TAU/7),h,r*Math.sin(a+i*TAU/7)];
   const a=polar(.14,0,.01),b=polar(.14,.52,-.009),c=polar(.52,.45,-.018),
    d=polar(.754,.19,-.012),e=polar(.751,-.23,.011),f=polar(.49,-.12,.018);
   for(const v of [a,b,c,a,c,f,f,c,d,f,d,e]){
    pos.push(...v);colors.push(...(i===0?cv('#CCA467'):cv('#8A9DA9')));
   }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  const rotors=new THREE.InstancedMesh(g,W.ME,vents.length),o=new THREE.Object3D();
  rotors.name='cooling_rotors';rotors.frustumCulled=false;E.grp.add(rotors);
  rotors.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  function spin(t){
   for(let i=0;i<vents.length;i++){
    const v=vents[i];
    o.position.set(v.x,v.y,v.z);o.scale.setScalar(v.r);
    o.rotation.y=v.phase+t*v.speed;
    o.updateMatrix();rotors.setMatrixAt(i,o.matrix);
   }
   rotors.instanceMatrix.needsUpdate=true;
  }
  spin(0);if(!site.rm)E.anims.push(spin);
 }
 const slabEdge=(x,yt,z,w,dd,c)=>E.box(W.LT,x,yt-.07,z,w+.07,.06,dd+.07,0,c);
 // low windowless blocks on the strict grid (data halls 14-29 m): skirt, edge line, roof units; NEAR: loading bay, ribs, fans, cable trays
 const blocks=[];
 for(let i=-7;i<7;i++)for(let j=-5;j<=5;j++){const dx=(i+.5)*BP_,dz=1.6+j*BP_,x=hx+dx,z=hz+dz,rr=Math.hypot(x,z),a=Math.atan2(z,x);
  if(dx>-7.4&&dx<7.2&&dz>-3.3&&dz<5.8)continue;if(zoneOf(x,z)!=='M'||rr>rOut(a,'M')*.9||rr<pr(a)+1.2)continue;
  if(borderD(x,z)<1.9||pathD(x,z)<1.5||!free(x,z,1.8))continue;blocks.push({x,z,dz,q:Math.hypot(dx,dz*1.2)});}
 blocks.sort((a,b)=>a.q-b.q);blocks.length=Math.min(blocks.length,10);
 for(const b of blocks){const w=1.5+.4*hash(b.x,b.z+3),dd=1.5+.4*hash(b.z,b.x-2),y=E.lowY(b.x,b.z,w+.2,dd+.2)-.2;let h=2+1.8*hash(b.x*.7+1,b.z*.9);if(b.dz>4)h=Math.min(h,2.4);b.y=y;
  const yt=y+h;E.box(W.B,b.x,y,b.z,w,h,dd,0,jc(cv('#1B1F26'),b.x,b.z,.06));E.box(W.B,b.x,y,b.z,w+.16,.34,dd+.16,0,SK);slabEdge(b.x,yt,b.z,w,dd,EDGE2);
  E.box(W.B,b.x-w*.2,yt,b.z+dd*.1,w*.3,.3,dd*.4,0,EQ);E.box(W.B,b.x+w*.22,yt,b.z-dd*.15,w*.26,.32,dd*.3,0,EQ);   // roof units
  if(near){const fz=b.z+dd/2;E.box(W.ME,b.x-w*.15,y+.2,fz+.005,.5,.55,.03,0,cv('#30363E'));E.box(W.LT,b.x-w*.15,y+.77,fz+.01,.5,.025,.03,0,CYD);   // loading door + dim cyan strip
   E.box(W.ST,b.x-w*.15,y+.12,fz+.12,.7,.09,.24,0,cv('#3A3E46'));for(const s of[-1,1])E.box(W.ME,b.x-w*.15+s*.32,y+.2,fz+.2,.03,.14,.03,0,FC);   // dock + guard posts
   for(const s of[-1,1])E.box(W.B,b.x+s*w*.33,y+.34,fz+.004,.04,h-.5,.025,0,G2);
   for(const u of[-.3,0,.3]){for(const s of[-1,1])E.box(W.B,b.x+s*(w/2+.004),y+.34,b.z+u*dd,.025,h-.5,.04,0,G2);E.box(W.B,b.x+u*w,y+.34,b.z-dd/2-.004,.04,h-.5,.025,0,G2);}   // side / rear ribs
   E.box(W.B,b.x,y+h*.55,b.z,w+.03,.025,dd+.03,0,G2);E.add(W.ME,E.G.cyl(8,.8),b.x+w*.3,yt,b.z+dd*.3,.08,.12,.08,0,0,0,FC);
   const nf=2+((hash(b.x+5,b.z)*3)|0);for(let i=0;i<nf;i++){const u1=i<2,fx=u1?b.x-w*.2:b.x+w*.22,fzz=u1?b.z+dd*.1+(i-.5)*dd*.2:b.z-dd*.15+(i-2.5)*dd*.15,fy=yt+(u1?.3:.32),fr=w*(u1?.09:.065);   // roof cooling fans
    E.add(W.ME,CY8,fx,fy,fzz,fr,.04,fr,0,0,0,FC);E.add(W.ME,CY8,fx,fy+.04,fzz,fr*.4,.02,fr*.4,0,0,0,SK);}}
  shadow(b.x,b.z,w,dd,0,h,.55);}
 if(near)for(let i=0;i<blocks.length;i++)for(let j=i+1;j<blocks.length;j++){const a=blocks[i],b=blocks[j],dx=Math.abs(a.x-b.x),dz=Math.abs(a.z-b.z);if(dx+dz>BP_*1.05||dx+dz<1)continue;   // cable trays between neighbours
  const ax=dx>dz,xm=(a.x+b.x)/2,zm=(a.z+b.z)/2,gy=H(xm,zm)-.05,ty=Math.max(a.y,b.y)+1.4;if(pathD(xm,zm)<.5)continue;
  E.box(W.ME,xm,ty,zm,ax?1.1:.14,.04,ax?.14:1.1,0,FC);E.box(W.LT,xm,ty+.04,zm,ax?1.1:.02,.015,ax?.02:1.1,0,CYD);E.box(W.ME,xm,gy,zm,.04,ty-gy,.04,0,FC);}
 // Elevated paired supply/return lines. Remain inside the machine parcels.
 const busPath=[[-11.1,-.33],[-11.1,-1.8],[-11.1,-4.32],[-8.85,-4.32]];
 if(near)for(const path of [busPath,[[-4.1,-7.45],[.41,-7.45],[.41,-11.1],[2.67,-11.1],[2.67,-8.74]]]){
  for(let j=1;j<path.length;j++){
   const [x,z]=path[j-1],[xx,zz]=path[j],len=Math.hypot(x-xx,z-zz),yaw=-Math.atan2(zz-z,xx-x);
   E.box(W.ME,(x+xx)/2,1.55,(z+zz)/2,len+.27,.15,.56,yaw,alloy);
   for(const side of [-1,1])lb(W.ME,(x+xx)/2,(z+zz)/2,yaw,0,side*.147,1.71,len+.17,.12,.127,pale);
   for(let m=0;m<len;m+=1.2)lb(W.ME,(x+xx)/2,(z+zz)/2,yaw,m-len/2,0,0,.16,1.55,.28,steel);
  }
 }
 // Mixed district. Terraces for human visitors and landing pads for
 // temporary bodies. The tall buildings share a bridge within this zone.
 const pearl=cv('#E2DAC0'),brassDeck=cv('#AE8158'),lagoon=cv('#14667A'),jade=cv('#3E6747');
 const oval=(mat,x,y,z,r,h,d,c,n=near?18:8)=>E.add(mat,E.G.cyl(n,1),x,y,z,r,h,d,0,0,0,c);
 const LX=[[-5.48,6.39,4.36,1.24],[-2.49,7.12,6.25,1.18],[-2.47,10.12,2.26,1.04],[3.55,5.44,1.51,.86]];
 const terraceTrim=near?cv('#E2DAC0',.76):pearl; // local highlight control on stacked terraces
 for(const [x,z,h,r0] of LX){
  const y=H(x,z),floors=Math.round(h/.78);
  oval(W.ST,x,y-.12,z,r0+.12,.4,r0+.08,STN);
  oval(W.B,x,y+.24,z,r0*.68,h-.21,r0*.65,lagoon);
  const ribs=near?18:4;
  for(let j=0;j<ribs;j++){
   const a=TAU*j/ribs;
   E.box(W.ME,x+r0*.68*Math.cos(a),y+.27,z+r0*.65*Math.sin(a),.046,h-.24,.045,0,j%3?brassDeck:terraceTrim);
  }
  for(let j=0;j<=floors;j++){
   if(!near&&j%2===1&&j<floors)continue;
   const t=j/floors,a=4.3*t,dy=y+.25+(h-.25)*t;
   if(!near){
    oval(W.ME,x,dy,z,r0,.13,r0*.94,terraceTrim);
    if(j===floors)oval(W.FO,x,dy+.13,z,r0*.87,.12,r0*.82,jade);
    continue;
   }
   const yaw=.46*j+.43*x;
   const deck=(id,mat,col,off=0)=>E.add(mat,detail[id],x,dy,z,r0,1,r0,0,yaw-off,0,col);
   deck(5,W.ST,cv('#B5AD99'));
   deck(6,W.ME,cv('#795A3F'));
   for(const arc of [0,PI]){
    deck(7,W.FO,jade,arc);
    for(let l=0;l<5;l++){
     const u=arc+.09+.236*l,theta=u-yaw;
     const rr=r0*(.90+.147*Math.cos(2*u)+.084*Math.sin(3*u+.35));
     const h1=.09+.121*hash(x+j*4,l+arc);
     E.add(W.FO,E.G.ico(0),x+rr*Math.cos(theta),dy+.21,z+rr*Math.sin(theta),.15,h1,.145,0,u,0,cv(['#48653C','#68833F','#345749','#749251','#436643'][l]));
    }
   }
  }
  // Bronze vertical shades and an open, planted roof pavilion
  oval(W.FO,x,y+h+.09,z,.72*r0,.1,.72*r0,jade);
  oval(W.B,x,y+h+.17,z,.43*r0,.37,.43*r0,lagoon);
  oval(W.ME,x,y+h+.54,z,.62*r0,.045,.58*r0,cv('#987348'));
  if(near){
   E.add(W.B,E.G.cyl(16,.64),x,y+h+.585,z,.53*r0,.14,.50*r0,0,0,0,cv('#295563'));
   oval(W.ME,x,y+h+.725,z,.34*r0,.024,.32*r0,brassDeck);
   oval(W.B,x,y+h+.749,z,.29*r0,.018,.27*r0,lagoon);
   for(let k=0;k<8;k++){
    const a=k*TAU/8;
    E.add(W.ME,BOX,x+.432*r0*Math.sin(a),y+h+.658,z+.413*r0*Math.cos(a),.025,.025,.237*r0,.59,a,0,brassDeck);
   }
  }
  if(near)for(let j=0;j<12;j++){
   const a=j*TAU/12;
   E.box(W.ME,x+.5*r0*Math.sin(a),y+h+.16,z+.5*r0*Math.cos(a),.037,.39,.045,a,brassDeck);
   if(j%3===0)E.box(W.ME,x+.70*r0*Math.sin(a),y+.23,z+.68*r0*Math.cos(a),.073,h-.09,.085,a,cv('#AE7950'));
  }
  shadow(x,z,2*r0,2*r0,0,h,.59);
 }
 for(const [i,j,y] of [[0,1,2.52],[1,2,1.62]]){
  const [x,z]=LX[i],[xx,zz]=LX[j],len=Math.hypot(x-xx,z-zz),rot=-Math.atan2(zz-z,xx-x);
  const beam=(mat,off,dy,w,h,c)=>lb(mat,(x+xx)/2,(z+zz)/2,rot,0,off,y+dy+(H(x,z)+H(xx,zz))/2,len-1.25,h,w,c);
  beam(W.ST,0,0,.57,.10,pearl);beam(W.B,0,.1,.46,.32,lagoon);
  beam(W.ME,0,.42,.56,.053,pearl);
  for(const side of [-1,1])beam(W.LT,.24*side,.12,.024,.045,AMB);
 }
 // Stepped swimming lake with timber jetty and seats on the mixed side.
 const px=2.76,pz=8.53;
 const grade=(x,z,w,d)=>Math.max(H(x,z),H(x-w,z-d),H(x+w,z-d),H(x-w,z+d),H(x+w,z+d));
 const poolY=grade(px,pz,1.84,2.18),poolBase=E.lowY(px,pz,3.68,4.36)-.06;
 oval(W.ST,px,poolBase,pz,1.84,poolY+.115-poolBase,2.18,STN);
 oval(W.ST,px,poolY+.116,pz,1.73,.04,2.05,pearl);
 oval(W.B,px,poolY+.16,pz,1.62,.021,1.95,cv('#167689'));
 oval(W.B,px,poolY+.182,pz,1.40,.005,1.67,cv('#125468'));
 for(let i=0;i<10;i++){
  E.box(W.WD,px-1.86+.112*i,poolY+.185,pz+.35,.109,.049,.58,0,brassDeck);
  if(near)E.box(W.LT,px+.53*Math.cos(i*4),poolY+.19,pz+.97*Math.sin(i*4),.11+.12*hash(3,i),.008,.014,0,[.15,.39,.45]);
 }
 // A privately owned server lot wedged into the leisure district, with
 // bays for bodies between outings. The nearby house retains its old roof.
 for(const [x,z,dy] of [[-6.97,4.47,3.54],[-6.04,4.49,2.65]]){const lotY=E.lowY(x,z,.84,1.04);
  E.box(W.MO,x,lotY+.05,z,.84,dy,1.04,0,graphite);
  for(const side of [-1,1]){
   E.box(W.ME,x+.392*side,lotY+.05,z,.074,dy+.06,1.07,0,steel);
   E.box(W.LT,x+.312*side,lotY+.16,z+.526,.028,dy-.18,.019,0,CYD);
  }
  for(let j=1;j<dy/.34;j++)E.box(W.ME,x,lotY+j*.34,z+.53,.81,.052,.049,0,alloy);
 }
 const lodgeX=-7.43,lodgeZ=6,lodgeY=E.lowY(lodgeX,lodgeZ,1.16,.92);
 E.box(W.ST,lodgeX,lodgeY+0,lodgeZ,1.16,.71,.92,0,cv('#C49A68'));
 E.add(W.RF,E.prism(),lodgeX,lodgeY+.71,lodgeZ,1.32,.399,1.09,0,0,0,cv('#8C5343'));
 for(let i=-1;i<=1;i++){
  E.box(W.ME,lodgeX+i*.34,lodgeY+.12,lodgeZ+.47,.303,.48,.08,0,graphite);
  E.box(W.LT,lodgeX+i*.34,lodgeY+.54,lodgeZ+.516,.245,.037,.02,0,SEAM);
  if(i===0||!near)continue;
  const x=lodgeX+i*.34;
  E.add(W.ME,CY8,x,lodgeY+.235,lodgeZ+.532,.076,.125,.052,0,0,0,pearl);
  E.add(W.ME,E.G.ico(0),x,lodgeY+.41,lodgeZ+.534,.064,.06,.063,0,0,0,pearl);
  for(const s of [-1,1]){
   E.box(W.ME,x+s*.045,lodgeY+.14,lodgeZ+.54,.036,.108,.038,0,steel);
   E.box(W.ME,x+s*.098,lodgeY+.226,lodgeZ+.54,.033,.11,.041,0,brassDeck);
  }
 }
 // Three uploaded friends borrow different winged bodies. All articulated
 // silhouettes use one shared mesh and one matrix per flyer, with banked turns.
 const vertices=[],colors=[];
 function facet(a,b,c,col){
  for(const p of [a,b,c,c,b,a]){vertices.push(...p);colors.push(...col)}
 }
 const wingWhite=cv('#DFDDD2'),wingGold=cv('#E6A24F'),wingTip=cv('#14566A');
 for(const s of [-1,1]){
  const nose=[0,.07,.43],eye=[s*.071,.071,.28],chest=[s*.107,.02,.085],
   crown=[0,.145,.25],keel=[0,-.05,.18],tail=[0,.032,-.33],
   wrist=[s*.455,.209,.23],elbow=[s*.38,.135,-.175],tip=[s*.997,.043,-.27];
  facet(nose,eye,crown,wingGold);facet(nose,keel,eye,wingGold);
  facet(crown,eye,chest,wingTip);facet(eye,chest,keel,wingWhite);
  facet(chest,keel,tail,wingWhite);facet(chest,crown,tail,brassDeck);
  facet(chest,wrist,elbow,wingWhite);facet(chest,elbow,tail,wingWhite);
  facet(wrist,tip,[s*.77,.05,-.09],wingGold);
  for(let j=0;j<4;j++){
   const t=j/4;
   facet(wrist,[s*(.4+t*.6),.11-.07*t,-.215-t*.18],[s*(.53+t*.6),.108-.07*t,-.19-t*.12],j===3?wingTip:wingWhite);
  }
  facet(tail,[s*.186,.087,-.51],[s*.048,.06,-.14],wingGold);
 }
 const wing=new THREE.BufferGeometry();
 wing.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));wing.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));wing.computeVertexNormals();
 const skyMat=new THREE.MeshBasicMaterial({vertexColors:true});
 skyMat.name='flight_light';
 const trio=new THREE.InstancedMesh(wing,skyMat,3),body=new THREE.Object3D();
 trio.name='flight';trio.frustumCulled=false;E.grp.add(trio);
 function fly(t){
  for(let i=0;i<3;i++){
   const a=t*.40+i*.81+.355,ca=Math.cos(a),sa=Math.sin(a),r=2.17-.25*i;
   body.position.set(px+r*ca,poolY+2.34+.53*i+.24*Math.sin(2*a),pz+1.79*sa);
   body.rotation.set(-.145*Math.cos(2*a),Math.atan2(-r*sa,1.79*ca),.33+.24*Math.sin(a),'YXZ');
   body.scale.setScalar(.57+.074*i);body.updateMatrix();trio.setMatrixAt(i,body.matrix);
  }
  trio.instanceMatrix.needsUpdate=true;
 }
 fly(0);if(!site.rm)E.anims.push(fly);
 // ---- trees: conifer = 2 stacked 7-sided cones, broadleaf = 2-3 icosahedron blobs; 7-14 m ----
 const TC=[cv('#2E423E'),cv('#3A4630'),cv('#34443A')],TRK=cv('#3A2E26');
 // Use the foliage batch for rounded, slightly irregular garden hedges.
 // The indexed crown is smoothed before expanding it for the atlas merger.
 const leafGeometry=(g,seed)=>{
  const p=g.attributes.position,n=g.attributes.normal;
  for(let j=0;j<p.count;j++){
   const x=p.getX(j),y=p.getY(j),z=p.getZ(j),s=.93+.16*hash(17*x+7*y,23*z+seed);
   p.setXYZ(j,s*x,s*y,s*z);
   const dir=new THREE.Vector3(x+n.getX(j)*.29,y+n.getY(j)*.29,z+n.getZ(j)*.29).normalize();
   n.setXYZ(j,dir.x,dir.y,dir.z);
  }
  return g;
 };
 const buds=near?leafGeometry(new THREE.IcosahedronGeometry(1,0),0):null;
 function hedge(x,z,angle){
  const seed=hash(x,z);
  const g=Z.geo('hedge'+Math.floor(seed*7),()=>{
   const points=[],faces=[];
   for(let i=0;i<=6;i++){
    const u=i/6-.5,k=.8+.35*hash(i,Math.floor(seed*7)),h=k*(i===0||i===6?.81:1);
    for(const [v,w] of [[0,-.43],[.73,-.56],[1,0],[.71,.56],[0,.43]])points.push(u,h*v,k*w);
    if(i)for(let j=0;j<4;j++){
     const a=(i-1)*5+j;faces.push(a,a+1,a+5,a+1,a+6,a+5);
    }
   }
   for(let j=1;j<4;j++)faces.push(0,j,j+1,30,31+j,30+j);
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
   geo.setIndex(faces);return geo;
  });
  // Blend face normals with the radiused cross section. Keep end caps flat.
  if(!g.userData.soft){
   const p=g.attributes.position,n=g.attributes.normal;
   for(let i=0;i<n.count;i++)if(Math.abs(n.getX(i))<.97){
    const v=new THREE.Vector3(n.getX(i),n.getY(i)+1.6*Math.max(0,p.getY(i)-.48),n.getZ(i)+2*p.getZ(i)).normalize();
    n.setXYZ(i,v.x,v.y,v.z);
   }
   g.userData.soft=true;
  }
  E.add(W.FO,g,x,H(x,z)+.014,z,1.54,.21,.185,0,angle,0,jc(cv('#496536'),x,z,.24));
 }
 const tree=(x,z)=>{const t=n=>hash(x*2.3+n*5.7,z*1.9-n*2.1),ht=.9+.85*t(1),ty=H(x,z)-.04,tk=.25+.15*t(2),con=t(3)<.45,c=jc(con?TC[0]:TC[1+((t(4)*2)|0)],x,z,.12);
  if(con){const cr1=.25+.1*t(5),hc=ht-tk;E.box(W.WD,x,ty,z,.06,tk+.1,.06,0,TRK);E.add(W.FO,E.G.cone(7),x,ty+tk,z,cr1,hc*.62,cr1,0,t(6)*TAU,0,c);E.add(W.FO,E.G.cone(7),x,ty+tk+hc*.38,z,cr1*.68,hc*.62,cr1*.68,0,t(7)*TAU,0,mx(c,[.3,.36,.34],.25));}
  else{const nb=near?5:2+(t(5)>.5?1:0),cr1=.25+.12*t(6);E.box(W.WD,x,ty,z,.07,ht-cr1,.07,0,TRK);
   for(let i=0;i<nb;i++){const a=t(7+i)*TAU,o=i?cr1*.6:0,rr=cr1*(i?.7:1);E.add(W.FO,near?buds:E.G.ico(0),x+Math.cos(a)*o,ty+ht-cr1*(i?1.15+.62*t(16+i):1),z+Math.sin(a)*o,rr,rr*(.77+.4*t(30+i)),rr,0,a,0,i?mx(c,[.2,.26,.2],.3):c);}}
  shadow(x,z,.6,.6,0,ht,.42);};
 // ---- human-only zone: 4 house variants by position hash (gable / hipped / L-shaped / flat modern), 1-2 storeys, warm plaster ----
 // High street and shared green. Paired houses face the paths, with a hedge
 // and pollarded trees at each plot end. Roof solar arrays remain legal.
 const orchard=(x,z,size)=>{
  const y=H(x,z);
  if(near)E.add(W.WD,E.G.cyl(5,.78),x,y,z,.071*size,.75*size,.071*size,0,0,0,TRK);
  const hue=hash(x,z)>.32?cv('#557339'):cv('#909548');
  for(let j=0;j<(near?5:1);j++){
   const a=j*2.4,rad=j?.29*size:0,b=near?(j?.30:.43):.51;
   E.add(W.FO,near?buds:E.G.ico(0),x+Math.cos(a)*rad,y+size*(near?(j?.81:1.075):.74),z+Math.sin(a)*rad,b*size,b*size,b*size,0,a,0,jc(hue,j+x,z,.27));
  }
  shadow(x,z,.67,.67,0,1,.38,1);
 };
 const LH=[];
 for(const [x,front,rows] of [[6.5,1,[-5,-3.3,-1.6,.1,1.8,3.5]],[8.9,-1,[-5,-3.3,1.8,3.5]],[10.62,1,[-5,-3.3,-1.6,.1,1.8,3.5]],[12.81,-1,[-3.3,-1.6,.1,1.8]]]){
  for(const z of rows)LH.push({x,z,ry:front*PI/2});
 }
 // Traditional hardcourt in the gap between two blocks
 const courtY=grade(8.94,-.75,.79,1.61),courtBase=E.lowY(8.94,-.75,1.58,3.22)-.04;
 const court=(u,v,w,d,c,h=.083)=>E.box(W.ST,8.94+u,courtY+h,-.75+v,w,.016,d,0,c);
 E.box(W.ST,8.94,courtBase,-.75,1.57,courtY+.099-courtBase,3.22,0,cv('#38665D'));
 for(const side of [-1,1]){
  court(.60*side,0,.019,2.77,pearl,.103);court(0,1.38*side,1.22,.021,pearl,.103);
  court(0,.88*side,1.21,.016,pearl,.103);
 }
 court(0,0,.012,1.75,pearl,.105);
 E.box(W.ME,8.94,courtY+.11,-.75,1.4,.116,.015,0,steel);
 court(0,0,1.4,.021,pearl,.226);
 for(let j=0;j<6;j++){
  orchard(5.42,-4.7+j*1.59,.75+.3*hash(j,1));
  orchard(11.7,-4.72+j*1.68,.67+.18*hash(j,2));
  if(j<5)orchard(7.61,-4.19+j*1.68,.69);
 }
 for(const [x,z] of [[10,4.86],[8.8,5.08],[7.5,4.9],[6.21,5.05],[9.28,-6.26],[7.68,-6.32],[6.17,-6.35],[4.84,-2.62],[4.85,-1.5],[4.85,-.44],[4.94,.61],[4.87,1.68]])orchard(x,z,.91);
 const PL6=['#9A8870','#8E8274','#A39078','#86796A','#9C8E80','#7E6E5C'].map(h=>cv(h)),RFC=['#73534A','#AA6341','#95523B'].map(h=>cv(h));   // plaster / timber; slate, clay, dark timber
 for(const L of LH){const hs=n=>hash(L.x*1.3+n*7.13,L.z*.7-n*3.31),sc=.88+.24*hs(1),v=(hs(2)*4)|0,two=hs(3)<.4;
  let w=Math.min(1.3,(.9+.3*hs(4))*sc);const dd=Math.min(.95,(.68+.2*hs(5))*sc);if(v===2)w=Math.min(w,1.1);
  const e=two?.8+.05*hs(6):.45+.07*hs(6),rise=.28+.17*hs(7),rot=L.ry+(hs(8)-.5)*.06,y=E.lowY(L.x,L.z,1.3,1.3)-.06,hh=e+.06,yt=y+hh,
   wc=jc(PL6[(hs(10)*6)|0],L.x,L.z,.06),rc=jc(RFC[(hs(11)*3)|0],L.x,L.z,.07);
  E.box(W.ST,L.x,y,L.z,w,hh,dd,rot,wc);
  if(v===0||v===2)E.add(W.RF,E.prism(),L.x,yt,L.z,w*1.08,rise,dd*1.14,0,rot,0,rc);
  else if(v===1)E.add(W.RF,PYR,L.x,yt,L.z,w*1.1,rise*1.1,dd*1.14,0,rot,0,rc);   // hipped = 4-sided pyramid
  else{E.box(W.ST,L.x,yt,L.z,w*1.04,.06,dd*1.06,rot,cv('#A8A296'));const p=E.L2W(L.x,L.z,rot,w*.2,0);E.add(W.ME,BOX,p[0],yt+.07,p[1],w*.45,.03,dd*.62,.2,rot,0,cv('#2A3442'));}   // flat roof + PV panel
  if(v===2){const p=E.L2W(L.x,L.z,rot,w*.24,dd*.5),wl=.62*sc,ww=w*.48;E.box(W.ST,p[0],y,p[1],wl,hh-.06,ww,rot+PI/2,wc);E.add(W.RF,E.prism(),p[0],yt-.06,p[1],wl*1.08,rise*.85,ww*1.14,0,rot+PI/2,0,rc);}   // L wing
  if(near){let p=E.L2W(L.x,L.z,rot,-w*.24,dd/2+.012);E.box(W.WD,p[0],y+.06,p[1],.14,.27,.03,rot,cv('#3E3028'));   // door
   p=E.L2W(L.x,L.z,rot,-w*.24,dd/2+.14);E.box(W.ST,p[0],y,p[1],.3,.1,.24,rot,STN);E.box(W.WD,p[0],y+.36,p[1],.32,.03,.26,rot,rc);   // porch step + canopy
   for(let i=0;i<3;i++){const q=E.L2W(L.x,L.z,rot,-w*.24+.03*(i%2),dd/2+.36+i*.13);E.box(W.ST,q[0],H(q[0],q[1])-.035,q[1],.1,.1,.08,rot,STN);}   // stepping stones
   if(v<3){E.box(W.WD,L.x,yt-.012,L.z,w*1.14,.024,dd*1.2,rot,mx(rc,[.2,.18,.16],.4));for(const s of[-1,1])lb(W.WD,L.x,L.z,rot,0,s*dd*.6,yt-.04,w*1.14,.035,.018,FB);}   // eaves overhang + fascia boards
   for(const s of[-1,1])for(let fl=0;fl<(two?2:1);fl++)for(const u of[-.3,.04,.32]){if((s>0&&!fl&&u<-.2)||(v===2&&s>0&&u>0)||d()<.3)continue;const q=E.L2W(L.x,L.z,rot,u*w,s*(dd/2+.012)),wy=y+.24+fl*S;
    E.box(W.LT,q[0],wy,q[1],.12,.13,.03,rot,AMB);lb(W.ST,L.x,L.z,rot,u*w,s*(dd/2+.006),wy-.02,.17,.17,.03,FB);E.box(W.ST,q[0],wy-.025,q[1],.19,.02,.05,rot,FB);   // warm window + frame + sill
    for(const e2 of[-1,1])lb(W.WD,L.x,L.z,rot,u*w+e2*.085,s*(dd/2+.01),wy,.035,.13,.02,rc);}   // shutters
   // Windows on the previously blind side elevations, set behind projecting sills.
   for(const side of [-1,1]){
    const face=(mat,off,z,dy,depth,h,span,c)=>lb(mat,L.x,L.z,rot,side*(w/2+off),z,y+dy,depth,h,span,c);
    const z=(side>0?-.13:.1)*dd;
    for(let floor=0;floor<(two?2:1);floor++){
     const base=.208+floor*S;
     face(W.WD,.009,z,base,.035,.198,.226,cv('#504337'));
     face(W.LT,.028,z,base+.022,.009,.155,.187,hs(56+floor+side)>.56?AMB:[.048,.086,.115]);
     face(W.ST,.036,z,base-.025,.095,.033,.258,FB);
     if(floor===0&&hs(32+side)>.42)face(W.FO,.068,z,base+.008,.066,.063,.22,cv('#536542'));
    }
   }
   // Ridge flashings and paired attic lights facing both ends of gabled homes.
   if(v===0||v===2){
    lb(W.RF,L.x,L.z,rot,0,0,yt+rise-.033,w*1.11,.05,.074,rc);
    for(const side of [-1,1]){
     lb(W.WD,L.x,L.z,rot,side*w*.544,0,yt+.045,.032,.162,.162,cv('#4B352C'));
     lb(W.LT,L.x,L.z,rot,side*(w*.544+.019),0,yt+.069,.015,.105,.105,AMB);
    }
   }
   if(v<3){p=E.L2W(L.x,L.z,rot,w*.27,-dd*.12);E.box(W.ST,p[0],yt,p[1],.1,rise*.7+.14,.1,rot,cv('#6A6058'));E.box(W.ST,p[0],yt+rise*.7+.14,p[1],.13,.025,.13,rot,cv('#8A8076'));}   // chimney + cap
   else{p=E.L2W(L.x,L.z,rot,-w*.28,dd*.2);E.add(W.FO,E.G.ico(0),p[0],yt+.14,p[1],.1,.09,.1,0,0,0,cv('#3A4836'));E.box(W.ME,L.x,yt+.06,L.z,w*1.02,.1,.015,rot,cv('#6A707A'));}   // terrace planter + rail
   // garden items by position hash: bench / shed / vegetable bed / rain barrel
   const gi=(kk,lx,lz)=>{const q=E.L2W(L.x,L.z,L.ry,lx,lz),gy=H(q[0],q[1])-.03;
    if(kk===0)bench(q[0],q[1],L.ry);
    else if(kk===1){E.box(W.WD,q[0],gy,q[1],.3,.24,.26,L.ry,cv('#5A4A3C'));E.add(W.RF,E.prism(),q[0],gy+.24,q[1],.34,.1,.3,0,L.ry,0,rc);}
    else if(kk===2)for(let i=0;i<3;i++){const b=lb(W.WD,q[0],q[1],L.ry,0,(i-1)*.11,gy,.42,.035,.08,cv('#3A3028'));E.box(W.FO,b[0],gy+.035,b[1],.38,.03,.04,L.ry,jc(cv('#4A5C38'),b[0],b[1],.2));}
    else{E.add(W.WD,CY8,q[0],gy,q[1],.06,.17,.06,0,0,0,cv('#5A4636'));E.add(W.ME,CY8,q[0],gy+.17,q[1],.065,.012,.065,0,0,0,cv('#3A3E46'));}};
   const g0=(hs(12)*4)|0;gi(g0,-.62,-.62);if(hs(13)<.6)gi((g0+1+((hs(14)*3)|0))%4,.62,-.62);
   const fen=hs(15)<.4;   // 40 %: picket / low stone fence on the street side instead of the hedge
   for(const s of[-1,1]){p=E.L2W(L.x,L.z,L.ry,0,s*.78);
    if(fen&&s>0){if(hs(16)<.5){for(let i=0;i<20;i++){const q=E.L2W(L.x,L.z,L.ry,(i-9.5)*.08,.78);E.box(W.WD,q[0],H(q[0],q[1])-.03,q[1],.03,.17,.02,L.ry,FB);}
      for(const yy of[.05,.12])E.box(W.WD,p[0],H(p[0],p[1])-.03+yy,p[1],1.56,.02,.012,L.ry,FB);}
     else for(let i=0;i<7;i++){const q=E.L2W(L.x,L.z,L.ry,(i-3)*.225,.78);E.box(W.ST,q[0],H(q[0],q[1])-.04,q[1],.215,.1+.04*hash(q[0],q[1]),.1,L.ry,jc(STN,q[0],q[1],.15));}}
    else hedge(p[0],p[1],L.ry);
    p=E.L2W(L.x,L.z,L.ry,s*.78,0);hedge(p[0],p[1],L.ry+PI/2);}}   // plot hedges (ground lines carry them at MID)
  shadow(L.x,L.z,w,dd,rot,e+rise*.5,.48);
  if(r()<.24){const p=E.L2W(L.x,L.z,L.ry,(r()<.5?-1:1)*.57,.57);tree(p[0],p[1]);}
  if(hash(L.x*1.3,L.z*.7)<.3)E.glow(L.x,y+e*.6,L.z,.5,'#D9A066',.42,null);}
 // ---- shared market: chamfered pale stone hall with barrel-vault rows, arcade pavilion, stall ring, warm-white lamps ----
 let nSt=0;{const ry=-(kA+PI/2),y=E.lowY(0,0,6,6)-.1,hh=HALL[2]+.1,yt=y+hh,HB=cv('#A69E90'),MK8=mx(MKL,[0,0,0],.2);
  E.add(W.ST,chGeo(HALL[0],HALL[1],.15),0,y,0,1,hh,1,0,ry,0,HB);E.box(W.ST,0,y,0,HALL[0]+.2,.22,HALL[1]+.2,ry,cv('#6E675C'));   // hall + plinth
  // Iron and glass exchange. Two masonry wings carry a raised central nave.
  // Dimensions remain inside the original plinth. +v and -v both have entries.
  const copper=cv('#387274'),brass=cv('#C49A61'),iron=cv('#233643'),
   glass=cv('#305261'),limestone=cv('#CCB995'),dark=cv('#273037');
  const part=(m,u,v,h,w,b,d,c)=>lb(m,0,0,ry,u,v,h,w,b,d,c);
  const at=(u,v,h)=>{const p=E.L2W(0,0,ry,u,v);return [p[0],h,p[1]];};
  const girder=(a,b,t,c)=>Z.beam(E,W.ME,...a,...b,t,c);
  const disc=(m,v,h,r,d,c)=>{
   const p=at(0,v,h);
   E.add(m,E.G.cyl(near?24:12,1),...p,r,d,r,Math.sign(v)*PI/2,ry,0,c);
  };
  // Open arc sweep. End caps are separate fanlights so that the roof ribs
  // never close the windows. Cylinders are oriented along the local v axis.
  const shell=Z.geo('exchange_shell'+(near?1:0),()=>{
   const g=new THREE.CylinderGeometry(.5,.5,1,near?16:8,1,true,-PI/2,PI);
   g.rotateX(-PI/2);return g;
  });
  const roof=(u,v,h,w,rise,d,c,m=W.RF,cap=false)=>{
   E.add(m,cap?VAULT:shell,...at(u,v,h),w,2*rise,d,0,ry,0,c);
  };
  for(const [u,w,h,rise] of [[-2.17,1.66,yt,.52],[2.17,1.66,yt,.52],[0,2.74,yt+.75,.98]]){
   const main=u===0;
   if(main){
    part(W.ME,0,0,yt,w-.08,.75,2.81,iron);
    part(W.LT,0,0,yt+.18,w-.065,.4,2.82,[.29,.156,.07]);
    if(near)for(const side of [-1,1]){
     part(W.ME,0,side*1.425,yt+.44,w-.03,.035,.06,iron);
     part(W.ME,0,side*1.43,yt+.116,w,.052,.12,brass);
    }
    part(W.ST,0,0,h-.125,w+.12,.125,2.98,limestone);
    if(near)for(const s of [-1,1])for(let j=-4;j<=4;j++)part(W.ME,j*.26,s*1.427,yt+.16,.045,.44,.06,iron);
    if(near)for(const side of [-1,1])for(let j=-4;j<=4;j++)
     part(W.ME,side*1.35,j*.32,yt,.045,.72,.055,iron);
   }
   roof(u,0,h,w,rise,2.94,copper);
   part(W.ME,u,0,h+rise-.09,w*.235,.16,2.64,iron);
   part(W.LT,u,0,h+rise,w*.24,.128,2.64,[.64,.4,.16]);
   part(W.RF,u,0,h+rise+.128,w*.31,.063,2.8,copper);
   if(near)for(let j=-4;j<=4;j++){
    roof(u,j*.355,h,w+.025,rise+.018,.038,j%2?iron:brass,W.ME);
    if(Math.abs(j)<4)part(W.ME,u,j*.355,h+rise,w*.26,.14,.038,iron);
   }
   for(const side of [-1,1]){
    const z=side*1.478;
    // Half-disc window, radial ironwork and ring moulding
    roof(u,z,h,w,rise,.028,glass,W.B,true);
    roof(u,side*1.5,h,w+.04,rise+.03,.105,brass,W.ME);
    part(W.ST,u,z,h-.06,w,.077,.19,limestone);
    if(near){
     const spokes=main?12:8;
     for(let j=1;j<spokes;j++){
      const a=j*PI/spokes;
      girder(at(u,side*1.51,h),at(u+Math.cos(a)*w*.5,side*1.51,h+Math.sin(a)*rise),.031,brass);
     }
     roof(u,side*1.51,h,w*.69,rise*.69,.045,brass,W.ME);
    }
    if(!main)continue;
    for(const s of [-1,1]){
     part(W.ST,s*1.32,z,y,.17,h-y+.08,.23,limestone);
     part(W.ST,s*1.32,z,h-.11,.28,.22,.31,brass);
    }
    const clockY=h+.15;
    disc(W.ME,z,clockY,.425,.24,iron);
    disc(W.ME,z,clockY,.377,.27,brass);
    disc(W.LT,z,clockY,.325,.29,[.94,.67,.32]);
    if(near){
     const v=side*1.782;
     for(let k=0;k<12;k++){
      const a=k*TAU/12,P=r=>at(r*Math.sin(a),v,clockY+r*Math.cos(a));
      girder(P(.255),P(.303),.019,iron);
     }
     girder(at(0,v,clockY),at(side*.195,v,clockY+.12),.03,dark);
     girder(at(0,v,clockY),at(-side*.135,v,clockY+.083),.038,dark);
    }
   }
  }
  for(const side of [-1,1]){
   // Glazed doors, shaded arcades and a central projecting portico.
   if(near)for(let j=-4;j<=4;j++){
    const u=j*.63,entry=Math.abs(j)<2;
    part(W.ME,u,side*1.416,y+.14,.56,1.24,.046,iron);
    part(W.LT,u,side*1.45,y+.23,.45,.77,.024,entry?[.36,.215,.095]:[.078,.10,.118]);
    if(near){
     part(W.LT,u,side*1.47,y+.84,.42,.11,.024,MK8);
     part(W.ME,u,side*1.47,y+.2,.04,.88,.03,iron);
     part(W.ME,u,side*1.47,y+.78,.5,.047,.035,iron);
     if(!entry){
      part(W.WD,u,side*1.51,y+.19,.5,.26,.18,dark);
      part(W.WD,u,side*1.51,y+.45,.53,.035,.19,brass);
     }
     part(W.ST,u,side*1.45,y+1.29,.58,.065,.13,limestone);
    }
   }
   part(W.RF,0,side*1.7,y+1.12,5.91,.08,.59,copper);
   part(W.ME,0,side*1.99,y+1.09,5.92,.085,.05,brass);
   part(W.RF,0,side*1.83,y+1.19,2.04,.073,.83,iron);
   part(W.LT,0,side*2.24,y+1.17,2.02,.05,.043,MKL);
   part(W.ST,0,side*1.8,y+.1,1.85,.107,.83,limestone);
   for(let j=-5;j<5;j++){
    const u=(j+.5)*.63,front=Math.abs(j+.5)===1.5;
    const v=side*(front?2.14:1.91);
    part(W.ME,u,v,y,.085,front?1.21:1.12,.09,iron);
    if(near){
     part(W.ST,u,v,y,.16,.32,.16,limestone);
     part(W.ME,u,v,y+1,.14,.13,.14,brass);
     for(const s of [-1,1])girder(at(u,v,y+.84),at(u+s*.205,v,y+1.12),.038,brass);
    }
   }
   // Side elevations, with masonry piers and deep-set windows.
   if(near)for(let j=-2;j<=2;j++){
    const v=j*.50;
    part(W.ME,side*3.015,v,y+.29,.054,1.13,.38,iron);
    if(near){
     part(W.B,side*3.055,v,y+.4,.033,.89,.28,glass);
     part(W.ME,side*3.08,v,y+.91,.04,.04,.34,brass);
     part(W.ST,side*3.05,v,y+.27,.19,.09,.44,limestone);
    }
   }
  }
  shadow(0,0,HALL[0],HALL[1],ry,3.35,.6);
  if(near){
   for(const[u,v2,r2]of[[-1.2,-2.3,0],[1.2,-2.3,0],[-3.5,.9,1],[3.5,-.9,1],[-3.5,-.9,1],[3.5,.9,1]]){const p=E.L2W(0,0,ry,u,v2);bench(p[0],p[1],ry+r2*PI/2);}   // plaza benches
   for(const s of[-1,1]){const p=E.L2W(0,0,ry,s*2.5,-2.35);E.box(W.ST,p[0],H(p[0],p[1])-.03,p[1],.42,.1,.42,ry,cv('#8A8478'));tree(p[0],p[1]);}}   // 2 trees in planters
  const pv=E.L2W(0,0,ry,0,2.95),py=E.lowY(pv[0],pv[1],3.4,3.4)-.05;   // second pavilion: covered arcade behind the hall
  E.box(W.RF,pv[0],py+.85,pv[1],3.4,.07,1.2,ry,cv('#6E7A80'));E.add(W.RF,E.prism(),pv[0],py+.92,pv[1],3.4,.28,1.2,0,ry,0,cv('#77838A'));
  for(let i=0;i<5;i++)for(const s of[-1,1]){const p=E.L2W(pv[0],pv[1],ry,(i-2)*.8,s*.5);E.box(W.ST,p[0],py,p[1],.09,.86,.09,ry,cv('#A0988C'),i%4?1:0);}
  E.box(W.LT,pv[0],py+.8,pv[1],3.0,.03,.04,ry,MKL,1);shadow(pv[0],pv[1],3.4,1.2,ry,1,.45);
  for(let i=0;i<12;i++){const a=i/12*TAU+.2,x=Math.cos(a)*4.1,z=Math.sin(a)*4.1;if(z>1.75||x<0||avD(x,z)<.9||Math.hypot(x-pv[0],z-pv[1])<1)continue;st.push([x,z,-a]);}
  const CAN=['#D59846','#347980','#A86452','#D4B888'].map(h=>cv(h));   // ochre, slate teal, plum, sand
  for(const[x,z,ry2]of st){if(!free(x,z,.3)||pathD(x,z)<.7)continue;nSt++;const yy=E.lowY(x,z,.5,.5)-.04;
   E.box(W.WD,x,yy,z,STALL[0],.34,STALL[1],ry2,cv('#4A3E34'));E.add(W.RF,BOX,x,yy+.5,z,STALL[2],.04,.56,.22,ry2,0,CAN[(hash(x,z)*4)|0]);   // counter + canopy
   if(near){
    // Narrow woven bands follow each stall awning's pitch.
    for(const sign of [-1,1]){
     const q=E.L2W(x,z,ry2,sign*.19,-.01);
     E.add(W.RF,BOX,q[0],yy+.542,q[1],.043,.007,.558,.22,ry2,0,cv('#E7D6B2'));
    }
    for(const s of[-1,1]){const p=E.L2W(x,z,ry2,s*.26,-.2);E.box(W.WD,p[0],yy,p[1],.03,.58,.03,ry2,cv('#5A4A3A'));}
    for(let i=0;i<3;i++){const p=E.L2W(x,z,ry2,(i-1)*.13,.05);E.box(W.WD,p[0],yy+.34,p[1],.09,.05+.04*hash(x+i,z),.12,ry2,jc(CAN[(i+1+((hash(z,x)*4)|0))%4],x+i,z,.2));}   // goods
    const nc=3+((hash(x+1,z-1)*3)|0),sd=hash(z,x)<.5?-1:1;for(let i=0;i<nc;i++){const cs=.09+.03*hash(x+i,z+i);   // goods crates beside the stall
     lb(W.WD,x,z,ry2,(.36+.12*(i&1))*sd,(((i>>1)%2)-.5)*.15,yy+(i>3?.1:0),cs,cs*.85,cs,jc(cv('#6A5440'),x+i,z,.25));}
    E.box(W.LT,x,yy+.46,z,.06,.04,.06,ry2,MKL);}
   shadow(x,z,.6,.56,ry2,.5,.45);}
  let pl=null;for(let i=0;i<8;i++){const a=i/8*TAU+.46,x=Math.cos(a)*4.7,z=Math.sin(a)*4.7;if(avD(x,z)<.6){pl=null;continue;}const ly=H(x,z)-.03;   // lamp posts .5 u + string lights
   E.box(W.ME,x,ly,z,.04,LAMP_H,.04,0,cv('#5A5E66'),1);E.box(W.LT,x,ly+LAMP_H,z,.1,.07,.1,0,MKL,1);E.glow(x,ly+LAMP_H+.1,z,.6,'#F2E4C4',.68,null);
   if(pl){Z.beam(E,W.LT,pl[0],pl[1],pl[2],x,ly+LAMP_H+.03,z,.02,[.6,.54,.42],1);
    if(near){const n=Math.round(Math.hypot(x-pl[0],z-pl[2])/.35);for(let j=1;j<n;j++){const t=j/n;E.box(W.LT,pl[0]+(x-pl[0])*t,pl[1]+(ly+LAMP_H+.03-pl[1])*t-.035,pl[2]+(z-pl[2])*t,.035,.035,.035,0,MKL);}}}   // hanging bulbs every .35 u
   pl=[x,ly+LAMP_H+.03,z];}
  for(let i=0;i<4;i++){const a=i/4*TAU+.6;E.glow(Math.cos(a)*3.5,y+1.1,Math.sin(a)*3.5,.6,'#F2E4C4',.62,null);}E.anchors.market={x:0,y,z:0};}
 // Two rows of cafe tables and pedestrians, all outside the machine zone.
 if(near){
  const person=(x,z,k)=>{
   const y=(Math.abs(x-8.94)<.79&&Math.abs(z+.75)<1.61?courtY+.04:Math.hypot(x-px,z-pz)<1.6?poolY+.165:H(x,z))+.065;
   const coat=[cv('#B66D42'),cv('#516E88'),cv('#E5BD69'),cv('#3B464C')][k%4];
   E.add(W.WD,E.G.ico(0),x,y+.195,z,.038,.041,.038,0,0,0,cv('#D3A478'));
   E.add(W.WD,E.G.cyl(5,.86),x,y+.066,z,.049,.10,.041,0,0,0,coat);
   for(const s of [-1,1])E.box(W.ME,x+s*.02,y,z,.027,.08,.031,0,graphite);
  };
  for(const s of [-1,1])for(let j=0;j<3;j++){
   const x=1.13*s,z=2.78+j*.47;
   oval(W.WD,x,.156,z,.108,.03,.108,cv('#A8784E'),8);
   E.box(W.ME,x,.07,z,.043,.09,.043,0,steel);
   person(x+s*.18,z,j+(s>0?1:0));
  }
  for(const [x,z] of [[.35,3.75],[-.09,3.95],[.55,2.62],[.32,2.70],[8.97,-1.73],[9.1,.34],[7.85,.5],[7.77,.72],[2.5,8.73],[2.29,8.93],[.3,5.5],[.46,5.4]])person(x,z,Math.floor(x+z+8));
 }
 for(const side of [-1,1])for(let j=0;j<4;j++)orchard(1.86*side,2.75+j*.81,.74);
 for(const [x,z] of [[4.18,7.07],[4.61,8.73],[4.19,9.98],[1.12,7.15],[1.2,9.54],[-4.15,8.71],[-1.26,5.89],[-5.5,8.2]])orchard(x,z,.92);
 // ---- ground clutter (NEAR): avenue bollards + street lamps, foot-path lamps, stacked cargo containers at the cargo path start ----
 if(near){const BC=cv('#5A5E66'),CTN=['#5A6470','#6A5648','#4E5A52'].map(h=>cv(h));
  for(let t=pr(kA)+.4,i=0;t<rOut(kA,'X')*.95-.5;t+=.625,i++)for(const s of[-1,1]){const x=ca*t-sa*.8*s,z=sa*t+ca*.8*s;if(!free(x,z,.1))continue;
   E.add(W.ME,CY8,x,H(x,z)-.03,z,.03,.15,.03,0,0,0,BC);if(i%4===1&&s===(i%8<4?1:-1))lamp(ca*t-sa*.95*s,sa*t+ca*.95*s);}
  for(const f of FP){const ux=(f[2]-f[0])/4.4,uz=(f[3]-f[1])/4.4;for(const t of[.15,.85])lamp(f[0]+(f[2]-f[0])*t-uz*.42,f[1]+(f[3]-f[1])*t+ux*.42);}
  if(PL)lamp(PL[4][0]+.45,PL[4][1],1);
  for(let i=0;i<4;i++){const x=hx+1.5+i*.62,z=hz+5.16+.1*hash(i,hx),n=2+(hash(i+3,hz)>.5?1:0),gy=E.lowY(x,z,.5,.22)-.03;if(!free(x,z,.3)||pathD(x,z)<.4)continue;
   for(let j=0;j<n;j++)E.box(W.ME,x,gy+j*.225,z,.5,.22,.22,(hash(i,j)-.5)*.1,jc(CTN[(i+j)%3],x+j,z,.15));shadow(x,z,.5,.22,0,.6,.4,1);}}
 // Internal freight service, segregated from residential paths.
 if(PL){const p=[0,0],q=[0,0],at=(s,dst)=>{s=((s%(2*LT))+2*LT)%(2*LT);if(s>LT)s=2*LT-s;let i=1;while(i<PL.length-1&&CL[i]<s)i++;const t=Math.max(0,Math.min(1,(s-CL[i-1])/((CL[i]-CL[i-1])||1e-3)));dst[0]=PL[i-1][0]+(PL[i][0]-PL[i-1][0])*t;dst[1]=PL[i-1][1]+(PL[i][1]-PL[i-1][1])*t;};
  E.movers(W.ME,POD,.28,.3,cv('#76808E'),3,(i,t,o)=>{const s=(site.rm?0:t)*.3+i*LT*2/3;at(s,p);at(s+.12,q);o.position.set(p[0],H(p[0],p[1])+.17,p[1]);o.rotation.y=-Math.atan2(q[1]-p[1],q[0]-p[0]);});}
 // ---- ground: zone tints, cool machine grid, hedge lines + strip fields, avenue, wall lanes, cargo lane, market paving (radial stripes) + kerb, AO ----
 const CC={C:cv('#7C7468'),M:cv('#20242C'),X:cv('#484A50'),H:cv('#4C563C')},LINE=cv('#4E6480'),CLANE=cv('#6E7A88'),HEDG=cv('#2E3828'),GRN=cv('#445040'),
  FLD=[cv('#5C6040'),cv('#6A6244'),cv('#4A5236')],AV=cv('#6E6A62'),LANE=cv('#8E897E'),MK=cv('#8A8274'),MK2=cv('#7A7366'),KERB=cv('#565048');
 const uh=[Math.cos(aH),Math.sin(aH)],fr=(v,p)=>Math.abs(((v/p)%1+1)%1-.5)*p,rectD=(x,z,q)=>Math.hypot(Math.max(Math.abs(x-q[0])-q[2],0),Math.max(Math.abs(z-q[1])-q[3],0));
 E.ground(near?130:62,R*1.6,(x,z,c)=>{const rr=Math.hypot(x,z),a=Math.atan2(z,x),zn=zoneOf(x,z),ro=rOut(a,zn),n1=vn(x*.5+3,z*.5-1),n2=vn(x*1.4,z*1.4);let col=CC[zn];
  if(zn==='M'){const sd=Math.min(fr(x-hx-BP_/2,BP_),fr(z-hz-1.6,BP_));col=mx(col,LINE,.85*(1-smooth(.06,.26,sd)));}   // cool grid on the block lanes
  else if(zn==='H'){const u=x*uh[0]+z*uh[1],v=-x*uh[1]+z*uh[0];if(rr>ro*.7)col=FLD[((Math.floor(u/1.25)%3)+3)%3];else col=mx(col,HEDG,.9*(1-smooth(.08,.26,Math.min(fr(u,1.6),fr(v,1.6)))));}   // strip fields / plot hedge lines
  else if(zn==='X'&&n2>.7)col=mx(col,GRN,.5);
  if(avD(x,z)<.7&&rr<ro*1.1)col=AV;if(fpD(x,z)<.3)col=AV;
  const pd=pathD(x,z);if(pd<.36)col=mx(col,CLANE,1-smooth(.22,.36,pd));   // smooth cargo lane (pale cool)
  const bd=borderD(x,z);if(bd<.98)col=mx(col,LANE,bd<.75?1:.6);   // pale paved lane along every wall
  const pp=pr(a)*(1+.06*(n2-.5));if(rr<pp)col=rr>pp-.22?KERB:mx(mx(MK,MK2,smooth(.3,.7,n2)),KERB,.45*(1-smooth(.04,.17,Math.min(fr(a,TAU/24)*rr,Math.abs(rr-3.75))))*smooth(1.8,2.6,rr));   // paving stripes radiating from the hall + one ring
  if(zn==='H' && x>5.1 && x<13.8 && z>-6.55 && z<5.15){
   const lane=Math.min(Math.abs(x-7.73),Math.abs(x-11.72),Math.abs(z-4.47),Math.abs(z+5.95));
   col=mx(cv('#9C8B73'),cv('#517042'),smooth(.18,.45,lane));
  }
  if(zn==='X'&&x>1&&z>4.5)col=mx(col,cv('#50754C'),.68);
  const f=(.92+.16*n1)*(1-.4*(1-smooth(.2,1,bd)))*(1-.45*(1-smooth(0,.8,Math.min(rectD(x,z,FTC),rectD(x,z,FTA)))));   // soft AO ring at wall / hero feet
  c[0]=col[0]*f;c[1]=col[1]*f;c[2]=col[2]*f;const q=rr/ro*(1+.1*(n1-.5));
  const extent=(x0,z0,a,b)=>1-smooth(.15,1.17,Math.hypot(Math.max(0,Math.abs(x-x0)-a+1),Math.max(0,Math.abs(z-z0)-b+1))-.85);
  c[3]=Math.max(1-smooth(.90,1.06,q),extent(9.4,-.9,4.65,5.36),extent(-7.6,-7.8,6,3.2),extent(-2,9.04,2.23,2.79));});
 {const gm=E.grp.children.find(m=>/_ground$/.test(m.name||''));if(gm)gm.material=megaGround(gm.material,near);}
 // contact-shadow decal mesh (one extra draw per tier)
 if(SI.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(SP,3));g.setAttribute('color',new THREE.Float32BufferAttribute(SC,4));g.setIndex(SI);
  // r2 Opus: GPU review 11-24 saw no contact shadows -> draw after the feathered (transparent) ground and every other site mesh
  const ms=new THREE.Mesh(g,SHM);ms.name=E.name+'_cshadow';ms.renderOrder=12;E.grp.add(ms);}
 E.info.lots={M:blocks.length+stacks.length,X:LX.length,H:LH.length,gates:gates.length,stalls:nSt,bridges:2,mir,shift:+sh.toFixed(2)};E.info.decals=SN;});
result.mid.rotation.y=yaw;
if(result.near)result.near.rotation.y=yaw;
const build=result.buildNear;
result.buildNear=()=>{const group=build();group.rotation.y=yaw;return group;};
for(const anchor of Object.values(result.anchors)){
 const {x,z}=anchor;anchor.x=c*x+s*z;anchor.z=c*z-s*x;
}
return result;}};
// mega r1 integration (Opus): called by prolib.js after a successful build. (1) close-up camera adapts to the tall hero (UI fixed):
// review 11-18 'camera too low/close' -> d 43.7 -> 57 (x1.3), target raised (ly 4 -> 6) and pulled toward the hero so the Monolith Array
// sits mid-frame between the title block and the card; ?megacam=d,ly,dx,dz overrides for tuning. (2) label anchor height AH (fa4_labels.js) follows the hero so the name disc / stem lift
// clears its roof at world zoom, capped at the current global label plane (no other site's marker moves).
FA.PROLIB_MEGA.hook=(o,site)=>{const h=o.anchors&&o.anchors.hero;if(!h)return;
 const q=(new URLSearchParams(location.search).get('megacam')||'').split(',').map(Number),v=(i,d)=>isFinite(q[i])&&q[i]!==0?q[i]:d;
 try{if(window.CLOSECAM)window.CLOSECAM.libertarian={d:v(0,78),pit:.45,yaw:o.mid.rotation.y,ly:v(1,6),dx:v(2,h.x*.5+1.2),dz:v(3,h.z*.35+.6)};}catch(e){}
 try{if(typeof AH!=='undefined'&&typeof O!=='undefined'){let top=-1e9;for(const s of O)if(s.id!=='libertarian')top=Math.max(top,(s.gy||0)+(AH[s.id]||5));
  const gy=(typeof byId!=='undefined'&&byId.libertarian&&byId.libertarian.gy)||site.y||0;AH.libertarian=Math.max(AH.libertarian||4.2,Math.min(h.top+1,top-gy));}}catch(e){}
 try{FA.PROLIB_MEGA.live(o,site);}catch(e){(window.__errs=window.__errs||[]).push('mega live0: '+(e&&e.message));}};
// ---- mega r2 integration (Opus): runtime hooks that need host globals (ANIM, IM, SC, CAM, sun, view, focusO). Everything here runs
// only under ?mega=1 (this file is loaded only then). (1) problem 2 'floating debris': the probe (11-23, GPU box) found the brown cubes /
// dark cones around the close-up are WORLD scatter props of fa4_world.js (sid null: 32 houses + gable roofs, 17 conifers, 12 graphite
// 'crystal' octahedra, trees) 20-47 u from the site centre; they sit on the terrain (sink <= .24 u) but read as floating in the fog at the
// low close-up pitch. World props inside the mega footprint (R*1.55) are hidden permanently; in the libertarian close-up every world prop
// within 70 u is hidden too (restored on leaving). Instances are zero-scaled (matrices saved), so the shared instanced meshes stay intact.
// (2) problem 6: close-up depth gradient: the site's own materials get uD0/uD1/uDA from the camera distance; the host linear fog
// (210..460 = no fog at d ~80) is pulled in behind the site during this close-up only (desktop; M3 phones manage fog themselves).
// (3) key-light uniform follows the host sun direction. ?megacull / megaccull / megada / megad0 / megad1 / megafn / megaff / megafog=0 tune.
FA.PROLIB_MEGA.live=(o,site)=>{if(FA.PROLIB_MEGA._live||typeof ANIM==='undefined')return;FA.PROLIB_MEGA._live=1;
 const U=FA.PROLIB_MEGA.U,Q=new URLSearchParams(location.search),num=(k,d)=>{const v=parseFloat(Q.get(k));return isFinite(v)?v:d;};
 const R=(site.radius||11),FR=R*num('megacull',1.55),CR=num('megaccull',70),sx=site.x,sz=site.z,ZM=new THREE.Matrix4().makeScale(0,0,0),mt=new THREE.Matrix4();
 let perm=null,cl=null,clOn=false,fogS=null,k=0,chk=0;
 const collect=rad=>{const out=[];if(typeof IM==='undefined')return out;for(const[m,L]of IM){const idx=[];for(const p of L){if(p.sid)continue;if(Math.hypot(p.X-sx,p.Z-sz)<rad)idx.push(p.i);}if(idx.length)out.push([m,idx,null]);}return out;};
 const hide=S=>{for(const s of S){const[m,idx]=s;if(!s[2]){s[2]=new Float32Array(idx.length*16);idx.forEach((i,j)=>{m.getMatrixAt(i,mt);mt.toArray(s[2],j*16);});}for(const i of idx)m.setMatrixAt(i,ZM);m.instanceMatrix.needsUpdate=true;}};
 const show=S=>{for(const[m,idx,a]of S){if(!a)continue;idx.forEach((i,j)=>{mt.fromArray(a,j*16);m.setMatrixAt(i,mt);});m.instanceMatrix.needsUpdate=true;}};
 const zeroAt=s=>{s[0].getMatrixAt(s[1][0],mt);return mt.elements[0]===0&&mt.elements[5]===0;};
 ANIM.push(()=>{try{
  if(!perm){if(typeof IM==='undefined'||!IM.length)return;perm=collect(FR);hide(perm);FA.PROLIB_MEGA.culled=perm.reduce((a,s)=>a+s[1].length,0);}
  else if(++chk%90===0&&perm.length&&!zeroAt(perm[0])){for(const s of perm)s[2]=null;hide(perm);}   // placeProps() re-ran: re-hide
  const foc=typeof view!=='undefined'&&view!=='world'&&typeof focusO!=='undefined'&&!!focusO&&focusO.id==='libertarian';
  if(foc&&!clOn){if(!cl){cl=collect(CR).map(s=>{const pm=perm.find(q=>q[0]===s[0]);if(pm){const hs=new Set(pm[1]);s[1]=s[1].filter(i=>!hs.has(i));}return s;}).filter(s=>s[1].length);}hide(cl);clOn=true;FA.PROLIB_MEGA.cullC=cl.reduce((a,s)=>a+s[1].length,0);}
  else if(!foc&&clOn){show(cl);clOn=false;}
  // close-up depth gradient (site materials) + host fog pulled in behind the site (eased; restored exactly on leaving)
  const cd=typeof CAM!=='undefined'?Math.hypot(CAM.position.x-sx,CAM.position.y-(site.y||0),CAM.position.z-sz):100;
  const tA=foc?num('megada',.42):0;U.uDA.value+=(tA-U.uDA.value)*.12;U.uD0.value=cd-num('megad0',14);U.uD1.value=cd+num('megad1',48);
  const mob=window.M3&&M3.on;
  if(typeof SC!=='undefined'&&SC.fog&&!mob&&!/[?&]megafog=0/.test(location.search)){
   if(foc){if(!fogS)fogS=[SC.fog.near,SC.fog.far];k+=(1-k)*.1;}else if(fogS){k+=(0-k)*.14;if(k<.01){SC.fog.near=fogS[0];SC.fog.far=fogS[1];fogS=null;k=0;}}
   if(fogS){SC.fog.near=fogS[0]+(cd+num('megafn',22)-fogS[0])*k;SC.fog.far=fogS[1]+(cd+num('megaff',230)-fogS[1])*k;}}
  if(typeof sun!=='undefined'&&U.uKeyW&&U.uKeyW.value&&U.uKeyW.value.isVector3){U.uKeyW.value.copy(sun.position).sub(sun.target.position).normalize();}
 }catch(e){(window.__errs=window.__errs||[]).push('mega live: '+(e&&e.message));}});};
})();


