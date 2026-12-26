// The Last City — severed transit line, exposed floors, residual heat and drifting ash.
// Futures Atlas G1 preview - proruin.js : Self-destruction ruin city (swap r7 S; fix r8 F; new generator, our own code).
// Tegmark, Life 3.0 ch.5 "Self-destruction": superintelligence is never created because humanity drives itself extinct or into collapse
// first (nuclear war, an engineered pandemic, AI-assisted conflict, other catastrophe - not only nuclear). Describe, never judge.
// What the city literally shows: a dead city around the old impact scar (the terrain crater at the centre, dark char floor, pale ash lip,
// burn streaks radiating out over grey ash): broken tower stumps whose facades end in jagged diagonal breaks with a missing corner,
// floor-slab edges and rebar stubs sticking out and the roof collapsed inside; three towers that toppled and lie in broken segments
// across the streets from their stumps; roofless low shells; low rubble heaps sunk into the ground at every wall foot; burnt-out
// vehicles on a cracked street grid; overgrowth starting - low irregular scrub, creeping vines on walls and rubble, a few bare dead
// trees; bent bare utility masts. Light = clusters of smouldering embers and soft smoke columns (Q17a); nothing powered.
// r8 F (owner: too close to Gatekeeper / Protector at world zoom): footprint x.74 of site.radius, outskirts 1.5 -> 1.28 R and squashed
// on the north side (toward both neighbours); crater ring CR follows the terrain crater x.8 (fa4_world CRK).
// Contract: FA.PRORUIN.build(site, ctx) -> {near, mid, anim(t), stats, anchors}; site {x,z,y,radius,seed,rm,params{avoid}}.
// Uses FA.G1KIT from js/prorev.js (glow / smoke points, merged parts, MID clone). Built in its own frame at host scale 1.
(function(){
'use strict';
const FA=window.FA=window.FA||{};if(!window.THREE)return;
FA.PRORUIN={build(site,ctx){const K=FA.G1KIT;if(!K)throw new Error('FA.G1KIT missing (js/prorev.js)');const{hash,rng,smooth,vn,lin,Parts}=K;
 const t0=performance.now(),near=new THREE.Group();near.name='selfdestruct_near';const R=(site.radius||11)*.74,y0=site.y,hA=ctx.heightAt||(()=>y0),H=(x,z)=>hA(site.x+x,site.z+z)-y0;
 const r=rng((site.seed|0)||6606),TU={uT:{value:0},uAn:{value:site.rm?0:1}},glows=[],smokes=[],mats=ctx.mats||{},PT=Parts();
 const avoid=(site.params&&site.params.avoid)||[],free=(x,z,m)=>!avoid.some(a=>Math.hypot(x-a[0],z-a[1])<a[2]+(m||0));
 const ph=[0,1,2,3].map(i=>hash((site.seed||5)*.17+i,1.9)*6.283);
 const rOut=a=>R*1.28*(1+.1*Math.sin(2*a+ph[0])+.07*Math.sin(3*a+ph[1])+.05*Math.sin(5*a+ph[2])+.03*Math.sin(9*a+ph[3]))*(1-.32*Math.max(0,-Math.sin(a))-.1*Math.max(0,Math.sin(a)));   // north (-z, toward Gatekeeper / Protector) side squashed; south a little (timeline)
 const CR=5.1;   // impact scar = terrain crater (fa4_world: pit 4.4, rim 5.3 at CRK .8) -> no buildings inside
 const GA=.42,gu=[Math.cos(GA),Math.sin(GA)],gv=[-Math.sin(GA),Math.cos(GA)],BL=2.9;   // street grid (rotated), block pitch
 const toG=(x,z)=>[x*gu[0]+z*gu[1],x*gv[0]+z*gv[1]];
 const streetD=(x,z)=>{const[a,b]=toG(x,z),fa=Math.abs(a/BL-Math.round(a/BL))*BL,fb=Math.abs(b/BL-Math.round(b/BL))*BL;return Math.min(fa,fb);};
 const dens=(x,z)=>{const rr=Math.hypot(x,z),ro=rOut(Math.atan2(z,x));return rr<CR?0:(1-smooth(.5,.95,rr/ro))*smooth(CR,CR+1.2,rr);};
 // palette (linear; the host lifts vertex colours to display space and applies the v4.4 night grade)
 const CON=lin('#817C76'),CON2=lin('#68625E'),EDGE=lin('#8C867E'),SOOT=lin('#2A2624'),RUST=lin('#5A3E30'),REBAR=lin('#3A2A24'),MOSS=lin('#383A34'),SCRUB=lin('#45433E'),
  DRY=lin('#4E4A44'),ASH=lin('#474854'),LIP=lin('#6E6660'),CHAR=lin('#2C282A'),DUST=lin('#575050'),ROAD=lin('#242124'),DEAD=lin('#2E2826');   // r9 Q1: LIP '#8A8286' -> warm ash grey (vision r8: pale lip mounds read as snow / ice); S2 (review 11-18 'glossy black void, ruins read as crates'): ruins ash grey (CON #6E6862 -> #817C76), CHAR #1E1A1E -> charcoal #2C282A, LIP #5C524E -> #6E6660
 const FAC=[CON,lin('#735246'),lin('#4F6575'),lin('#B18A68')],FLR=lin('#3E3938'),FLR2=lin('#483D39'),RIM=lin('#8A8078');   // r9 Q1: per-tower cladding tones; crater floor = scorched rock (not a black void); warm ash rim highlight. S2: lighter ash cladding, ash-grey floor (was #4A4038/#5C5046), paler raised rim (was #6E6058)
 const cv=(c,k)=>[c.r*k,c.g*k,c.b*k],mix=(a,b,t)=>({r:a.r+(b.r-a.r)*t,g:a.g+(b.g-a.g)*t,b:a.b+(b.b-a.b)*t}),jit=(c,k)=>cv(c,k*(.88+.24*r()));
 // Local coordinates keep the marks fixed on each surface as the atlas camera moves.
 const wearGLSL=`
 float sdRand(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
 }
 float sdNoise(vec2 p){
  vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
  return mix(mix(sdRand(i),sdRand(i+vec2(1,0)),u.x),
             mix(sdRand(i+vec2(0,1)),sdRand(i+1.),u.x),u.y);
 }
 vec3 sdWeather(vec3 base,vec3 p,vec3 n){
  vec2 uv=abs(n.y)>.72?p.xz:vec2(abs(n.x)>abs(n.z)?p.z:p.x,p.y);
  float grit=sdNoise(uv*24.), chips=sdNoise(uv*7.);
  float burn=sdNoise(uv*vec2(1.15,.63)+.19*chips);
  float run=sdNoise(uv*vec2(10.,.94));
  float k=.91+.58*(chips-.5)+.53*(grit-.5);
  k*=1.-.79*smoothstep(.43,.78,burn+.18*(run-.5)+.14*(chips-.5));
  vec2 v=mat2(.82,.57,-.57,.82)*uv;
  float split=fract(v.y*.82+.16*sdNoise(v*3.)+.066*grit);
  float cut=1.-smoothstep(.011,.049,abs(split-.48));
  float edge=1.-smoothstep(.008,.029,abs(split-.526));
  float scuff=1.-smoothstep(.015,.062,abs(fract((v.y-.09*v.x)*5.+.05*chips)-.5));
  k*=1.-.84*cut;
  float bare=(edge*.075+scuff*.115*smoothstep(.57,.75,run))*(.3+grit);
  return base*max(.08,k)+vec3(1.,.89,.72)*bare;
 }`;
 const worn=new Map();
 function weather(mat){
  if(!mat||!mat.isMeshStandardMaterial)return mat;
  if(worn.has(mat))return worn.get(mat);
  const m=mat.clone();m.roughness=Math.max(.82,m.roughness);
  m.onBeforeCompile=shader=>{
   const vary='varying vec3 sdLocal,sdFace;\n';
   shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsdLocal=position;sdFace=normal;');
   shader.fragmentShader=vary+wearGLSL+'\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=sdWeather(diffuseColor.rgb,sdLocal,sdFace);');
  };
  m.customProgramCacheKey=()=> 'sd-wear-1';
  worn.set(mat,m);return m;
 }
 const B=weather(mats.building),ST=weather(mats.stone)||B,FO=mats.foliage||B,ME=weather(mats.metal)||B;
 const box=(m,x,y,z,sx,sy,sz,rx,ry,rz,c)=>PT.add(m,PT.G.box(),x,y,z,sx,sy,sz,rx,ry,rz,c);
 // Bob railcar components, deformed in Blender, and four broken floor profiles.
 const fragments=[[[440,96,-1135,454,-8,-1135,-304,125,-1135,-318,230,-1135,-379,200,1135,-379,72,1135,379,72,1135,379,200,1135,-379,36,1099,-305,93,-1099,453,-34,-1099,379,36,1099,379,236,1099,433,131,-1099,-325,258,-1099,-379,236,1099,-415,200,1099,-357,234,-1099,-344,129,-1099,-415,72,1099,415,72,1099,486,-10,-1099,473,95,-1099,415,200,1099],[0,1,2,0,2,3,4,5,6,4,6,7,8,9,10,8,10,11,12,13,14,12,14,15,16,17,18,16,18,19,20,21,22,20,22,23,10,9,2,10,2,1,3,2,18,3,18,17,9,8,19,9,19,18,22,21,1,22,1,0,21,20,11,21,11,10,0,3,14,0,14,13,15,14,17,15,17,16,23,22,13,23,13,12,11,6,5,11,5,8,5,4,16,5,16,19,20,23,7,20,7,6,7,12,15,7,15,4,2,9,18,21,10,1,14,3,17,8,5,19,22,0,13,20,6,11,4,15,16,23,12,7]],[[-350,238,-1122,468,97,-1122,-393,573,-1122,425,432,-1122,-357,234,-1038,461,110,-1038,-395,578,-1038,423,454,-1038,-409,205,1122,409,205,1122,-409,615,1122,409,615,1122,-409,205,1038,409,205,1038,-409,615,1038,409,615,1038],[0,2,3,0,3,1,4,5,7,4,7,6,0,1,5,0,5,4,2,6,7,2,7,3,0,4,6,0,6,2,1,3,7,1,7,5,9,11,10,9,10,8,14,15,13,14,13,12,12,13,9,12,9,8,11,15,14,11,14,10,10,14,12,10,12,8,13,15,11,13,11,9]],[[-366,232,-918,450,132,-918,-394,554,-918,422,454,-918,-371,229,-863,445,140,-863,-396,557,-863,420,468,-863,-396,216,-562,420,187,-562,-404,572,-562,412,543,-562,-401,213,-507,415,195,-507,-406,575,-507,410,557,-507,-408,209,-207,408,209,-207,-408,579,-207,408,579,-207,-408,209,-153,408,209,-153,-408,579,-153,408,579,-153,-408,209,147,408,209,147,-408,579,147,408,579,147,-408,209,203,408,209,203,-408,579,203,408,579,203,-408,209,502,408,209,502,-408,579,502,408,579,502,-408,209,558,408,209,558,-408,579,558,408,579,558,-408,209,858,408,209,858,-408,579,858,408,579,858,-408,209,913,408,209,913,-408,579,913,408,579,913],[0,2,3,0,3,1,4,5,7,4,7,6,0,1,5,0,5,4,2,6,7,2,7,3,0,4,6,0,6,2,1,3,7,1,7,5,8,10,11,8,11,9,12,13,15,12,15,14,8,9,13,8,13,12,10,14,15,10,15,11,8,12,14,8,14,10,9,11,15,9,15,13,16,18,19,16,19,17,20,21,23,20,23,22,16,17,21,16,21,20,18,22,23,18,23,19,16,20,22,16,22,18,17,19,23,17,23,21,24,26,27,24,27,25,28,29,31,28,31,30,24,25,29,24,29,28,26,30,31,26,31,27,24,28,30,24,30,26,25,27,31,25,31,29,32,34,35,32,35,33,36,37,39,36,39,38,32,33,37,32,37,36,34,38,39,34,39,35,32,36,38,32,38,34,33,35,39,33,39,37,40,42,43,40,43,41,44,45,47,44,47,46,40,41,45,40,45,44,42,46,47,42,47,43,40,44,46,40,46,42,41,43,47,41,47,45]],[[-255,228,-1055,360,131,-1055,-288,520,-1055,327,423,-1055,-308,215,1055,308,215,1055,-308,565,1055,308,565,1055],[0,2,3,0,3,1,4,5,7,4,7,6,0,1,5,0,5,4,2,6,7,2,7,3,0,4,6,0,6,2,1,3,7,1,7,5]],[[-404,504,-1114,454,358,-1114,-412,567,-1114,446,420,-1114,-429,526,1114,429,526,1114,-429,602,1114,429,602,1114],[0,2,3,0,3,1,4,5,7,4,7,6,0,1,5,0,5,4,2,6,7,2,7,3,0,4,6,0,6,2,1,3,7,1,7,5]],[[416,460,-1150,419,438,-1150,-389,583,-1150,-392,605,-1150,-404,658,1150,-404,631,1150,404,631,1150,404,658,1150,-404,585,1104,-386,549,-1104,422,412,-1104,404,585,1104,404,703,1104,410,510,-1104,-398,646,-1104,-404,703,1104,-450,658,1104,-439,616,-1104,-436,594,-1104,-450,631,1104,450,631,1104,464,442,-1104,461,465,-1104,450,658,1104],[0,1,2,0,2,3,4,5,6,4,6,7,8,9,10,8,10,11,12,13,14,12,14,15,16,17,18,16,18,19,20,21,22,20,22,23,10,9,2,10,2,1,3,2,18,3,18,17,9,8,19,9,19,18,22,21,1,22,1,0,21,20,11,21,11,10,0,3,14,0,14,13,15,14,17,15,17,16,23,22,13,23,13,12,11,6,5,11,5,8,5,4,16,5,16,19,20,23,7,20,7,6,7,12,15,7,15,4,2,9,18,21,10,1,14,3,17,8,5,19,22,0,13,20,6,11,4,15,16,23,12,7]],[[-360,213,-1121,486,66,-1121,-364,243,-1121,482,97,-1121,-423,170,1121,423,170,1121,-423,207,1121,423,207,1121],[0,2,3,0,3,1,4,5,7,4,7,6,0,1,5,0,5,4,2,6,7,2,7,3,0,4,6,0,6,2,1,3,7,1,7,5]],[[-274,634,-913,286,566,-913,-281,707,-913,279,639,-913,-279,678,-507,281,666,-507,-280,760,-507,280,748,-507,-280,688,-257,280,688,-257,-280,772,-257,280,772,-257,-280,688,147,280,688,147,-280,772,147,280,772,147,-280,688,398,280,688,398,-280,772,398,280,772,398,-280,688,803,280,688,803,-280,772,803,280,772,803],[0,2,3,0,3,1,4,5,7,4,7,6,0,1,5,0,5,4,2,6,7,2,7,3,0,4,6,0,6,2,1,3,7,1,7,5,8,10,11,8,11,9,12,13,15,12,15,14,8,9,13,8,13,12,10,14,15,10,15,11,8,12,14,8,14,10,9,11,15,9,15,13,16,18,19,16,19,17,20,21,23,20,23,22,16,17,21,16,21,20,18,22,23,18,23,19,16,20,22,16,22,18,17,19,23,17,23,21]],[[-225,694,-868,225,644,-868,-227,720,-868,223,670,-868,-225,699,-832,225,653,-832,-226,725,-832,224,680,-832,-225,706,-783,225,665,-783,-226,733,-783,224,693,-783,-225,711,-747,225,674,-747,-226,738,-747,224,702,-747,-225,718,-698,225,687,-698,-226,745,-698,224,715,-698,-225,723,-662,225,696,-662,-226,751,-662,224,724,-662,-225,730,-613,225,708,-613,-226,758,-613,224,737,-613,-225,735,-577,225,717,-577,-226,764,-577,224,746,-577,-225,757,-213,225,757,-213,-225,787,-213,225,787,-213,-225,757,-177,225,757,-177,-225,787,-177,225,787,-177,-225,757,-128,225,757,-128,-225,787,-128,225,787,-128,-225,757,-92,225,757,-92,-225,787,-92,225,787,-92,-225,757,-43,225,757,-43,-225,787,-43,225,787,-43,-225,757,-7,225,757,-7,-225,787,-7,225,787,-7,-225,757,42,225,757,42,-225,787,42,225,787,42,-225,757,78,225,757,78,-225,787,78,225,787,78,-225,757,442,225,757,442,-225,787,442,225,787,442,-225,757,478,225,757,478,-225,787,478,225,787,478,-225,757,527,225,757,527,-225,787,527,225,787,527,-225,757,563,225,757,563,-225,787,563,225,787,563,-225,757,612,225,757,612,-225,787,612,225,787,612,-225,757,648,225,757,648,-225,787,648,225,787,648,-225,757,697,225,757,697,-225,787,697,225,787,697,-225,757,733,225,757,733,-225,787,733,225,787,733],[0,2,3,0,3,1,4,5,7,4,7,6,0,1,5,0,5,4,2,6,7,2,7,3,0,4,6,0,6,2,1,3,7,1,7,5,8,10,11,8,11,9,12,13,15,12,15,14,8,9,13,8,13,12,10,14,15,10,15,11,8,12,14,8,14,10,9,11,15,9,15,13,16,18,19,16,19,17,20,21,23,20,23,22,16,17,21,16,21,20,18,22,23,18,23,19,16,20,22,16,22,18,17,19,23,17,23,21,24,26,27,24,27,25,28,29,31,28,31,30,24,25,29,24,29,28,26,30,31,26,31,27,24,28,30,24,30,26,25,27,31,25,31,29,32,34,35,32,35,33,36,37,39,36,39,38,32,33,37,32,37,36,34,38,39,34,39,35,32,36,38,32,38,34,33,35,39,33,39,37,40,42,43,40,43,41,44,45,47,44,47,46,40,41,45,40,45,44,42,46,47,42,47,43,40,44,46,40,46,42,41,43,47,41,47,45,48,50,51,48,51,49,52,53,55,52,55,54,48,49,53,48,53,52,50,54,55,50,55,51,48,52,54,48,54,50,49,51,55,49,55,53,56,58,59,56,59,57,60,61,63,60,63,62,56,57,61,56,61,60,58,62,63,58,63,59,56,60,62,56,62,58,57,59,63,57,63,61,64,66,67,64,67,65,68,69,71,68,71,70,64,65,69,64,69,68,66,70,71,66,71,67,64,68,70,64,70,66,65,67,71,65,71,69,72,74,75,72,75,73,76,77,79,76,79,78,72,73,77,72,77,76,74,78,79,74,79,75,72,76,78,72,78,74,73,75,79,73,79,77,80,82,83,80,83,81,84,85,87,84,87,86,80,81,85,80,85,84,82,86,87,82,87,83,80,84,86,80,86,82,81,83,87,81,87,85,88,90,91,88,91,89,92,93,95,92,95,94,88,89,93,88,93,92,90,94,95,90,95,91,88,92,94,88,94,90,89,91,95,89,95,93]],[[-538,-13,-521,-505,-61,480,-315,71,535,-270,-3,349,-165,-111,459,-89,67,317,110,13,438,282,-30,261,368,58,339,434,-44,139,373,-51,30,537,132,-69,456,-20,-246,492,-125,-511,-502,982,-487,-495,897,479,-327,999,489,-282,1118,418,-218,1118,495,-32,946,353,117,994,372,241,917,213,382,963,326,448,901,132,361,912,69,517,919,-81,433,897,-263,518,1116,-453],[0,13,12,12,11,10,10,9,8,7,6,5,10,8,7,0,12,10,2,1,0,5,4,3,3,2,0,0,10,7,7,5,3,7,3,0,27,14,15,15,16,17,17,18,19,19,20,21,21,22,23,24,25,26,21,23,24,17,19,21,27,15,17,21,24,26,26,27,17,17,21,26,0,1,15,0,15,14,1,2,16,1,16,15,2,3,17,2,17,16,3,4,18,3,18,17,4,5,19,4,19,18,5,6,20,5,20,19,6,7,21,6,21,20,7,8,22,7,22,21,8,9,23,8,23,22,9,10,24,9,24,23,10,11,25,10,25,24,11,12,26,11,26,25,12,13,27,12,27,26,13,0,14,13,14,27]],[[-491,-112,-480,-539,80,416,-278,0,477,-305,-59,397,-210,-109,491,-89,-85,296,79,-64,375,197,-97,221,387,96,304,430,121,121,392,21,48,476,112,-132,416,56,-248,458,-108,-461,-498,968,-472,-487,923,426,-286,980,504,-282,1124,389,-161,980,485,-97,903,304,91,1128,387,245,1105,233,385,1061,321,429,952,170,380,1076,66,543,1017,-62,459,1060,-192,516,991,-454],[0,13,12,12,11,10,10,9,8,7,6,5,10,8,7,0,12,10,3,2,1,5,4,3,10,7,5,1,0,10,5,3,1,10,5,1,27,14,15,15,16,17,17,18,19,19,20,21,21,22,23,24,25,26,21,23,24,15,17,19,19,21,24,24,26,27,27,15,19,19,24,27,0,1,15,0,15,14,1,2,16,1,16,15,2,3,17,2,17,16,3,4,18,3,18,17,4,5,19,4,19,18,5,6,20,5,20,19,6,7,21,6,21,20,7,8,22,7,22,21,8,9,23,8,23,22,9,10,24,9,24,23,10,11,25,10,25,24,11,12,26,11,26,25,12,13,27,12,27,26,13,0,14,13,14,27]],[[-482,22,-480,-497,111,452,-285,-9,525,-311,126,350,-199,-57,496,-44,-15,286,108,105,440,224,136,213,389,-101,262,470,-45,149,390,-76,88,458,-49,-94,441,-42,-248,472,93,-489,-526,1108,-477,-467,1020,490,-328,1114,538,-261,1007,390,-173,936,511,-40,1122,349,83,878,390,266,1126,209,338,872,288,429,1042,150,426,902,37,476,1043,-105,440,872,-254,502,1057,-457],[0,13,12,12,11,10,10,9,8,7,6,5,10,8,7,0,12,10,3,2,1,5,4,3,10,7,5,3,1,0,10,5,3,10,3,0,27,14,15,15,16,17,17,18,19,19,20,21,21,22,23,24,25,26,21,23,24,17,19,21,27,15,17,21,24,26,26,27,17,17,21,26,0,1,15,0,15,14,1,2,16,1,16,15,2,3,17,2,17,16,3,4,18,3,18,17,4,5,19,4,19,18,5,6,20,5,20,19,6,7,21,6,21,20,7,8,22,7,22,21,8,9,23,8,23,22,9,10,24,9,24,23,10,11,25,10,25,24,11,12,26,11,26,25,12,13,27,12,27,26,13,0,14,13,14,27]],[[-531,14,-521,-487,108,423,-359,-44,531,-311,-104,371,-198,103,430,-21,-50,358,126,-87,384,283,-62,214,372,-48,338,428,-105,177,385,78,40,526,3,-131,429,26,-194,535,117,-463,-476,1024,-492,-480,1008,443,-313,969,491,-274,936,351,-174,917,450,-76,1022,313,78,1047,427,197,977,212,362,1003,313,458,939,117,353,1092,63,487,1029,-63,440,918,-263,490,1095,-474],[0,13,12,12,11,10,10,9,8,7,6,5,10,8,7,0,12,10,2,1,0,5,4,3,3,2,0,0,10,7,7,5,3,7,3,0,27,14,15,15,16,17,17,18,19,19,20,21,21,22,23,24,25,26,21,23,24,17,19,21,27,15,17,24,26,27,17,21,24,17,24,27,0,1,15,0,15,14,1,2,16,1,16,15,2,3,17,2,17,16,3,4,18,3,18,17,4,5,19,4,19,18,5,6,20,5,20,19,6,7,21,6,21,20,7,8,22,7,22,21,8,9,23,8,23,22,9,10,24,9,24,23,10,11,25,10,25,24,11,12,26,11,26,25,12,13,27,12,27,26,13,0,14,13,14,27]]].map(([p,i])=>{
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(i.flatMap(j=>p.slice(j*3,j*3+3).map(n=>n*.001)),3));
  g.computeVertexNormals();return g;
 });
 const plate=(mat,x,y,z,...args)=>PT.add(mat,fragments[9+Math.floor(4*hash(x+y,z))%4],x,y,z,...args);
 const lowY=(x,z,w,d)=>{let lo=1e9;for(const e of[[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5],[0,0]])lo=Math.min(lo,H(x+e[0]*w,z+e[1]*d));return lo;};
 const placed=[],okAt=(x,z,rad)=>free(x,z,rad)&&placed.every(p=>Math.hypot(x-p[0],z-p[1])>rad+p[2]);
 // ---- shared pieces ----
 // low rubble heap sunk into the ground: one flattened mound + embedded angular chunks (no free cubes: every chunk cuts the ground)
 function heap(x,z,s,dir){const y=H(x,z);PT.add(ST,PT.G.ico(0),x,y-s*.3,z,s*1.3,s*.5,s*1.1,(r()-.5)*.25,r()*3,(r()-.5)*.25,jit(r()<.5?CON2:SOOT,r()<.5?.75:1.1));   // r8 F2: faceted, darker, deeper (vision: 'pale smooth eggs')
  const n=3+((r()*4)|0);for(let k=0;k<n;k++){const a=r()*6.283,d=s*(.25+.8*r()),px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d,c=s*(.22+.3*r());
   box(ST,px,H(px,pz)-c*.45,pz,c*(1.2+r()),c*(.5+.5*r()),c*(.7+r()*.8),(r()-.5)*.5,r()*3,(r()-.5)*.5,jit(r()<.35?SOOT:r()<.6?CON:CON2,.85));}
  if(r()<.35){const a=dir==null?r()*6.283:dir,px=x+Math.cos(a)*s*.4,pz=z+Math.sin(a)*s*.4;box(ST,px,H(px,pz)-.05,pz,s*1.1,.07,s*.5,(r()-.5)*.5,-a,(r()<.5?-1:1)*(.25+.3*r()),jit(CON2,.9));}   // a slab leaning on the heap
  if(r()<.4)vine(x,z,s*1.3);}
 function vine(x,z,len){const a=r()*6.283;for(let k=0;k<3;k++){const q=(k-1)*len*.35,px=x+Math.cos(a)*q,pz=z+Math.sin(a)*q;box(FO,px,H(px,pz)-.01,pz,.11+.06*r(),.05,len*.4,0,-a+(r()-.5)*.5,0,jit(MOSS,.9));}}
 function scrub(x,z,s){const n=2+((r()*3)|0);for(let k=0;k<n;k++){const a=r()*6.283,d=s*.6*r(),px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d,q=s*(.5+.5*r());
  PT.add(FO,PT.G.ico(0),px,H(px,pz)-q*.12,pz,q*(.9+.5*r()),q*(.32+.2*r()),q*(.8+.5*r()),(r()-.5)*.3,r()*3,(r()-.5)*.3,jit(r()<.45?SCRUB:r()<.7?MOSS:DRY,.95));}}
 function deadTree(x,z){const y=H(x,z),hh=.9+r()*.8;PT.add(B,PT.G.cyl(5,.55),x,y-.05,z,.055,hh,.055,(r()-.5)*.12,0,(r()-.5)*.12,cv(DEAD,1));
  for(let k=0;k<3+((r()*2)|0);k++){const t=.45+.45*r(),bl=.3+.35*r();box(B,x,y+t*hh,z,.025,bl,.025,.6+.5*r(),r()*6.283,0,cv(DEAD,1.05));}}
 function emberCluster(x,z,k){const n=3+((r()*4)|0);for(let i=0;i<n;i++){const px=x+(r()-.5)*.7,pz=z+(r()-.5)*.7;glows.push({x:px,y:H(px,pz)+.1,z:pz,size:.28+r()*.24,c:lin(r()<.5?'#FF6A24':'#E8501A').multiplyScalar((.7+.3*r())*(k||1)),an:[.45,1.4+r()*2.2,r()*6,1]});}
  glows.push({x,y:H(x,z)+.25,z,size:1.3,c:lin('#B8401A').multiplyScalar(.2*(k||1)),an:[.25,.9+r(),r()*6,1]});}   // r9 Q1b: small flickering points + a small soft halo (vision: 'large red stickers')
 const embers=[];
 // ---- broken tower stumps: jagged diagonal break, missing corner, slab edges + rebar at the break, roof collapsed inside ----
 const towers=[];for(let t=0;t<260&&towers.length<9;t++){const a=r()*6.283,rr=CR+1.1+r()*(R*1.08-CR-1.1),x=Math.cos(a)*rr,z=Math.sin(a)*rr;if(r()>dens(x,z)+.2)continue;
  const w=1.4+r()*.9,d=1.3+r()*.8;if(!okAt(x,z,Math.max(w,d)*.75+.45)||streetD(x,z)<.85)continue;placed.push([x,z,Math.max(w,d)*.75]);towers.push({x,z,w,d,h:3.2+r()*3.6*(1-.35*(rr-CR)/R),ry:GA+(r()<.5?0:Math.PI/2)});}
 for(const T of towers){const y=lowY(T.x,T.z,T.w,T.d)-.2,c=Math.cos(T.ry),s=Math.sin(T.ry),L=(lx,lz)=>[T.x+lx*c+lz*s,T.z-lx*s+lz*c],FH=.5,dg=Math.hypot(T.w,T.d)*.5;
  const ca=r()*6.283,cdx=Math.cos(ca),cdz=Math.sin(ca),cc=r()*6.283,ccx=Math.cos(cc),ccz=Math.sin(cc);   // break slope direction, missing corner direction
  const scorch=.7+.3*Math.cos(Math.atan2(T.z,T.x)-Math.atan2(-T.z,-T.x)+Math.PI);
  const hAt=(lx,lz)=>{const pj=(lx*cdx+lz*cdz)/dg;let h=T.h*(.18+.82*(.5+.5*pj));const q=(lx*ccx+lz*ccz)/dg;if(q>.45)h=Math.min(h,T.h*(.1+.12*r()));return h;};
  // r9 Q1 (vision r8 'slatted crates'): facade = punched-window grid (pier per column + spandrel cell per floor; the dark gutted
  // interior shows through the openings), broken grid: missing spandrels / piers, blown-out holes, charred streaks running up from
  // burnt-out floors; per-tower cladding tone; exposed lift core standing above the break
  const base=FAC[(r()*FAC.length)|0],tk=.85+.3*r();let lo=1e9;
  const cols=[];for(const[ax,len,o]of[[0,T.w,T.d/2],[0,T.w,-T.d/2],[1,T.d,T.w/2],[1,T.d,-T.w/2]]){const nc=Math.max(3,Math.round(len/.5)),cw=len/nc;
   for(let k=0;k<nc;k++){const u=(k+.5)/nc-.5,lx=ax?o:u*len,lz=ax?u*len:o;
    const hc=Math.max(.5,hAt(lx,lz)*(.6+.6*r())-(r()<.45?FH*(1+3*r()):0));lo=Math.min(lo,hc);   // r9 Q1b: stronger ragged top (vision: 'flat tops = intact short buildings')
    const sk=r()<.28?.55+.4*r():.12*r(),s0=Math.floor(r()*4)*FH;cols.push({ax,len,o,u,lx,lz,hc,cw,sk,s0});}}
  box(ST,T.x,y,T.z,T.w*.9,Math.max(.4,lo-.15),T.d*.9,0,T.ry,0,cv(SOOT,.45));   // gutted dark interior read through the window openings
  {const p=L(-ccx*T.w*.12,-ccz*T.d*.12),ch=Math.max(lo+.6,T.h*(.72+.22*r()));box(ST,p[0],y,p[1],T.w*.3,ch,T.d*.32,0,T.ry,0,jit(CON2,.85));box(ST,p[0],y+ch-.02,p[1],T.w*.31,.06,T.d*.33,(r()-.5)*.3,T.ry,(r()-.5)*.3,cv(SOOT,.8));}   // exposed lift core
  for(const C of cols){const{ax,o,lx,lz,hc,cw,sk,s0}=C,p=L(lx,lz),sh=(f)=>Math.min(.92,(1-scorch)*.5+sk*smooth(s0-FH,s0+FH*2,f*FH));
   const pc=mix(base,SOOT,sh(hc/FH)*.8);if(r()>.08)box(B,p[0],y,p[1],ax?.16:cw*.3,hc,ax?cw*.3:.16,0,T.ry,0,jit(pc,tk*.92));   // pier (8 % missing)
   const nf=Math.floor(hc/FH);for(let f=0;f<nf;f++){if(f>0&&r()<.13)continue;const yb=f*FH,top=Math.min(FH*.52,hc-yb);if(top<.08)continue;   // spandrel band (13 % blown out)
    box(B,p[0],y+yb,p[1],ax?.14:cw*1.01,top,ax?cw*1.01:.14,0,T.ry,0,jit(mix(base,SOOT,sh(f)),tk));}
   if(hc>.8&&r()<.45)for(let j=0;j<2;j++){const q=L(lx+(r()-.5)*.1,lz+(r()-.5)*.1);box(ME,q[0],y+hc-.02,q[1],.04,.3+.35*r(),.04,(r()-.5)*1.1,r()*3,(r()-.5)*1.1,cv(REBAR,.8));}   // rebar stubs
   if(r()<.22&&hc>1){box(FO,p[0],y,p[1],ax?.19:cw*.8,hc*(.2+.4*r()),ax?cw*.8:.19,0,T.ry,0,jit(MOSS,.95));}}   // vines climbing the lower facade
  // Soot-dark recessed glazing, torn cladding and fire behind broken bays.
  for(const C of cols){
   const {ax,o,lx,lz,hc,cw}=C,sign=Math.sign(o);
   const at=(v)=>L(lx+(ax?sign*v:0),lz+(ax?0:sign*v));
   const [px,pz]=at(-.068),[fx,fz]=at(.084);
   for(let j=0;j<Math.floor(hc/FH);j++){
    const n=hash(px+j*3.7,pz),yy=y+j*FH;
    if(n<.37)continue;
    const hot=n>.893&&j<4;
    box(hot?(mats.light||B):B,px,yy+.242,pz,ax?.024:cw*.94,.23,ax?cw*.94:.024,0,T.ry,0,
     hot?[.88,.095+.22*hash(j,px),.017]:cv(lin('#15202A'),.55+n));
    if(n>.55)box(ME,fx,yy+.19,fz,ax?.042:cw,.049,ax?cw:.042,0,T.ry,0,cv(EDGE,.8));
    if(hot)glows.push({x:fx,y:yy+.33,z:fz,size:.88,c:lin('#FF6223').multiplyScalar(.63),an:[.46,1.8+n,j*2,1]});
   }
  }
  // Bent reinforcing bars and exposed steel at the jagged floor line.
  for(const {ax,o,lx,lz,hc,cw} of cols){
   if(hc<1||hash(lx*5+T.x,lz+T.z)<.44)continue;
   const sign=Math.sign(o),p=L(lx,lz);
   const tip=(u,v,h)=>{const q=L(lx+(ax?v*sign:u),lz+(ax?u:v*sign));return[q[0],y+hc+h,q[1]];};
   const bend=.15+.34*hash(p[1],p[0]);
   member(tip(0,0,-.1),tip(.09,.13,.25),.043,cv(REBAR,.65));
   member(tip(.09,.13,.25),tip(-cw*.6,bend,.11),.04,cv(RUST,1));
   if(bend>.3)member(tip(0,.02,-.18),tip(.36,.43,-.98),.095,cv(CON2,.82),.19);
  }
  // top floor slab at the lowest break; above it only 2-3 broken plates hanging from the high side
  {const nf=Math.floor(lo/FH);if(nf>0)plate(ST,T.x,y+nf*FH-.05,T.z,T.w*.99,.08,T.d*.99,0,T.ry,0,cv(EDGE,.9+.1*r()));}
  for(let k=0;k<2+((r()*2)|0);k++){const yy=lo+(T.h-lo)*(.2+.6*r()),ox=-cdx*T.w*.3,oz=-cdz*T.d*.3,pp=L(ox,oz);
   plate(ST,pp[0],y+yy,pp[1],T.w*(.45+.3*r()),.09,T.d*(.45+.3*r()),(r()<.5?-1:1)*(.55+.35*r()),T.ry+(r()-.5)*.3,(r()<.5?-1:1)*(.3+.3*r()),cv(EDGE,.85+.15*r()));}
  {const p=L(-cdx*.15,-cdz*.15);plate(ST,p[0],y+Math.max(.6,lo*.55),p[1],T.w*.75,.09,T.d*.7,(r()<.5?-1:1)*(.45+.2*r()),T.ry,(r()-.5)*.35,cv(SOOT,1.2));}   // roof / upper floors collapsed inside, leaning
  // rubble heaps at the foot on the low side + around
  heap(T.x+cdx*(dg+.4),T.z+cdz*(dg+.4),.75+.35*r(),ca);heap(T.x+ccx*(dg+.25),T.z+ccz*(dg+.25),.55+.3*r());if(r()<.6){const a=r()*6.283;heap(T.x+Math.cos(a)*(dg+.3),T.z+Math.sin(a)*(dg+.3),.4+.25*r());}
  if(r()<.4){const a=r()*6.283;scrub(T.x+Math.cos(a)*(dg+.5),T.z+Math.sin(a)*(dg+.5),.35);}
  if(r()<.75){emberCluster(T.x+cdx*(dg+.3),T.z+cdz*(dg+.3));embers.push([T.x,T.z]);}}
 // ---- toppled towers: a short stump + the body lying in 2-3 broken segments along / across the streets, debris at each break ----
 let fallen=0;for(let t=0;t<220&&fallen<3;t++){const a=r()*6.283,rr=CR+1+r()*(R*.95-CR-1),x=Math.cos(a)*rr,z=Math.sin(a)*rr;if(r()>dens(x,z)+.25||!okAt(x,z,1.2))continue;
  const ax=GA+(r()<.5?0:Math.PI/2)+(r()<.5?0:Math.PI)+(r()-.5)*.25,dx=Math.cos(ax),dz=Math.sin(ax),len=5+r()*2.5,w=1.15+r()*.4;let ok=true;
  for(let q=.15;q<=1.05;q+=.15){const px=x+dx*len*q,pz=z+dz*len*q;if(Math.hypot(px,pz)<CR-.3||!free(px,pz,.7)||placed.some(p=>Math.hypot(px-p[0],pz-p[1])<p[2]+.5))ok=false;}if(!ok)continue;
  fallen++;placed.push([x,z,1.1]);for(let q=.35;q<=1;q+=.3)placed.push([x+dx*len*q,z+dz*len*q,w*.6]);
  const ry0=Math.atan2(dx,dz),ys=lowY(x,z,w,w)-.15;   // standing stump (jagged columns) where it broke off
  for(let k=0;k<4;k++)for(const sg of[-1,1]){const u=(k+.5)/4-.5,lx=u*w,lz=sg*w/2;const px=x+lx*Math.cos(ry0)+lz*Math.sin(ry0),pz=z-lx*Math.sin(ry0)+lz*Math.cos(ry0);
   box(B,px,ys,pz,w/4*.6,.6+r()*(sg>0?1.4:.6),.15,0,ry0,0,jit(CON2,.95));}
  // Compress the shattered sections along the fall line to keep them on the apron.
  let reach=w*.55;
  for(let q=reach;q<len;q+=.12){
   const px=x+dx*q,pz=z+dz*q;
   if(Math.hypot(px,pz)>rOut(Math.atan2(pz,px))-.42)break;
   reach=q;
  }
  let u=w*.55;const nseg=2+((r()*2)|0);for(let k=0;k<nseg;k++){const sl=Math.max(.52,reach-w*.55-.18*nseg)/nseg*(.85+.15*r()),cx=x+dx*(u+sl/2),cz=z+dz*(u+sl/2),yy=Math.min(H(cx-dx*sl*.4,cz-dz*sl*.4),H(cx+dx*sl*.4,cz+dz*sl*.4))-.18;
   const ry=ry0+(r()-.5)*.5,sh=w*(.8+.15*r()),rz=(r()-.5)*.35,rx=(r()-.5)*.22,fc=mix(FAC[(r()*FAC.length)|0],SOOT,.3+.2*r());box(B,cx,yy-.1,cz,w,sh,sl,rx,ry,rz,jit(fc,.9));   // r8 F2: segments knocked askew + sunk
   // r9 Q1b (vision r8/r9 'ribbed slabs read as crates / containers'): the facade lies on its side -> punched-window grid on both sides
   // and the top (dark openings, some missing), no uniform ribs
   const nb=Math.max(3,Math.round(sl/.5)),SM=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),lp=(a,b,c)=>new THREE.Vector3(a,b,c).applyMatrix4(SM).add(new THREE.Vector3(cx,yy-.1,cz));
   for(let j=0;j<nb;j++){const q=-sl/2+(j+.5)*sl/nb;
    for(let v=0;v<2;v++){if(r()<.2)continue;for(const sg of[-1,1]){const p=lp(sg*(w/2+.01),sh*(.28+.44*v)-.12,q);box(ST,p.x,p.y,p.z,.03,.24,sl/nb*.5,rx,ry,rz,cv(SOOT,.5));}}
    for(const u of[-.25,.25])if(r()>.25){const p=lp(u*w,sh+.002,q);box(ST,p.x,p.y,p.z,w*.28,.02,sl/nb*.5,rx,ry,rz,cv(SOOT,.5));}}
   box(ST,cx+dx*sl/2,yy+.05,cz+dz*sl/2,w*.95,sh*.85,.06,0,ry,0,cv(SOOT,.8));   // dark broken end face (hollow floors)
   u+=sl+.09+r()*.12;heap(x+dx*(u-.45),z+dz*(u-.45),.75+.3*r(),ax);for(let q=0;q<3;q++){const px=x+dx*(u-.45)+(r()-.5)*1.2,pz=z+dz*(u-.45)+(r()-.5)*1.2,c=.25+.25*r();box(ST,px,H(px,pz)-.1,pz,c*2,c,c*1.4,(r()-.5)*.8,r()*3,(r()-.5)*.8,jit(CON2,.9));}}   // wide gap + crushed chunks fanning out at each break
  heap(x+dx*(w*.3),z+dz*(w*.3),.65,ax);emberCluster(x+dx*reach*.5,z+dz*reach*.5,.9);embers.push([x+dx*reach*.5,z+dz*reach*.5]);}
 // ---- roofless low shells (2-3 storeys): walls broken to jagged stubs, roof slab collapsed inside, rubble heap filling the room ----
 let shells=0;for(let t=0;t<600&&shells<20;t++){const a=r()*6.283,rr=CR+.7+Math.pow(r(),.8)*(rOut(a)*.88-CR-.7),x=Math.cos(a)*rr,z=Math.sin(a)*rr;if(r()>dens(x,z)+.1)continue;
  const w=.9+r()*1.1,d=.8+r()*.9;if(!okAt(x,z,Math.max(w,d)*.6+.2)||streetD(x,z)<.65)continue;placed.push([x,z,Math.max(w,d)*.6]);shells++;
  const ry=GA+(r()<.5?0:Math.PI/2)+(r()-.5)*.1,c=Math.cos(ry),s=Math.sin(ry),y=lowY(x,z,w,d)-.12,hh=.7+r()*.9,L=(lx,lz)=>[x+lx*c+lz*s,z-lx*s+lz*c],cd=r()*6.283;
  for(const[ax,len,o]of[[0,w,d/2],[0,w,-d/2],[1,d,w/2],[1,d,-w/2]]){const nc=Math.max(2,Math.round(len/.32));for(let k=0;k<nc;k++){if(r()<.2)continue;const u=(k+.5)/nc-.5,lx=ax?o:u*len,lz=ax?u*len:o,p=L(lx,lz),cw=len/nc*.95;
    const pj=(lx*Math.cos(cd)+lz*Math.sin(cd))/(Math.hypot(w,d)*.5),h2=Math.max(.2,hh*(.3+.7*(.5+.5*pj))*(.75+.4*r()));box(B,p[0],y,p[1],ax?.12:cw,h2,ax?cw:.12,0,ry,0,jit(r()<.5?CON:CON2,.9));}}
  box(ST,x,y+.15,z,w*.55,.06,d*.5,(r()<.5?-1:1)*(.5+.4*r()),ry,(r()-.5)*.5,cv(SOOT,1.1));heap(x,z,Math.min(w,d)*.42);
  if(r()<.4){const a2=r()*6.283;scrub(x+Math.cos(a2)*w*.7,z+Math.sin(a2)*d*.7,.3);}
  if(r()<.2){emberCluster(x,z,.7);}}
 // ---- crater lip: raised, light-catching ejecta rim (r8 F2: vision 'no rim, reads as a vortex') + blasted debris half-buried on it ----
 for(let k=0;k<30;k++){const a=k/30*6.283+r()*.1,rr=CR*(1.02+.08*r()),x=Math.cos(a)*rr,z=Math.sin(a)*rr;if(!free(x,z,.2))continue;const s=.5+.35*r();
  PT.add(ST,PT.G.ico(0),x,H(x,z)-.3*s,z,s*.9,s*(.3+.2*r()),s*1.3,(r()-.5)*.3,-a+(r()-.5)*.4,(r()-.5)*.3,jit(r()<.35?RUST:r()<.6?SOOT:LIP,r()<.5?.75:.95));}   // r9 Q1: darker, smaller, warm soot / rust / ash (vision: pale lilac mounds read as snow)
 for(let k=0;k<22;k++){const a=k/22*6.283+r()*.2,rr=CR*(.9+.2*r()),x=Math.cos(a)*rr,z=Math.sin(a)*rr;if(free(x,z,.3))heap(x,z,.3+.3*r(),a);}
 // r9 Q1 (vision r8 'crater = black void'): visible floor - scorched rock + rubble on the bowl floor, a pool of dark water in the lowest part
 let pool=null;{let mn=1e9,mx=0,mz=0;for(let k=0;k<90;k++){const a=k*2.4,rr=CR*.62*Math.sqrt(k/90),x=Math.cos(a)*rr,z=Math.sin(a)*rr,h=H(x,z);if(h<mn){mn=h;mx=x;mz=z;}}
  const rp=CR*.34;let em=1e9;for(let k=0;k<24;k++){const a=k/24*6.283;em=Math.min(em,H(mx+Math.cos(a)*rp,mz+Math.sin(a)*rp));}const lv=Math.min(mn+.4,em-.06);
  if(lv>mn+.08){const g=new THREE.CircleGeometry(rp,30);g.rotateX(-Math.PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),k=1+.18*(vn(x*1.3+9,z*1.3+4)-.5);p.setXYZ(i,mx+x*k,lv,mz+z*k);}
   const wm=new THREE.MeshStandardMaterial({color:'#2A3034',roughness:.88,metalness:0});   // r10 B: dark rough water (was #34465A r .12 m .2 = sky-blue flat quad); S2: matte ash-skinned water (was #1E262E r .35 = glossy oil drop)
   wm.name='sd_pool';const m=new THREE.Mesh(g,wm);m.name='sd_pool';m.renderOrder=1;near.add(m);pool={x:mx,z:mz,r:rp,y:lv};
   glows.push({x:mx+.4,y:lv+.03,z:mz+.5,size:1.6,c:lin('#B84A1E').multiplyScalar(.14),an:[.3,2.2,1.3,0]});}}   // faint ember reflection on the water
 for(let k=0;k<26;k++){const a=r()*6.283,rr=CR*(.15+.62*Math.sqrt(r())),x=Math.cos(a)*rr,z=Math.sin(a)*rr;if(pool&&Math.hypot(x-pool.x,z-pool.z)<pool.r*1.05)continue;
  if(k<14)heap(x,z,.22+.28*r(),a);else{const c=.2+.3*r();PT.add(ST,PT.G.ico(0),x,H(x,z)-c*.3,z,c*1.4,c*.6,c,(r()-.5)*.5,r()*3,(r()-.5)*.5,jit(r()<.5?FLR2:CON2,1));}}   // rubble + scorched boulders on the floor
 for(let k=0;k<16;k++){const a=r()*6.283,rr=CR*(1.2+.9*r()),x=Math.cos(a)*rr,z=Math.sin(a)*rr;if(free(x,z,.3)&&okAt(x,z,.2))box(ST,x,H(x,z)-.06,z,.18,.1,.7+.8*r(),(r()-.5)*.2,-a+Math.PI/2+(r()-.5)*.3,0,jit(SOOT,1));}   // radial ejecta shards
 for(let k=0;k<4;k++){const a=k/4*6.283+r()*.8,rr=CR*(.35+.4*r()),x=Math.cos(a)*rr,z=Math.sin(a)*rr;emberCluster(x,z,.85);if(k<2)embers.push([x,z]);}
 // S2 (review 11-18): 4 tall jagged stumps on the rim give the crater scale (ash-grey shells, broken top step, rebar tip); own hash so
 // the r() sequence of everything below is unchanged
 for(let k=0;k<4;k++){const a=k/4*6.283+.5+hash(k*3.1,site.seed||7)*.9,rr=CR*(1.14+.1*hash(k,5.3)),x=Math.cos(a)*rr,z=Math.sin(a)*rr;if(!free(x,z,.6)||!okAt(x,z,.4))continue;
  const y=lowY(x,z,.9,.9)-.15,hh=2.6+1.6*hash(k,8.7),w=.75+.25*hash(k,2.9),ry=-a+.3*hash(k,4.1);
  box(ST,x,y,z,w*.6,hh,w*.5,.06*(hash(k,6.6)-.5),ry,.06*(hash(k,1.9)-.5),cv(CON,1));box(ST,x+.12,y+hh,z+.08,w*.55,.7+.6*hash(k,9.2),w*.5,.18,ry,-.12,cv(CON2,1));
  const local=(u,v)=>[x+u*Math.cos(ry)+v*Math.sin(ry),z-u*Math.sin(ry)+v*Math.cos(ry)];
  for(let j=0;j<hh-.26;j+=.53){
   plate(ST,x,y+j,z,w*1.23,.105,w*1.16,.13*hash(j,k),ry,-.1*hash(k,j),cv(EDGE,.95));
   if(j>hh*.45){
    const [a,b]=local(-.32*w,.26*w),[c,d]=local(-.69*w,.67*w);
    member([a,y+j+.03,b],[c,y+j-.21,d],.036,cv(REBAR,.9));
   }
   for(const side of [-1,1]){
    const [px,pz]=local(side*.45*w,.38*w);
    box(ME,px,y+j,pz,.076,.54,.076,0,ry,0,cv(REBAR,1));
    if(hash(j+side,k)>.4){
     const [a,b]=local(side*.45*w,-.19*w);
     box(B,a,y+j,b,.095,.47,w*.48,0,ry,0,cv(CON2,.85));
    }
   }
  }
  box(ME,x-.2,y+hh+.4,z,.04,.9,.04,.25,ry,.2,cv(REBAR,1));}
 // ---- street rubble, burnt-out vehicles, bent masts ----
 for(let t=0;t<200;t++){const a=r()*6.283,rr=CR+.5+Math.pow(r(),.9)*(rOut(a)*.92-CR-.5),x=Math.cos(a)*rr,z=Math.sin(a)*rr;if(r()>dens(x,z)*.8||!free(x,z,.3)||!okAt(x,z,.15))continue;heap(x,z,.22+.3*r());}   // r9 Q1: 260 -> 200 (tris for the facade grid)
 for(let t=0;t<160;t++){const a=r()*6.283,rr=CR+.8+r()*(R*1.15-CR),x=Math.cos(a)*rr,z=Math.sin(a)*rr;if(streetD(x,z)>.3||r()>dens(x,z)*.3||!free(x,z,.4)||!okAt(x,z,.2))continue;
  const[ga,gb]=toG(x,z),alongA=Math.abs(gb/BL-Math.round(gb/BL))<Math.abs(ga/BL-Math.round(ga/BL)),ry=GA+(alongA?0:Math.PI/2)+(r()-.5)*.5,yy=H(x,z);
  box(ME,x,yy-.03,z,.32,.16,.68,(r()-.5)*.15,-ry,r()<.12?Math.PI*.45:(r()-.5)*.15,jit(r()<.5?RUST:SOOT,1));box(ME,x,yy+.12,z,.28,.11,.34,0,-ry,0,cv(SOOT,.9));}
 for(let k=0;k<4;k++){const a=k/4*6.283+r()*.7,rr=R*(.8+r()*.3),x=Math.cos(a)*rr,z=Math.sin(a)*rr;if(!free(x,z,.5))continue;const yy=H(x,z),hh=2+r()*1.2,lean=.3+r()*.4,ry=r()*6.283;
  PT.add(ME,PT.G.cyl(5,.75),x,yy-.1,z,.055,hh,.055,lean,ry,0,cv(SOOT,1.2));box(ME,x+Math.sin(lean)*hh*.9*Math.sin(ry),yy+Math.cos(lean)*hh*.92,z+Math.sin(lean)*hh*.9*Math.cos(ry),.8,.045,.045,lean,ry,0,cv(SOOT,1.2));}
 // ---- overgrowth: low irregular scrub + creeping vines thicken outward, a few bare dead trees (no round crowns) ----
 for(let t=0;t<380;t++){const a=r()*6.283,rr=CR+.6+Math.sqrt(r())*(rOut(a)*1.0-CR-.6),x=Math.cos(a)*rr,z=Math.sin(a)*rr,og=smooth(R*.3,R*1.15,rr);if(r()>.13+og*.5||!free(x,z,.2))continue;   // r9 Q1b: sparser (vision: 'lush green ring works against dead city')
  const q=r();if(q<.05+.06*og)deadTree(x,z);else if(q<.35)vine(x,z,.6+.7*r());else if(q>.62)scrub(x,z,.3+.3*r()*(.6+og));}   // r10 B: scrub ~40 % fewer + grey (vision r9: read as healthy foliage)
 // ---- ground: char bowl, pale ash lip, burn streaks radiating over grey ash, cracked dark street grid, moss reclaiming outward ----
 {let E=0;for(let k=0;k<64;k++)E=Math.max(E,rOut(k/64*6.283));E*=1.04;const N=62,pos=[],col=[],idx=[];
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const x=-E+2*E*i/N,z=-E+2*E*j/N,rr=Math.hypot(x,z)+1e-4,ro=rOut(Math.atan2(z,x)),h=H(x,z),n1=vn(x*.45+3,z*.45-2),n2=vn(x*1.3,z*1.3),ux=x/rr,uz=z/rr;
   let c=mix(ASH,DUST,.35*n1);
   const st=smooth(.5,.72,vn(ux*4.2+7,uz*4.2+3)*.65+vn(ux*11+1,uz*11+5)*.35)*(1-smooth(CR+3,R*1.25,rr))*smooth(CR*.8,CR*1.2,rr);c=mix(c,CHAR,st*.75);   // burn streaks
   const sd=streetD(x,z);if(sd<.42&&rr>CR*1.1){const ck=smooth(.62,.7,vn(x*3.1,z*3.1));c=mix(c,ROAD,(.8*smooth(.42,.18,sd)*(.6+.4*n2))*(1-.6*ck));}   // street, cracked (lighter breaks)
   const lip=Math.exp(-Math.pow((rr*(1+.18*(n1-.5))-CR*1.02)/(CR*.13),2));c=mix(c,LIP,lip*.55);   // ash lip of the crater rim (r9 Q1: darker)
   const bowl=1-smooth(CR*.62,CR*.95,rr*(1+.2*(n1-.5)));const fl=mix(mix(FLR,CHAR,.55*smooth(.45,.75,n2)),FLR2,.5*smooth(.55,.8,n1));c=mix(c,fl,bowl*.92);   // r9 Q1: scorched-rock floor (was CHAR .85 = black void)
   c=mix(c,CHAR,.55*Math.exp(-Math.pow((rr-CR*.84)/(CR*.09),2)));   // dark scorched ring at the foot of the bowl wall (reads the rim)
   c=mix(c,RIM,.55*Math.exp(-Math.pow((rr*(1+.08*(n1-.5))-CR*.97)/(CR*.045),2)));   // r9 Q1b: crisp warm ash rim edge (bowl reads as a bowl, not a hole)
   const og=smooth(R*.45,R*1.2,rr)*smooth(.35,.7,n1*.6+n2*.4);c=mix(c,MOSS,og*.65);
   const al=1-smooth(.7,1,rr/ro);pos.push(x,h+.045,z);col.push(c.r,c.g,c.b,al);}
  const A=k=>col[k*4+3]>.01;for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i,b=a+1,d=a+N+1,e=d+1;if(A(a)||A(b)||A(d)||A(e))idx.push(a,d,b,b,d,e);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,4));g.setIndex(idx);g.computeVertexNormals();
  const m=new THREE.Mesh(g,mats.ground||new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95}));m.name='sd_ground_ash';m.renderOrder=1;near.add(m);}
 // Remains of the cross-basin railway. The two decks end at different heights.
 const steel=cv(lin('#39434A'),1),oxide=cv(lin('#AE5230'),1),rail=cv(lin('#AEA490'),1),black=cv(SOOT,.6);
 function member(a,b,w,c,d=w){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
  box(ME,...a,w,Math.hypot(dx,dy,dz),d,Math.atan2(Math.hypot(dx,dz),dy),Math.atan2(dx,dz),0,c);
 }
 const bx=1.15;
 for(const side of [-1,1]){
  const south=side>0,top=Math.max(H(bx,5.2*side),H(bx,4.8*side))+.65;
  const pt=(t,x=0,h=0)=>[bx+x,top+h-Math.max(0,t-1.35)*(south?.18:1.05),(5.85-t)*side];
  const end=south?4.84:3.9;
  if(!free(bx,side*5.85,.95))continue;
  for(const t of [.32,1.35,2.65]){
   const [x,y,z]=pt(t),floor=H(x,z)-.28;
   if(floor>=y-.18)continue;
   box(ST,x,floor,z,.62,y-floor-.17,.39,0,0,0,cv(CON2,.94));
   box(ST,x,y-.32,z,1.56,.2,.45,0,0,0,cv(CON,1));
  }
  for(const e of [-1,1]){
   const xx=e*.64,ht=south?4.5:1.7+(e+1)*.29;
   const p=pt(1.35,xx,ht);
   member(pt(1.35,xx,-.18),p,.16,oxide,.24);
   member(pt(1.35,xx,ht-.25),pt(0,xx),.047,steel);
   for(let j=0;j<3;j++)member(pt(1.35,xx,ht-.24*j),pt(2.55+j*(south?1.07:.62),xx),.034,rail);
   if(south)member(p,pt(1.35,0,ht),.16,oxide);
   else member(p,pt(1.04,xx+.11,ht+.43),.065,steel);
  }
  for(const [a,b] of [[0,1.35],[1.35,end]]){
   member(pt(a,0,-.085),pt(b,0,-.085),1.34,steel,.16);
   for(const e of [-1,1]){
    member(pt(a,.61*e,.018),pt(b,.61*e,.018),.085,oxide,.16);
    member(pt(a,.29*e,.051),pt(b+.17,.29*e,.051),.048,rail);
   }
   for(let t=a+.1;t<b;t+=.24)member(pt(t,-.47,.02),pt(t,.47,.02),.055,black);
  }
  // Box girders, broken webs and hanging power cables at both fracture faces.
  for(const e of [-1,1]){
   const p=(t,h)=>pt(t,e*.59,h);
   for(let j=0;j<5;j++){
    const a=1.35+(end-1.35)*j/5,b=a+(end-1.35)/5;
    member(p(a,-.38),p(b,-.38),.069,steel);
    member(p(a,-.37),p((a+b)/2,-.095),.047,oxide);
    if(j<4)member(p((a+b)/2,-.095),p(b,-.37),.047,oxide);
   }
   const start=p(1.35,south?4.1:1.75),tip=pt(end+.33,e*.86,-1.14);
   const loose=t=>start.map((v,i)=>v+(tip[i]-v)*t+(i===1?-1.22:i===0?e*.27:0)*Math.sin(t*Math.PI));
   for(let j=0;j<9;j++)member(loose(j/9),loose((j+1)/9),.034,steel);
   member(p(end,-.38),pt(end+.56,e*.67,-.77),.066,oxide);
   member(pt(end+.56,e*.67,-.77),pt(end+.67,e*.58,-1.22),.058,steel);
  }
  if(south){
   // Burnt passenger car, stranded on the last intact span.
   const paint=cv(lin('#AD512C'),1);
   [paint,paint,oxide,black,steel,rail,rail,steel,black].forEach((color,k)=>{
    PT.add(ME,fragments[k],...pt(3.44,0,.083),1,1,1,-.178,0,.067,color);
   });
   for(const e of [-1,1]){
    for(const t of [2.65,3.9]){
     const [x,y,z]=pt(t,e*.32,.115);
     PT.add(ME,PT.G.cyl(8,1),x,y,z,.111,.078,.111,0,0,-e*Math.PI/2,black);
    }
    member(pt(4.03,e*.426,.68),pt(4.44,e*.49,.42),.049,oxide);
   }
   for(const e of [-1,1]){
    const lip=pt(4.82,e*.56,.08);
    member(lip,pt(5.24,e*.58,-.32),.065,oxide);
    member(pt(5.24,e*.58,-.32),pt(5.46,e*.52,-1.18),.053,steel);
   }
   box(ME,...pt(4.57,.02,.34),.7,.236,.06,-.178,0,-.14,black);
  }
 }
 // A run of slabs buried in the bowl below the broken span.
 for(let j=0;j<5;j++){
  const x=.35+j*.33,z=-.94+j*.58;
  plate(ST,x,H(x,z)-.07,z,1.4,.18,.57,.13*j,-.12*j,.09,cv(CON2,.87));
 }
 // Small hot pockets in otherwise cold rubble.
 for(const [x,z] of embers)for(let j=0;j<11;j++){
  const a=j*2.4,d=.23+.49*hash(j,x),px=x+d*Math.cos(a),pz=z+d*Math.sin(a);
  if(Math.hypot(px,pz)>rOut(Math.atan2(pz,px))*.92)continue;
  PT.add(mats.light||B,PT.G.ico(0),px,H(px,pz)+.105,pz,.07+.11*hash(j,z),.07,.09,0,a,0,[.85,.09+.22*hash(j,z),.02]);
 }
 // ---- smoke: 3 soft grey columns rising from ember spots (r9 Q1: vision r8 'no smoke visible' -> bigger, denser puffs, size cap 170 px) ----
 embers.slice(0,3).forEach((e,j)=>{const y=H(e[0],e[1])+.3;for(let k=0;k<22;k++)smokes.push({x:e[0]+(r()-.5)*.35,y,z:e[1]+(r()-.5)*.35,period:15+j*2.2,phase:k/22+j*.07,c:new THREE.Color(k%5===0?'#B0A49C':'#B2ACB6'),size:1.42});});
 // Keep the distant tier on the atlas materials.
 const pst=PT.flush(near,'sd_parts'),tb=performance.now();
 const gp=K.glowPoints(glows,near,TU,ctx,1,1.2),sp=K.smokePoints(smokes,near,TU,ctx,1,{k:.31,rise:3.65,cap:125,dx:1.32,dz:.56});const T=K.cloneTier(near,'selfdestruct_mid');   // r9 Q1b: wind-tilted plumes (read from the steep close camera)
 T.mid.traverse(o=>{if(o.isMesh)for(const [base,finish] of worn)if(o.material===finish)o.material=base;});
 // Windblown ash stays close to the scar. Both tiers share the time uniform.
 const dust=[];
 for(let j=0;j<164;j++){
  const a=j*2.4,d=6.8*Math.sqrt(hash(j,74)),x=d*Math.cos(a),z=d*Math.sin(a);
  dust.push({x,y:H(x,z)+.28,z,phase:hash(j,7),period:5+hash(j,14)*7,size:.044+.054*hash(j,11),c:lin(j%7?'#AEA69C':'#F47A36')});
 }
 const dg=new THREE.BufferGeometry();
 dg.setAttribute('position',new THREE.Float32BufferAttribute(dust.flatMap(p=>[p.x,p.y,p.z]),3));
 dg.setAttribute('color',new THREE.Float32BufferAttribute(dust.flatMap(p=>p.c.toArray()),3));
 dg.setAttribute('drift',new THREE.Float32BufferAttribute(dust.flatMap(p=>[p.period,p.phase,p.size]),3));
 const dm=new THREE.ShaderMaterial({uniforms:TU,transparent:true,depthWrite:false,
  vertexShader:`uniform float uT,uAn; attribute vec3 color,drift; varying vec4 shade;
   void main(){float t=fract(drift.y+uAn*uT/drift.x);
    vec3 p=position+vec3(3.6*t,4.2*t+.18*sin(t*12.+drift.x),1.4*t);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    gl_PointSize=clamp(860.*drift.z/max(gl_Position.w,1.),1.,3.);
    shade=vec4(color,.76*sin(3.14159*t));}`,
  fragmentShader:`varying vec4 shade;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(shade.rgb,shade.a*(1.-smoothstep(.24,.5,r)));}`});
 const ash=new THREE.Points(dg,dm);ash.name='sd_drifting_ash';near.add(ash);T.mid.add(ash.clone());
 const out={near,mid:T.mid,TU,anim(t){TU.uT.value=site.rm?0:t;if(gp)gp.sync();if(sp)sp.sync();}};
 let tris=0,draws=0;near.traverse(m=>{if((m.isMesh||m.isPoints)&&m.geometry){draws++;const g=m.geometry;tris+=m.isPoints?0:(g.index?g.index.count/3:g.attributes.position.count/3);}});
 out.stats={nearTris:Math.round(tris),nearDraws:draws,midTris:Math.round(tris),midDraws:draws,towers:towers.length,fallen,shells,pool:pool?+pool.r.toFixed(2):0,embers:glows.length,smokes:smokes.length,parts:pst,buildMs:+(tb-t0).toFixed(1),R:+R.toFixed(2)};
 out.anchors={scar:{x:0,y:H(0,0),z:0}};return out;}};
})();
