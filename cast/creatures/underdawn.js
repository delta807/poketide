// Underdawn: giant, boss. A star-nosed mole made of the layers it dug through; its nose is the sun before it comes up.
(window.Cast = window.Cast || {}).underdawn = {
  bound: [0, 1.75, .1, 3.1], ink: '#12081a', rim: '#ffb070', rimAmt: .5,
  view: { bg: '#5b3350', target: [.10, 1.60, .3], fov: 42, far: 7 },
  mats: {
    LOAM: { ramp: ['#1a0f24', '#2d1b36', '#48294a', '#744a6c'] },
    CLAY: { ramp: ['#431724', '#7c2c2f', '#b04a38', '#dd7c56'] },
    OCHRE: { ramp: ['#7a4a22', '#b9802e', '#e4b352', '#ffe39a'] },
    CHALK: { ramp: ['#8d7f86', '#c6b8ac', '#eee2cc', '#fffaf0'] },
    SLATE: { ramp: ['#142c3e', '#23505f', '#3f7d86', '#84b9b4'] },
    COAL: { ramp: ['#0e0814', '#1a1222', '#2c2034', '#4a3a52'], gloss: .4 },
    SKIN: { ramp: ['#7a2f44', '#b95a5e', '#ea957c', '#ffcfae'], gloss: .25 },
    PALM: { ramp: ['#8a3a3e', '#cf7560', '#f7b088', '#ffe2c0'], gloss: .25 },
    CLAW: { ramp: ['#7f7480', '#c0b2a8', '#efe5d2', '#ffffff'], gloss: .5 },
    SUN: { ramp: ['#ff9a1a', '#ffd034', '#fff08a', '#ffffff'], glow: 1 },
    RAY: { ramp: ['#e2451c', '#ff8a22', '#ffc83c', '#fff3a6'], glow: 1 },
    TIP: { ramp: ['#a81f3e', '#e23c3a', '#ff6f3c', '#ffb066'], glow: 1 },
    EYE: { ramp: ['#120a18', '#1c1226', '#33223c', '#6a5070'], gloss: 1, weight: 4 },
    HAIR: { ramp: ['#b08a78', '#dcc0a0', '#fff0d0', '#ffffff'], weight: .5 },
  },
  // J: 0 body, 1 shoulders, 2 head, 3 nose, 4 nose aim, 5/6 shoulder joints, 7/8 wrists, 9/10 palm normals, 11/12 finger directions, 13/14 hips, 15/16 hind feet, 17/18 tail
  glsl: `
// Rock layers in step: each band stands a little proud of the one above it, like a cliff.
float strata(vec3 q){return q.y+.10*sin(q.x*1.7+.5)+.12*sin(q.z*1.5)+.05*sin(q.z*4.1+q.x*3.)+.035*sin(q.z*9.+q.x*7.)*sin(q.x*8.);}
float ledge(vec3 q){float h=strata(q),d=0.;d+=smoothstep(.0,.09,h-.55)*.09;d+=smoothstep(.0,.09,h-1.02)*.085;d-=smoothstep(.0,.07,h-1.21)*.11;d+=smoothstep(.0,.07,h-1.34)*.10;d+=smoothstep(.0,.09,h-1.72)*.09;d-=smoothstep(.0,.10,h-2.10-.09*sin(q.z*13.+q.x*5.)*sin(q.x*11.))*.13;if(h>2.0)d-=.075*(noise(vec3(q.x*8.,q.y*2.2,q.z*8.))-.4)*smoothstep(2.0,2.3,h);
 float a=noise(vec3(q.x*2.6,q.y*.8,q.z*2.6));return d*.9+.10*abs(a-.5)+.035*(noise(q*6.)-.5);}
void hand(vec3 p,vec3 w,vec3 nrmv,vec3 dir,float sd,float o){
 vec3 q=into(p-w,dir,nrmv);q.x*=sd;add(ell(q-vec3(0,0,.26),vec3(.60,.17,.42)),SKIN,vec3(q.xy,60.));
 blend(ell(q-vec3(0,.06,.28),vec3(.49,.15,.33)),PALM,vec3(q.xy,61.),.03);
 for(int i=0;i<5;i++){float f=float(i)-2.;vec3 a=vec3(f*.225,.0,.50-.060*f*f),dirv=normalize(vec3(f*.17,-.0,1.));vec3 b=a+dirv*.10;blend(cap(q,a,b,.135,.130),SKIN,vec3(0,0,60.),.09);
  vec3 c=q-b;float t=clamp(dot(c,dirv)/.72,0.,1.);c.y-=.20*t*t-.02;vec3 r=c-dirv*clamp(dot(c,dirv),-.05,.70);float wd=mix(.132,.034,t*t);add((length(vec2(length(r.xz)*1.,r.y*1.7))-wd)*.72,CLAW,vec3(t,r.x,62.));}
}
void creature(vec3 p){
 vec3 m=vec3(abs(p.x),p.yz);
 // body: hips, hump, shoulders, in stepped layers of rock
 vec3 b=p-J[0];b.yz*=rot(P[0]);b.xy*=rot(P[1]);vec3 bq=b+vec3(0,1.45,0);
 float d=ell(b-vec3(0,-.12,-.80),vec3(.98,1.0,1.05));
 {float e=ell(b-vec3(0,.22,.05),vec3(1.12,1.32,1.10));float h=max(.4-abs(d-e),0.)/.4;d=min(d,e)-h*h*.1;
  e=ell(p-J[1],vec3(1.30,1.16,.92));h=max(.4-abs(d-e),0.)/.4;d=min(d,e)-h*h*.1;}
 if(d<.35)d+=ledge(bq);
 add(d*.66,LOAM,bq);
 // neck and long snout
 vec3 q=p-J[2];vec3 ax=J[3]-J[2];float L=length(ax);vec3 u=into(q,ax,vec3(0,1,0));float t=clamp(u.z/L,0.,1.);
 {float e=cap(p,J[1]+vec3(0,.04,.35),J[2],.90,.70);if(e<.3)e+=ledge(bq);blend(e*.68,LOAM,bq,.16);
  e=length(u-vec3(0,.05*sin(t*3.14),t*L))-mix(.70,.29,smoothstep(0.,1.,t*.95+.05));if(e<.3)e+=.6*ledge(bq);blend(e*.70,LOAM,bq,.14);}
 blend(cap(u,vec3(0,0,L-.30),vec3(0,0,L-.14),.29,.31)*.9,SKIN,vec3(0,0,63.),.06);
 {vec3 n=vec3(abs(u.x),u.yz);vec3 e=into(n-vec3(.40,.44,L*.22),vec3(.62,.55,.65),vec3(0,1,0));add(ell(e,vec3(.175,.165,.075)),SKIN,vec3(0,0,60.));add(ell(e-vec3(0,0,.02),vec3(.125,.125,.085)),EYE,e);add(max(ell(e,vec3(.190,.180,.110)),-(e.y-.055+e.x*.40)),LOAM,bq);
 }
 // the nose: twenty-two rays round a small hot sun
 {Hit keep=H;H=Hit(1e3,0.,p);vec3 s=into(p-J[3],J[4],vec3(0,1,0))/.88;s.xy*=rot(P[6]);float op=P[2];
  add(ell(s-vec3(0,0,.08),vec3(.34,.34,.24)),SUN,vec3(s.xy,70.));
  float R=length(s.xy);if(length(s)<1.6){float an=atan(s.y,s.x);
   for(int k=0;k<2;k++){float N=k==0?13.:9.;float st=6.28318/N,of=k==0?0.:st*.5;float id=floor((an-of)/st+.5);
    for(float j=-1.;j<2.;j++){float i=id+j;float a=i*st+of;float w=sin(P[5]+i*2.3+float(k)*2.);vec3 r=vec3(s.x*cos(a)+s.y*sin(a),-s.x*sin(a)+s.y*cos(a),s.z);
     float ln=(k==0?.86:.56)*(1.+.13*sin(i*2.7+1.))*(1.-.30*op*smoothstep(.3,1.,sin(a)));float th=mix(1.35,k==0?.05:.42,op)+.10*w;
     vec3 pa=vec3(.27,0,.04);if(k==1)pa=vec3(.17,0,.12);float kk=-mix(1.15,-.30,op);
     vec3 pb=pa+ln*.5*vec3(cos(th),.10*w,sin(th));float t2=th-kk*.55;pb.x=min(pb.x,1.4);vec3 pc=pb+ln*.5*vec3(cos(t2+mix(.75,0.,op)),.16*w,sin(t2+mix(.75,0.,op)));
     float h=along(r,pa,pb);float e=length(r-pa-(pb-pa)*h)-mix(.092,.090,h);add(e,RAY,vec3(h*.5,i,71.));
     h=along(r,pb,pc);e=length(r-pb-(pc-pb)*h)-mix(.090,.050,h);blend(e,RAY,vec3(.5+h*.5,i,71.),.02);}}}
  H.d*=.88;if(keep.d<H.d)H=keep;}
 // arms and hands
 for(int i=0;i<2;i++){float sd=i==0?1.:-1.;vec3 S=J[5+i],W=J[7+i];float e=cap(p,S,W,.52,.30);if(e<.3)e+=.7*ledge(bq);blend(e*.72,SLATE,bq,.15);
  if(length(p-W)<1.9)hand(p,W,J[9+i],J[11+i],sd,0.);}
 // hind feet and tail
 for(int i=0;i<2;i++){float sd=i==0?1.:-1.;blend(cap(p,J[13+i],J[15+i]+vec3(0,.12,-.05),.42,.20)*.9,LOAM,bq,.12);
  for(int k=0;k<4;k++){float f=float(k)-1.5;vec3 a=J[15+i]+vec3(f*.10,.10,.05),c=a+vec3(f*.09+.04*sd,-.04,.26);blend(cap(p,a,c,.090,.070),SKIN,vec3(0,0,60.),.04);add(cap(p,c,c+vec3(f*.05,-.03,.18),.062,.018),CLAW,vec3(.2,0,62.));}}
 {float e=cap(p,J[17],J[18],.34,.05);if(e<.3)e+=.8*ledge(bq);blend(e*.7,SLATE,bq,.12);}
}
float paint(float m,vec3 q){
 if(m==LOAM||m==SLATE){float h=strata(q);float glow=P[3]*1.1*exp(-1.15*length(q-vec3(0,1.45,0)-(J[3]-J[0])));gB=glow;
  // a few fossils
  if(m==LOAM)for(int i=0;i<5;i++){vec3 f=i==0?vec3(1.05,1.42,-.55):i==1?vec3(1.0,.80,-1.05):i==2?vec3(1.13,1.92,.10):i==3?vec3(.80,2.10,-1.05):vec3(1.10,1.25,.55);float r0=i==2?.17:i==0?.23:.15;vec2 v=vec2(q.z-f.z,q.y-f.y)+.0;if(q.x<0.)v.x=q.z-f.z+.30;if(abs(q.x)<.55||(q.x<0.&&(i==2||i==4)))continue;
   float R=length(v)/r0;if(R<1.){float a=atan(v.y,v.x)/6.28318;float s=fract(log(R+.02)*1.25-a);return s<.20?LOAM:(fract(a*16.)<.16&&R>.35?OCHRE:CHALK);}}
  float g=hash(floor(q*13.));
  if(h<.30)return h>.25?CHALK:g>.95?OCHRE:COAL;if(h<.55)return h>.49?COAL:SLATE;if(h<1.02)return h>.72&&h<.77?OCHRE:CLAY;if(h<1.22)return OCHRE;if(h<1.34)return CHALK;if(h<1.72)return h>1.50&&h<1.54?CHALK:CLAY;if(h<2.12)return g>.93?OCHRE:SLATE;float e=.05*sin(q.z*13.+q.x*5.)*sin(q.x*11.);if(h<2.17+e)return COAL;gB+=.16*(noise(vec3(q.x*14.,q.y*3.,q.z*14.))-.5);return noise(q*5.+3.)>.80?CLAY:LOAM;}
 if(m==SUN){gB=.45-2.2*dot(q.xy,q.xy)+P[4];vec2 n=vec2(abs(q.x)-.050-.25*(q.y+.05),q.y+.03);if(length(n*vec2(1.9,.60))<.038)return RAY;return SUN;}
 if(m==RAY){gB=.35-.62*q.x+P[4];return q.x>.74?TIP:q.x<.16?SUN:RAY;}
 if(m==SKIN&&q.z==63.){gB=P[3]*.3;return SKIN;}
 if(m==CLAW)return q.x>.10&&fract(q.x*4.)<.14?SKIN:CLAW;
 return m;}
`,
  rig(o = {}) {
    const d = { x: 0, y: 0, z: 0, pitch: 0, roll: 0, sh: [0, 0, 0], head: [0, 0, 0], nose: [0, 0, 0], aim: [0, .05, 1], open: 1, glow: 1, hot: 0, wave: 0, twist: 0,
      hands: [{}, {}], hips: [0, 0, 0], feet: [[0, 0, 0], [0, 0, 0]], tail: 0, ...o };
    const J = [], add = (a, b) => a.map((v, i) => v + b[i]), B = [d.x, 1.45 + d.y, d.z - .25]; J[0] = B;
    J[1] = add(B, add([0, .06, .70], d.sh)); J[2] = add(J[1], add([0, .10, .74], d.head)); J[3] = add(J[2], add([0, -.26, 1.06], d.nose)); J[4] = d.aim;
    [1, -1].forEach((s, i) => { const h = { w: [0, 0, 0], n: [.75, .15, .55], f: [.45, -.12, .85], ...d.hands[i] };
      J[5 + i] = add(J[1], [.78 * s, -.18, .12]); J[7 + i] = [(1.42 + h.w[0]) * s, .42 + h.w[1], 1.02 + h.w[2]]; J[9 + i] = [h.n[0] * s, h.n[1], h.n[2]]; J[11 + i] = [h.f[0] * s, h.f[1], h.f[2]];
      J[13 + i] = add(B, [.62 * s, -.75, -.95]); J[15 + i] = [.88 * s + d.feet[i][0], .02 + d.feet[i][1], -1.10 + d.feet[i][2]]; });
    J[17] = add(B, [0, -.45, -1.70]); J[18] = add(B, [d.tail * .3, -.30, -2.25]);
    return { J, P: [d.pitch, d.roll, d.open, d.glow, d.hot, d.wave, d.twist] };
  },
  hero() { return this.rig({ pitch: -.14, sh: [0, .22, .04], head: [.02, .10, -.04], nose: [-.10, .06, -.06], aim: [-.12, .10, 1], wave: .8, open: .95, hands: [{ w: [.10, .02, .16], n: [.35, .62, .55], f: [.40, -.22, .85] }, { w: [.62, 1.55, -.10], n: [.10, .10, .95], f: [.30, .95, .02] }] }); },
  sprite: { ppu: 24, box: 232, gap: .5, big: 1, head: [0, 1.4, 2.1, 1.25, '#7a3a56'] },
  anims: {
    Idle: { d: [12, 12, 12, 12, 12, 12, 12, 12], pose(u) { const a = u * 6.283, s = Math.sin(a); return Cast.underdawn.rig({ y: .025 * s, sh: [0, .03 * s, 0], head: [.05 * Math.sin(a - .6), .04 * s, 0], nose: [.10 * Math.sin(a - .9), .03 * s, 0], aim: [.12 * Math.sin(a - .9), .05, 1], wave: a, open: .90 + .10 * Math.sin(a * 2), tail: s }); } },
    Walk: { d: [6, 6, 6, 6, 6, 6, 6, 6], pose(u) { const h = p => { const a = (u + p) * 6.283, k = Math.max(0, Math.sin(a)); return { w: [k * .22, k * .45, -Math.cos(a) * .42], n: [.75 - k * .3, .15 + k * .3, .55], f: [.45, -.12 + k * .3, .85] }; }, f = p => { const a = (u + p) * 6.283; return [0, Math.max(0, Math.sin(a)) * .22, -Math.cos(a) * .28]; }, s = Math.sin(u * 6.283);
      return Cast.underdawn.rig({ y: .04 * Math.abs(s), roll: .05 * s, sh: [.06 * s, 0, 0], head: [.08 * s, 0, 0], nose: [.10 * s, 0, 0], wave: u * 6.283, hands: [h(0), h(.5)], feet: [f(.5), f(0)], tail: s }); } },
    Attack: { d: [6, 7, 10, 2, 3, 12, 5, 5, 6], keys: [{}, { y: .10, pitch: -.22, sh: [0, .35, -.10], head: [0, .15, -.1], open: .7, hands: [{ w: [.0, .8, -.1], n: [.4, .1, .9], f: [.35, .8, .4] }, { w: [.0, .8, -.1], n: [.4, .1, .9], f: [.35, .8, .4] }] }, { y: .16, pitch: -.42, sh: [0, .72, -.28], head: [0, .30, -.25], nose: [0, .20, -.1], aim: [0, .35, 1], open: .45, hands: [{ w: [-.1, 2.35, -.30], n: [.1, .1, 1], f: [.25, 1, .1] }, { w: [-.1, 2.35, -.30], n: [.1, .1, 1], f: [.25, 1, .1] }] }, { y: .05, pitch: -.10, sh: [0, .25, .15], head: [0, 0, .1], open: .8, hands: [{ w: [-.4, 1.0, .75], n: [.1, -.5, 1], f: [.1, .5, 1] }, { w: [-.4, 1.0, .75], n: [.1, -.5, 1], f: [.1, .5, 1] }] }, { y: -.10, pitch: .10, sh: [0, -.16, .22], head: [0, -.12, .1], open: 1.05, hot: .3, hands: [{ w: [-.45, -.18, .85], n: [.05, 1, .1], f: [.15, -.05, 1] }, { w: [-.45, -.18, .85], n: [.05, 1, .1], f: [.15, -.05, 1] }] }, { y: -.12, pitch: .12, sh: [0, -.20, .22], head: [0, -.10, .08], hands: [{ w: [-.45, -.20, .85], n: [.05, 1, .1], f: [.15, -.05, 1] }, { w: [-.45, -.20, .85], n: [.05, 1, .1], f: [.15, -.05, 1] }] }, { y: -.06, pitch: .05, sh: [0, -.08, .12], hands: [{ w: [-.25, -.05, .5], n: [.4, .6, .4], f: [.3, -.05, 1] }, { w: [-.25, -.05, .5], n: [.4, .6, .4], f: [.3, -.05, 1] }] }, { hands: [{ w: [-.1, .15, .2] }, { w: [-.1, .15, .2] }] }, {}] },
    Shoot: { d: [6, 10, 3, 6, 6, 6, 6, 6], keys: [{ open: .7 }, { open: .02, y: -.06, sh: [0, -.05, -.1], head: [0, -.05, -.15], nose: [0, 0, -.1], hot: -.25, aim: [0, -.15, 1] }, { open: 1.1, hot: .55, y: .06, pitch: -.12, sh: [0, .20, .05], head: [0, .12, .1], aim: [0, .10, 1], wave: 0 }, { open: 1.15, hot: .6, y: .06, pitch: -.12, sh: [0, .20, .05], head: [0, .12, .1], aim: [0, .10, 1], wave: 1.6 }, { open: 1.1, hot: .55, y: .06, pitch: -.12, sh: [0, .20, .05], head: [0, .12, .1], aim: [0, .10, 1], wave: 3.1 }, { open: 1.15, hot: .6, y: .05, pitch: -.11, sh: [0, .18, .05], head: [0, .10, .1], aim: [0, .10, 1], wave: 4.7 }, { open: 1, hot: .25, y: .02, wave: 5.5, sh: [0, .08, 0] }, {}] },
    Charge: { d: [6, 6, 6, 6, 6, 6], pose(u) { const a = u * 6.283, s = Math.sin(a), j = Math.sin(a * 3) * .03; return Cast.underdawn.rig({ x: j, open: .03 + .05 * Math.max(0, s), hot: -.10 + .25 * s, glow: .6 + .5 * s, y: -.10 + .02 * s, sh: [0, -.08, -.05], head: [0, -.14, -.10], nose: [0, -.10, -.12], aim: [0, -.25, 1], wave: a, hands: [{ w: [.05, -.12, .1], n: [.3, .9, .2], f: [.5, -.35, .8] }, { w: [.05, -.12, .1], n: [.3, .9, .2], f: [.5, -.35, .8] }] }); } },
    Hurt: { d: [3, 10], keys: [{ open: .5, glow: .5, pitch: -.12, z: -.10, sh: [.05, .15, -.1], head: [.12, .15, -.12], aim: [.25, .30, 1], hands: [{ w: [.2, .5, -.1] }, { w: [.1, .1, 0] }] }, { open: .25, glow: .3, hot: -.2, pitch: -.18, z: -.22, roll: .08, sh: [.08, .20, -.15], head: [.22, .18, -.2], aim: [.45, .35, 1], hands: [{ w: [.3, .9, -.1], n: [.4, .1, .9], f: [.4, .8, .4] }, { w: [.1, .1, 0] }] }] },
    Faint: { d: [10, 12, 10, 24], keys: [{ y: -.10, open: .6, glow: .6, hot: -.15, head: [.05, -.1, 0], aim: [0, -.2, 1] }, { y: -.35, open: .4, glow: .35, hot: -.35, roll: .06, sh: [.05, -.10, 0], head: [.12, -.25, .05], nose: [.05, -.15, 0], aim: [.1, -.35, 1], hands: [{ w: [.15, -.2, .2], n: [.2, 1, .1], f: [.5, 0, .85] }, { w: [.15, -.2, .2], n: [.2, 1, .1], f: [.5, 0, .85] }] }, { y: -.58, open: .22, glow: .15, hot: -.6, roll: .10, sh: [.08, -.14, .05], head: [.2, -.30, .08], nose: [.1, -.12, .05], aim: [.2, -.3, 1], hands: [{ w: [.3, -.26, .3], n: [.1, 1, .05], f: [.6, 0, .8] }, { w: [.3, -.26, .3], n: [.1, 1, .05], f: [.6, 0, .8] }], feet: [[.15, 0, -.1], [-.15, 0, -.1]] }, { y: -.66, open: .10, glow: 0, hot: -.85, roll: .12, sh: [.08, -.16, .05], head: [.24, -.32, .08], nose: [.12, -.08, .05], aim: [.25, -.25, 1], hands: [{ w: [.36, -.28, .34], n: [.1, 1, .05], f: [.6, 0, .8] }, { w: [.36, -.28, .34], n: [.1, 1, .05], f: [.6, 0, .8] }], feet: [[.2, 0, -.15], [-.2, 0, -.15]] }] },
  },
};
