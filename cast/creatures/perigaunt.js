// Perigaunt: tide giant, boss. A wading bird as tall as a headland, carrying the moon in its wings.
(window.Cast = window.Cast || {}).perigaunt = {
  bound: [0, 2.35, .1, 2.95], ink: '#070b1c', rim: '#a9c4ff', rimAmt: .6,
  view: { bg: '#31466f', target: [-.42, 2.3, .1], fov: 40, far: 7 },
  mats: {
    MOON: { ramp: ['#cfa763', '#f3dc9a', '#fff0c4', '#fffdf0'], glow: 1 },
    CRATER: { ramp: ['#9c8472', '#c9b392', '#e0cfa4', '#f2e6c0'], glow: 1 },
    WING: { ramp: ['#0c1030', '#1b2354', '#33408a', '#6f86cf'], gloss: .15 },
    TIP: { ramp: ['#0c1032', '#171f50', '#28357c', '#5268b8'], gloss: .2 },
    INNER: { ramp: ['#0a1c44', '#123a6c', '#1f6a94', '#5cc0c4'], gloss: .3 },
    STAR: { ramp: ['#ffe9a6', '#fff4c8', '#ffffff', '#ffffff'], glow: 1 },
    NECK: { ramp: ['#3c4468', '#6d7aa4', '#aab7d6', '#eaf0fa'] },
    BIB: { ramp: ['#7885a8', '#b7c3da', '#e8eef6', '#ffffff'] },
    BEAK: { ramp: ['#5a2a12', '#b4601c', '#eea23a', '#ffdf8a'], gloss: .6 },
    HORN: { ramp: ['#1a1220', '#33222e', '#5a3c42', '#8f6a62'], gloss: .6 },
    LEG: { ramp: ['#3a1c2c', '#7a3440', '#b85a50', '#eb9a78'], gloss: .2 },
    WEED: { ramp: ['#0d2c2c', '#1c5a48', '#3f8c56', '#9cc873'] },
    SHELL: { ramp: ['#6d6a78', '#a5a2a6', '#dcd8cc', '#ffffff'] },
    EYE: { ramp: ['#ffd76a', '#ffe99a', '#fff6c8', '#ffffff'], glow: 1, weight: 3 },
    PUPIL: { ramp: ['#060818', '#060818', '#141a38', '#2c3768'], gloss: 1, weight: 2 },
    SHINE: { ramp: ['#ffffff', '#ffffff', '#ffffff', '#ffffff'], glow: 1 },
  },
  // J: 0 moon centre, 1 head, 2 beak aim, 4-13 neck, 14-17 right leg (hip, knee, ankle, toe aim), 18-21 left leg, 22-30 crest plumes, 31-39 bib
  glsl: `
const float MR=.60;
float feather(vec3 p,vec3 r){return ell(p,r);}
void wing(vec3 p,float sd,float open){
 vec3 q=vec3(p.x*sd,p.yz);q-=vec3(.02,.0,-.62);q.xy*=rot(open*.10);q.xz*=rot(open);q+=vec3(.02,.0,-.62);
 // q is moon space with the wing folded shut over the +x half; its rim lies in the plane x=0
 vec3 c=q-vec3(.0,-.02,-.05);float ext=smoothstep(.15,1.5,open);float rx=mix(.735,.20,ext);float el=ell(c,vec3(rx,.78,.80));float inn=ell(c-vec3(-.02,0,.0),vec3(rx-.045,.735,.755));
 float ph=atan(-(q.y+.02),q.z+.05);
 float d=max(max(el,-inn),-(q.x+.02));
 if(inn<-el)add(d*.8,WING,vec3(q.y,q.z,31.));else add(d*.8,WING,vec3(ph,length(q.yz),30.));
 for(int row=0;row<2;row++){float st=row==0?.215:.225,of=row==0?0.:.11;float lo=row==0?-3.:-3.,hi=row==0?9.:8.;
  float id=clamp(floor((ph-of)/st+.5),lo,hi);float an=id*st+of;float u=(id-lo)/(hi-lo);
  float L=mix(.10,(row==0?1.18:.66)*(.62+.55*sin(clamp(u*1.15+.25,0.,1.)*3.1416)),ext);
  vec3 r=vec3(q.x-.02+.03*float(row),q.y+.02,q.z+.05);float ca=cos(an),sa=sin(an);vec2 k=vec2(r.z*ca-r.y*sa,r.z*sa+r.y*ca);
  k.x-=.66;r.x+=.10*k.x*k.x;vec3 g=vec3(k.y+.10*k.x*k.x,r.x,k.x-L*.45);
  add(ell(g,vec3(.098+.02*ext,.030,L*.62+.05))*.7,row==0?TIP:WING,vec3(g.x,g.z/(L+.05),32.));}
}
void creature(vec3 p){
 vec3 c=p-J[0];c.yz*=rot(P[0]);c.xy*=rot(P[1]);
 float cr=0.;
 {vec3 n=normalize(c);cr+=smoothstep(.985,.995,dot(n,normalize(vec3(.35,.25,.9))));cr+=smoothstep(.955,.975,dot(n,normalize(vec3(-.45,-.15,.85))));cr+=smoothstep(.975,.988,dot(n,normalize(vec3(.15,-.62,.75))));cr+=smoothstep(.980,.992,dot(n,normalize(vec3(-.25,.60,.72))));cr+=smoothstep(.972,.986,dot(n,normalize(vec3(.80,-.12,.55))));cr+=smoothstep(.985,.994,dot(n,normalize(vec3(-.75,.35,.52))));cr+=smoothstep(.990,.996,dot(n,normalize(vec3(.62,.62,.45))));}
 add((length(c)-MR+.018*cr)*.9,MOON,vec3(cr,c.y,noise(c*2.6+vec3(3.1,.4,7.))*.75+noise(c*7.+2.)*.25>.62?1.:0.));
 // feather cups that hold the moon: a pale collar above, dark down below
 {vec3 q=into(c,vec3(0,.80,.60),vec3(0,1,-.8));float l=length(q),th=acos(clamp(q.z/max(l,.001),-1.,1.)),ph=atan(q.x,q.y);
  add(max(abs(l-MR-.014)-.020,(th-.62-.12*abs(cos(ph*5.5)))*.42),NECK,vec3(ph,th,43.));
  add(max(abs(l-MR-.034)-.022,(th-.42-.10*abs(cos(ph*4.5+.6)))*.42),BIB,vec3(ph,th,43.));
  q=into(c,vec3(0,-.96,-.28),vec3(0,0,1));l=length(q);th=acos(clamp(q.z/max(l,.001),-1.,1.));ph=atan(q.x,q.y);
  add(max(abs(l-MR-.014)-.022,(th-.98-.15*abs(cos(ph*6.)))*.42),INNER,vec3(ph,th,43.));
  add(max(abs(l-MR-.036)-.024,(th-.74-.14*abs(cos(ph*5.+.5)))*.42),WING,vec3(ph,th,43.));}
 wing(c,1.,P[2]);wing(c,-1.,P[3]);
 // back saddle joining wings, neck and hips
 blend(ell(c-vec3(0,.42,-.42),vec3(.30,.30,.34)),WING,vec3(0),.12);
 blend(ell(c-vec3(0,-.50,-.12),vec3(.26,.16,.36)),WING,vec3(0),.10);
 // pale plumes down the back
 for(float i=-3.;i<4.;i++){float k=abs(i);vec3 a=vec3(.075*i,.60-.03*k,-.42),b=vec3(.17*i,-.42+.16*k,-1.22+.05*k-.16*smoothstep(.3,1.6,.5*(P[2]+P[3])));vec3 ax=normalize(b-a);float L=length(b-a);vec3 g=into(c-a-ax*L*.5,ax,vec3(0,1,.9));g.y-=.12*(1.-4.*g.z*g.z/(L*L));add(ell(g,vec3(.098,.045,L*.54))*.7,mod(k,2.)<.5?NECK:INNER,vec3(g.x,g.z/L,44.));}
 // tail
 for(float i=-1.;i<2.;i++){vec3 a=vec3(.10*i,-.42,-.55),b=vec3(.20*i,-.95,-1.15);vec3 ax=normalize(b-a);vec3 g=into(c-a-ax*.38,ax,vec3(0,1,.4));add(ell(g,vec3(.11,.04,.46))*.75,TIP,vec3(g.x,g.z,32.));}
 // legs
 for(int k=0;k<2;k++){int o=14+k*4;vec3 h=J[o],n=J[o+1],a=J[o+2],t=J[o+3];
  blend(cap(p,h,mix(h,n,.42),.19,.06),WING,vec3(0),.06);
  add(cap(p,h,n,.068,.058),LEG,vec3(along(p,h,n)*length(n-h),1,0));blend(sph(p-n,.096),LEG,vec3(0),.05);blend(cap(p,n,a,.056,.058),LEG,vec3(along(p,n,a)*length(a-n),1,0),.03);
  for(int j=0;j<4;j++){float ya=j==3?3.14:(float(j)-1.)*.62;vec3 f=vec3(t.x*cos(ya)+t.z*sin(ya),0.,t.z*cos(ya)-t.x*sin(ya));vec3 e=a+f*(j==3?.24:.46);e.y=.028;blend(cap(p,a,e,.045,.022),LEG,vec3(0),.03);}
  // barnacles and weed on the shins
  float sg=k==0?1.:-1.;for(float i=0.;i<4.;i++){vec3 bq=mix(a,n,.08+.10*i)+vec3(cos(i*2.4+.8)*.06,0,sin(i*2.4+.8)*.06);add(max(ell(p-bq,vec3(.050,.056,.050)),-sph(p-bq-vec3(0,.060,0),.026)),SHELL,vec3(0));}
  for(float i=0.;i<3.;i++){vec3 bq=mix(a,n,.62+.05*i);vec3 e=bq+vec3(.10*cos(i*2.+sg),-.34-.08*i,.10*sin(i*2.+sg)-.03);blend(cap(p,bq,e,.062,.016),WEED,vec3(0),.03);}}
 // neck
 float nd=1e3;float al=0.;for(int i=4;i<13;i++){float f=float(i-4)/9.;float d=cap(p,J[i],J[i+1],mix(.235,.105,sqrt(f)),mix(.235,.105,sqrt(f+.111)));if(d<nd){al=f+along(p,J[i],J[i+1])*.111;}float hh=max(.10-abs(nd-d),0.)/.10;nd=min(nd,d)-hh*hh*.012;}
 vec3 hq=p-J[1];float front=dot(p-mix(J[6],J[9],.5),vec3(0,-.2,1));
 blend(nd,NECK,vec3(al,p.x,40.),.05);
 // head
 vec3 q=into(hq,J[2],vec3(0,1,0));q.xy*=rot(P[4]);q/=1.62;vec3 m=vec3(abs(q.x),q.yz);
 add(ell(q-vec3(0,.0,-.01),vec3(.112,.112,.185)),NECK,vec3(q.y,q.z,41.));
 float gape=P[5];vec3 u=q-vec3(0,-.005,.12);u.yz*=rot(gape*.35);vec3 w=q-vec3(0,-.045,.12);w.yz*=rot(-gape*.65);
 {float L=.98;float tt=clamp(u.z/L,0.,1.);vec3 b=u;b.y+=.05*tt*tt;add(max(length(vec2(b.x*1.35,b.y))-mix(.074,.006,tt),max(-u.z-.05,u.z-L))*.8,BEAK,vec3(tt,u.y,42.));
  tt=clamp(w.z/.92,0.,1.);b=w;b.y+=.045*tt*tt;add(max(length(vec2(b.x*1.35,b.y))-mix(.050,.005,tt),max(-w.z-.05,w.z-.92))*.8,BEAK,vec3(tt,-1.,42.));}
 vec3 e=m-vec3(.080,.030,.055);vec3 eo=into(e,vec3(.92,.12,.36),vec3(0,1,0));add(ell(eo,vec3(.060,.056,.032)),EYE,eo);add(max(ell(eo,vec3(.066,.062,.038)),-(eo.y-.012+eo.x*.45)),WING,vec3(0));
 add(cap(m,vec3(.050,.082,.150),vec3(.112,.066,-.045),.020,.024),WING,vec3(0));
 add(max(ell(q-vec3(0,.055,-.06),vec3(.108,.085,.17)),-(q.y-.03)),WING,vec3(0));
 for(int i=0;i<3;i++){int o=22+i*3;add(cap(p,J[o],J[o+1],.030,.036),WING,vec3(0));blend(cap(p,J[o+1],J[o+2],.036,.010),i==1?STAR:WING,vec3(0),.01);}
}
float paint(float m,vec3 q){
 if(m==MOON){gB=.24*q.y;if(q.x>.5)return CRATER;return q.z>.5?CRATER:MOON;}
 if(m==WING&&q.z==31.){vec2 g=q.xy*mat2(.8,.6,-.6,.8)*10.;float h=hash(vec3(floor(g),3.));vec2 f=fract(g)-.5;return h>.60&&length(f)<.08+.14*fract(h*37.)?STAR:INNER;}
 if(m==WING&&q.z==30.){return fract(q.y*5.2+.40*abs(sin(q.x*7.)))<.42?TIP:WING;}
 if((m==WING||m==TIP)&&q.z==32.){return abs(q.x)<.008?(m==WING?TIP:WING):q.y>.42?INNER:m;}
 if(m==NECK&&q.z==40.){float s=abs(q.y);return s<.028+.012*sin(q.x*60.)&&q.x>.1?WING:NECK;}
 if((m==NECK||m==INNER)&&q.z==44.)return abs(q.x)<.010?WING:q.y>.30?(m==NECK?BIB:STAR):m;
 if(m==NECK&&q.z==41.)return q.y>.02&&q.x>.0?NECK:NECK;
 if(m==LEG&&q.y==1.)return fract(q.x*9.)<.12?HORN:LEG;
 if(m==BEAK)return q.x>.72?HORN:q.x<.06?WEED:BEAK;
 if(m==EYE)return length(q.xy-vec2(.004,.0))<.017?PUPIL:EYE;
 return m;}
`,
  rig(o = {}) {
    const d = { x: 0, y: 0, z: 0, pitch: 0, roll: 0, openR: .5, openL: .5, head: [0, 4.36, .95], aim: [0, -.30, 1], hr: 0, gape: 0, neck: 1, wind: 0, legs: [[.0, 0, .10, 0], [.0, 0, -.12, 0]], ...o };
    const M = [d.x, 2.62 + d.y, d.z], J = [], add = (a, b) => a.map((v, i) => v + b[i]); J[0] = M; J[1] = add(d.head, [d.x, d.y, d.z]); const l = Math.hypot(...d.aim); J[2] = d.aim.map(v => v / l); J[3] = [0, 0, 0];
    // S-shaped neck: a cubic through the shoulders and the back of the skull
    const A = add(M, [0, .46, -.30]), H = add(J[1], J[2].map(v => -v * .10)), B = add(A, [0, .62 * d.neck, .05]), C = add(H, [0, -.10 - .75 * d.neck, .62 * d.neck]), D = add(M, [0, .62, .50]);
    const pts = [A, add(M, [0, .68, .10]), add(D, [0, .16, .22]), add([(D[0] * .5 + H[0] * .5), (D[1] * .5 + H[1] * .5), (D[2] * .5 + H[2] * .5)], [0, -.02, -.06 * d.neck]), add(H, [-J[2][0] * .30, -J[2][1] * .30 - .16 * d.neck, -J[2][2] * .30]), H];
    const cr = (t) => { const n = pts.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, p = k => pts[Math.max(0, Math.min(n, k))]; return [0, 1, 2].map(a => { const [p0, p1, p2, p3] = [p(i - 1)[a], p(i)[a], p(i + 1)[a], p(i + 2)[a]]; return .5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f); }); };
    for (let i = 0; i < 10; i++) J[4 + i] = cr(i / 9);
    d.legs.forEach((g, k) => { const s = k ? -1 : 1, h = add(M, [.19 * s, -.52, -.10]), a = [.30 * s + g[0], .07 + g[1], .10 + g[2]], n = [(h[0] + a[0]) / 2 + .03 * s, (h[1] + a[1]) / 2 + .02, (h[2] + a[2]) / 2 - .26 - g[3]]; J[14 + k * 4] = h; J[15 + k * 4] = n; J[16 + k * 4] = a; J[17 + k * 4] = [.10 * s, 0, 1]; });
    const f = J[2], back = J[1]; for (let i = 0; i < 3; i++) { const s = (i - 1) * .10, w = d.wind * (1 + i * .2); const a = add(back, [s * .5, .08, -.12]); J[22 + i * 3] = a; J[23 + i * 3] = add(a, [s * 1.4, .16 - .06 * i, -.50]); J[24 + i * 3] = add(a, [s * 3 + w * .12, -.02 - .14 * i + w * .10, -1.15 + .14 * i]); }
    for (let i = 0; i < 3; i++) { const n = J[7 - i], s = (i - 1) * .10, w = d.wind; const a = add(n, [s, -.06, .10]); J[31 + i * 3] = a; J[32 + i * 3] = add(a, [s * .8 + w * .05, -.26, .14]); J[33 + i * 3] = add(a, [s * 1.6 + w * .14, -.62 - .08 * i, .12]); }
    return { J, P: [d.pitch, d.roll, d.openR, d.openL, d.hr, d.gape] };
  },
  hero() { return this.rig({ openR: 1.95, openL: 1.85, head: [.10, 4.18, 1.22], aim: [.10, -.62, 1], hr: .05, legs: [[.06, .42, .50, .22], [-.04, 0, -.22, .02]], wind: 1.2, gape: .16 }); },
  sprite: { ppu: 23, box: 232, gap: .5, big: 1, head: [0, 4.2, 1.2, .95, '#5a78cc'] },
  anims: {
    Idle: { d: [12, 12, 12, 12, 12, 12, 12, 12], pose(u) { const s = Math.sin(u * 6.283), c = Math.cos(u * 6.283); return Cast.perigaunt.rig({ y: .03 * s, openR: 1.35 + .10 * c, openL: 1.35 + .10 * c, head: [.04 * c, 4.30 + .04 * s, 1.02 + .05 * c], aim: [.05 * c, -.34, 1], wind: s, legs: [[0, 0, .10, 0], [0, 0, -.12, 0]] }); } },
    Walk: { d: [7, 7, 7, 7, 7, 7, 7, 7], pose(u) { const f = p => { const a = (u + p) * 6.283, k = Math.max(0, Math.sin(a)); return [0, k * .42, -Math.cos(a) * .46, k * .30]; }, s = Math.sin(u * 12.566); return Cast.perigaunt.rig({ y: .05 * Math.abs(Math.sin(u * 6.283)), openR: .95, openL: .95, head: [0, 4.24, 1.12 + .14 * s], aim: [0, -.32, 1], wind: s * .8, legs: [f(0), f(.5)] }); } },
    Attack: { d: [6, 8, 8, 2, 2, 14, 4, 4, 5, 6], keys: [{ openR: 1.35, openL: 1.35 }, { openR: 1.6, openL: 1.6, head: [0, 4.46, .72], aim: [0, -.55, 1], pitch: .06 }, { openR: 1.8, openL: 1.8, head: [0, 4.52, .46], aim: [0, -.95, 1], pitch: .10, gape: .1 }, { openR: 1.7, openL: 1.7, head: [0, 3.30, 1.55], aim: [0, -1.6, 1], neck: .4, pitch: -.10 }, { openR: 1.5, openL: 1.5, head: [0, 1.90, 1.72], aim: [0, -1, .40], neck: 0, pitch: -.18, z: .1 }, { openR: 1.45, openL: 1.45, head: [0, 1.62, 1.76], aim: [0, -1, .36], neck: 0, pitch: -.20, z: .1 }, { openR: 1.4, openL: 1.4, head: [0, 2.15, 1.72], aim: [0, -1, .5], neck: .1, pitch: -.12, z: .08 }, { openR: 1.35, openL: 1.35, head: [0, 3.05, 1.55], aim: [0, -.9, 1], neck: .5, pitch: -.05 }, { openR: 1.35, openL: 1.35, head: [0, 3.90, 1.22], aim: [0, -.5, 1], neck: .8 }, { openR: 1.35, openL: 1.35 }] },
    Shoot: { d: [6, 6, 8, 8, 8, 8, 6, 6], keys: [{ openR: 1.2, openL: 1.2 }, { openR: .5, openL: .5, head: [0, 4.05, 1.1], aim: [0, -.7, 1], y: -.08 }, { openR: 1.6, openL: 1.6, head: [0, 4.45, .9], aim: [0, .1, 1], gape: .3, y: .04 }, { openR: 2.1, openL: 2.1, head: [0, 4.52, .80], aim: [0, .45, 1], gape: .5, y: .08, wind: 1 }, { openR: 2.15, openL: 2.15, head: [0, 4.52, .80], aim: [0, .48, 1], gape: .55, y: .08, wind: -1 }, { openR: 2.1, openL: 2.1, head: [0, 4.50, .82], aim: [0, .42, 1], gape: .5, y: .06, wind: 1 }, { openR: 1.7, openL: 1.7, head: [0, 4.40, .95], aim: [0, 0, 1], gape: .15 }, { openR: 1.35, openL: 1.35 }] },
    Charge: { d: [6, 6, 6, 6, 6, 6], pose(u) { const s = Math.sin(u * 6.283); return Cast.perigaunt.rig({ openR: .04 + .04 * s, openL: .04 + .04 * s, head: [.03 * s, 4.02, .98], aim: [0, -.62, 1], y: -.06 + .02 * s, wind: s }); } },
    Hurt: { d: [3, 10], keys: [{ openR: 1.5, openL: 1.3, head: [.08, 4.42, .60], aim: [.1, .35, 1], gape: .45, y: .03, pitch: .08 }, { openR: 1.7, openL: 1.4, head: [.14, 4.40, .42], aim: [.2, .6, 1], gape: .6, pitch: .14, roll: .06 }] },
    Faint: { d: [10, 12, 10, 24], keys: [{ openR: 1.0, openL: 1.0, head: [.05, 4.1, 1.0], aim: [0, -.6, 1], y: -.2, legs: [[.05, 0, .1, .2], [-.05, 0, -.1, .2]] }, { openR: .7, openL: .7, head: [.15, 3.7, 1.35], aim: [.1, -.8, 1], neck: .6, y: -.75, legs: [[.12, 0, .15, .55], [-.12, 0, -.1, .5]] }, { openR: .35, openL: .35, head: [.30, 3.35, 1.55], aim: [.2, -.6, 1], neck: .2, y: -1.35, legs: [[.2, 0, .2, .85], [-.2, 0, .1, .85]] }, { openR: .12, openL: .12, head: [.42, 2.55, 1.75], aim: [.3, -.25, 1], neck: 0, y: -1.72, legs: [[.28, 0, .35, 1.0], [-.28, 0, .3, 1.0]] }] },
  },
};
