// Dawdlebolt: electric, playable. A slug under a storm cloud; its eyestalks are lightning rods.
(window.Cast = window.Cast || {}).dawdlebolt = {
  bound: [0, 1.15, -.05, 1.85], ink: '#140f24', rim: '#c9c2ff', rimAmt: .6,
  view: { bg: '#f2d7a8', target: [0, 1.15, 0], fov: 19.5 },
  mats: {
    SLUG: { ramp: ['#7c5a56', '#bf9a88', '#efd8b8', '#fff8e2'], gloss: .6 },
    SPOT: { ramp: ['#2a1630', '#4a2646', '#74405c', '#b07a88'], gloss: .6 },
    SOLE: { ramp: ['#5a2c44', '#94505c', '#cf8478', '#f7bfa4'], gloss: .5 },
    CLOUD: { ramp: ['#1c1a38', '#353460', '#5b5e92', '#9fa6d0'] },
    TOP: { ramp: ['#57538a', '#918fc0', '#d6d4ec', '#ffffff'] },
    BOLT: { ramp: ['#ff9d14', '#ffcf2e', '#fff27a', '#ffffff'], glow: 1, weight: 1.5 },
    GLASS: { ramp: ['#1f5a66', '#3f98a0', '#94dcd2', '#ecfff8'], gloss: 1 },
    COPPER: { ramp: ['#54201a', '#a24a26', '#e58a48', '#ffd0a0'], gloss: .8 },
    EYE: { ramp: ['#b8a890', '#e8dcc0', '#fffaf0', '#ffffff'], gloss: .8, weight: 1.4 },
    PUPIL: { ramp: ['#120c1c', '#1a1226', '#2c2040', '#4a3a66'], gloss: 1, weight: 3.2 },
    SHINE: { ramp: ['#ffffff', '#ffffff', '#ffffff', '#ffffff'], glow: 1, weight: 2 },
    RAIN: { ramp: ['#2360a8', '#4596dc', '#9ad6f8', '#f0fcff'], gloss: .8 },
  },
  // J: 0-6 body from tail to neck, 7 head, 8/9 eyes, 10 cloud centre, 11-20 the cloud's outer billows, 21/22 eye aim, 23-30 rain drops
  glsl: `
void creature(vec3 p){
 vec3 m=vec3(abs(p.x),p.yz);
 // foot with a ruffled hem
 {float z=clamp((p.z-J[0].z)/(J[3].z+.38-J[0].z),0.,1.);float w=.40*sqrt(max(1.-pow(abs(z*2.-1.12),2.6)*.72,.05));w*=1.+.09*sin(p.z*15.+P[8]);
  float d=max(ell(vec3(p.x,p.y-.075-.02*sin(p.z*15.+P[8]),(p.z-mix(J[0].z,J[3].z+.38,.5))),vec3(w,.085,(J[3].z+.50-J[0].z)*.54)),-p.y);add(d*.6,SOLE,vec3(0));}
 for(int i=0;i<6;i++){float f=float(i);float r1=mix(.10,.36,smoothstep(0.,2.6,f)),r2=mix(.10,.36,smoothstep(0.,2.6,f+1.));if(i>=3){r1=mix(.36,.255,(f-3.)/3.);r2=mix(.36,.255,(f-2.)/3.);}
  if(i==0)add(cap(p,J[i],J[i+1],r1,r2),SLUG,vec3(p.xy,p.z));else blend(cap(p,J[i],J[i+1],r1,r2),SLUG,p,.14);}
 blend(cap(p,J[6],J[7],.25,.25),SLUG,p,.10);
 // head: heavy jowls, a wide unhurried mouth
 vec3 q=p-J[7];q.xz*=rot(P[3]);q.yz*=rot(P[2]);q.xy*=rot(P[4]);vec3 n=vec3(abs(q.x),q.yz);
 blend(ell(q-vec3(0,.02,.06),vec3(.315,.265,.30)),SLUG,vec3(q.xy,50.),.08);
 blend(ell(n-vec3(.170,-.12,.16),vec3(.175,.150,.185)),SLUG,vec3(q.xy,50.),.07);
 {float mx=q.x*q.x;float d=max(abs(q.y+.080+.95*mx-.6*mx*mx-.03*sin(q.x*9.)*step(0.,q.x))-.012,-(q.z-.12));d=max(d,abs(q.x)-.285);carve(max(d,length(q-vec3(0,-.05,.06))-.50)*.8,PUPIL,vec3(0),.018);}
 // eyestalks: glass insulators, an eye, a copper point
 for(int i=0;i<2;i++){float sd=i==0?1.:-1.;vec3 a=J[7]+vec3(.15*sd,.20,.10),e=J[8+i];vec3 ax=normalize(e-a);float L=length(e-a),h=dot(p-a,ax);vec3 c=p-a-ax*h;float r=length(c);
  add(cap(p,a,e,.066,.055),SLUG,vec3(p.xy,50.));
  for(float k=0.;k<3.;k++){float hh=L*(.22+.21*k);float y=h-hh;add(max(length(vec2(max(r-.085+.018*k,0.),y))-.033,-1.),GLASS,vec3(0));}
  float es=1.+.42*P[11];vec3 w=into(p-e,J[21+i],vec3(0,1,0))/es;add(sph(w,.150)*es,EYE,vec3(w.xy*vec2(sd,1.),w.z));
  add(max(sph(w,.166),-(w.y-.030+P[5]*.20-w.x*sd*.22-.045*P[11]))*es,SPOT,vec3(0,0,50.));add(max(sph(w,.164),(w.y+.085-P[5]*.05))*es,SLUG,vec3(0,0,50.));
  add(cap(p,e+ax*.12,e+ax*(.40+.10*P[11]),.030+.01*P[11],.012),COPPER,vec3(0));add(sph(p-e-ax*(.25+.05*P[11]),.046),COPPER,vec3(0));}
 // the cloud: billows wound like a snail shell under a flat anvil top
 vec3 c=p-J[10];c.yz*=rot(P[0]);c.xy*=rot(P[1]);c/=P[6];vec3 s=vec3(abs(c.x),c.yz);Hit keep=H;
 H=Hit(ell(c-vec3(0,-.02,0),vec3(.42,.52,.54)),CLOUD,vec3(c.yz,s.x));
 for(int i=0;i<10;i++){float f=float(i);vec3 g=J[11+i];float r=.235+.050*sin(f*2.4+1.);g.x*=mod(f,2.)<.5?1.:1.55;blend(ell(s-g,vec3(r*1.02,r,r)),CLOUD,vec3(c.yz,s.x),.045);
  if(mod(f,2.)<.5){g.x=.05*sin(f*2.);blend(sph(c-g*vec3(1.,1.10,1.10),r*.98),CLOUD,vec3(c.yz,s.x),.045);}}
 blend(sph(c-vec3(.05,.12,-.50),.27),CLOUD,vec3(c.yz,s.x),.045);blend(sph(c-vec3(-.12,-.24,-.47),.23),CLOUD,vec3(c.yz,s.x),.045);
 {vec3 t=c-vec3(0,.70,-.04);blend(ell(t,vec3(.74,.155,.86)),TOP,vec3(c.yz,s.x),.14);
  for(int i=0;i<9;i++){float f=float(i),a=f*.698+.2+P[9]*.02;float r=.205+.050*sin(f*2.3);vec3 g=vec3(cos(a)*(.62+.06*sin(f*3.7)),.015+.03*sin(f*1.9),sin(a)*(.76+.07*cos(f*2.9)));blend(ell(t-g,vec3(r*1.15,r*.80,r*1.15)),TOP,vec3(c.yz,s.x),.045);
   if(i<7){a=f*.898+.3;g=vec3(cos(a)*.46,-.13,sin(a)*.54);blend(sph(t-g,.20+.04*sin(a*3.)),CLOUD,vec3(c.yz,s.x),.06);}}
  blend(ell(t-vec3(.10,.12,.10),vec3(.36,.17,.38)),TOP,vec3(c.yz,s.x),.05);blend(ell(t-vec3(-.16,.15,-.26),vec3(.30,.20,.30)),TOP,vec3(c.yz,s.x),.05);blend(ell(t-vec3(-.04,.29,-.10),vec3(.19,.12,.20)),TOP,vec3(c.yz,s.x),.04);}
 H.d*=P[6];if(keep.d<H.d)H=keep;
 // rain
 for(int i=0;i<8;i++){vec3 g=p-J[23+i];add(cap(g,vec3(0,.10,0),vec3(0,-.02,0),.008,.036),RAIN,vec3(0));}
}
float paint(float m,vec3 q){
 if(m==SLUG&&q.z<49.){if(q.z>.45&&abs(q.x)<.19)return SLUG;float n=noise(vec3(abs(q.x)*4.6+(q.x>0.?7.3:0.),q.y*4.6,q.z*3.6));float w=noise(vec3(abs(q.x)*2.+9.,q.y*2.,q.z*2.));return n>.60+.16*w-.10*smoothstep(.25,.6,q.y)?SPOT:SLUG;}
 if(m==SLUG&&q.y>.10&&q.z==50.){float n=noise(vec3(q.x*6.+4.,q.y*6.,1.3));return n>.62?SPOT:SLUG;}
 if(m==CLOUD){float d=9.;if(P[11]>.5){if(q.z>.16){vec2 k=q.xy-vec2(-.04+.02*sin(P[7]),.0);vec2 A=vec2(.52,.16),B=vec2(.02,-.17),C=vec2(.10,.13),D=vec2(-.46,-.10);float h=clamp(dot(k-A,B-A)/dot(B-A,B-A),0.,1.);d=length(k-A-(B-A)*h)-.085;h=clamp(dot(k-B,C-B)/dot(C-B,C-B),0.,1.);d=min(d,length(k-B-(C-B)*h)-.075);h=clamp(dot(k-C,D-C)/dot(D-C,D-C),0.,1.);d=min(d,length(k-C-(D-C)*h)-mix(.085,.03,h));}}
  else if(q.z>.16&&q.x<.56){vec2 a;float th=2.35;for(int i=0;i<13;i++){float f=float(i);bool o=mod(f,2.)<.5;th-=o?.98:.02;float R=(.50-.034*f)*(o?1.12:.76)+.016*sin(f*5.+P[7]);th+=o?0.:-.02;vec2 b=vec2(-.03+sin(th+(o?0.:.42))*R,.02+cos(th+(o?0.:.42))*R);
   if(i>0){float h=clamp(dot(q.xy-a,b-a)/dot(b-a,b-a),0.,1.);d=min(d,length(q.xy-a-(b-a)*h)-mix(.058,.022,(f-1.+h)/12.));}a=b;}}
  if(d<0.)return BOLT;gB=P[10]*(.35+.4*q.x)+.10*q.x;if(d<.030)gB-=.45;else gB+=.10*exp(-d*9.);return CLOUD;}
 if(m==TOP){gB=.18*(q.x-.70)+P[10]*.25;return q.x<.615?CLOUD:TOP;}
 if(m==EYE){if(length(q.xy-vec2(-.040,.040))<.022)return SHINE;if(q.z<0.)return EYE;return length((q.xy-vec2(-.012,-.018))*vec2(1.,.92))<.062+.010*P[11]?PUPIL:EYE;}
 return m;}
`,
  rig(o = {}) {
    const d = { x: 0, y: 0, z: 0, stretch: 0, head: [0, 0, 0], hp: 0, hy: 0, hr: 0, eyes: [[0, 0, 0], [0, 0, 0]], aim: [0, -.02, 1], blink: 0, shell: [0, 0, 0], tilt: -.10, roll: 0, puff: 1, flash: 0, phase: 0, jag: 0, rain: 1, wave: 0, up: 0, small: 0, ...o };
    const J = [], add = (a, b) => a.map((v, i) => v + b[i]), S = d.stretch + .14 * d.small;
    const sp = [[0, .10, -1.12 - S], [0, .17, -.78 - S * .7], [0, .30, -.36 - S * .3], [0, .34, .10], [0, .42, .50 + S * .5], [0, .62, .74 + S * .8], [0, .84, .84 + S]];
    sp.forEach((v, i) => { const k = i / 6; J[i] = [v[0] + d.x * k + (i < 3 ? d.wave * (3 - i) * .10 : 0), v[1] + (i > 3 ? (d.y + d.head[1] * .8) * (i - 3) / 3 : 0) + d.up * k, v[2] + d.z + d.head[2] * k * k * .7]; });
    J[7] = add([d.x, 1.04 + d.y + d.up, .96 + S + d.z], d.head);
    [1, -1].forEach((s, i) => { J[8 + i] = add(J[7], [(.27 + .05 * d.small + d.eyes[i][0]) * s, .72 - .08 * d.small + d.eyes[i][1], .14 + d.eyes[i][2]]); J[21 + i] = [d.aim[0] + .10 * s, d.aim[1] + .45 * d.small, d.aim[2]]; });
    J[10] = add([d.x * .4, 1.20 + d.y * .5, -.36 + d.z], d.shell);
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + .2; J[11 + i] = [.13 + .05 * Math.sin(i * 1.7), -.04 + Math.sin(a) * .47, Math.cos(a) * .50]; }
    for (let i = 0; i < 8; i++) { const a = i * 2.4, f = (d.phase / 6.283 + i * .37) % 1; J[23 + i] = d.rain ? add(J[10], [Math.cos(a) * .62, .45 - f * 1.35, Math.sin(a) * .72]) : [0, -9, 0]; }
    return { J, P: [d.tilt - .08 * d.small, d.roll, d.hp - .10 * d.small, d.hy, d.hr, d.blink, d.puff, d.jag, d.phase, d.phase * .5, d.flash, d.small] };
  },
  hero() { return this.rig({ stretch: .02, hy: .16, hp: -.04, hr: .05, head: [.02, .02, .02], eyes: [[.06, .02, .02], [.02, -.10, .06]], tilt: -.12, roll: .04, wave: -1.4, phase: 1.2, blink: .05, flash: .1 }); },
  sprite: { base: { small: 1 }, ppu: 22, box: 128, head: [0, 1.35, .95, .72, '#6a659c'] },
  anims: {
    Idle: { d: [12, 10, 10, 12, 10, 10], pose(u) { const a = u * 6.283, s = Math.sin(a), c = Math.cos(a); return Cast.dawdlebolt.rig({ small: 1, head: [0, .02 * s, 0], shell: [0, .02 * c, 0], puff: 1 + .015 * c, blink: u > .8 ? .9 : .05, eyes: [[.02 * s, .03 * c, 0], [.02 * c, -.03 * s, 0]], phase: a, jag: a, wave: .4 * s }); } },
    Walk: { d: [6, 6, 6, 6, 6, 6, 6, 6], pose(u) { const a = u * 6.283, s = Math.sin(a), c = Math.cos(a); return Cast.dawdlebolt.rig({ small: 1, stretch: .09 + .09 * s, head: [0, -.03 * s, 0], hp: .05 * c, tilt: -.10 + .05 * c, shell: [0, .02 * c, .03 * s], eyes: [[.02, .04 * c, .03 * s], [.02, .04 * s, -.03 * c]], phase: a, jag: a, wave: .9 * s }); } },
    Attack: { d: [5, 7, 2, 2, 3, 4, 5, 5], keys: [{}, { stretch: -.12, head: [0, .10, -.18], hp: .20, tilt: .06, flash: .3, eyes: [[.02, .02, -.18], [.02, .02, -.18]], blink: -.2 }, { stretch: .16, z: .10, head: [0, -.12, .22], hp: -.35, tilt: -.26, flash: 1, aim: [0, -.25, 1], eyes: [[0, -.22, .36], [0, -.22, .36]], jag: 2, blink: -.3 }, { stretch: .20, z: .14, head: [0, -.18, .30], hp: -.45, tilt: -.30, flash: .5, aim: [0, -.30, 1], eyes: [[0, -.30, .44], [0, -.30, .44]], jag: 4, blink: -.3 }, { stretch: .20, z: .14, head: [0, -.18, .30], hp: -.45, tilt: -.30, flash: 1, aim: [0, -.30, 1], eyes: [[0, -.30, .44], [0, -.30, .44]], jag: 6, blink: -.3 }, { stretch: .12, z: .10, head: [0, -.10, .16], hp: -.20, tilt: -.2, flash: .2, eyes: [[0, -.14, .2], [0, -.14, .2]] }, { stretch: .05, z: .05, eyes: [[0, -.06, .1], [0, -.06, .1]] }, {}] },
    Shoot: { d: [6, 6, 3, 3, 3, 3, 5, 6], keys: [{ blink: .4 }, { up: .06, head: [0, .10, -.10], hp: .28, blink: .9, flash: .1, puff: 1.03, eyes: [[-.04, .08, -.06], [-.04, .08, -.06]] }, { up: .06, head: [0, .10, -.10], hp: .28, blink: -.35, flash: 1.3, puff: 1.12, eyes: [[-.06, .14, -.06], [-.06, .14, -.06]], jag: 2 }, { up: .06, head: [0, .10, -.10], hp: .28, blink: -.35, flash: .2, puff: 1.08, eyes: [[-.06, .14, -.06], [-.06, .14, -.06]], jag: 4 }, { up: .06, head: [0, .10, -.10], hp: .28, blink: -.35, flash: 1.3, puff: 1.12, eyes: [[-.06, .14, -.06], [-.06, .14, -.06]], jag: 5 }, { up: .04, head: [0, .06, -.06], hp: .18, blink: -.1, flash: .3, puff: 1.05, eyes: [[-.03, .06, -.03], [-.03, .06, -.03]] }, { flash: .1, blink: .3 }, {}] },
    Charge: { d: [4, 4, 4, 4, 4, 4], pose(u) { const a = u * 6.283, s = Math.sin(a); return Cast.dawdlebolt.rig({ small: 1, y: -.10, stretch: -.10, head: [.02 * Math.sin(a * 3), -.08, -.08], blink: .35, flash: .35 + .45 * s, puff: 1.05 + .05 * s, jag: a * 2, phase: a, eyes: [[0, -.10, 0], [0, -.10, 0]] }); } },
    Hurt: { d: [2, 8], keys: [{ stretch: -.14, head: [.03, .04, -.16], hp: .20, tilt: .10, eyes: [[.10, .02, -.10], [.10, -.02, -.10]], blink: -.35, puff: .95 }, { stretch: -.22, head: [.08, -.04, -.26], hp: .28, hr: .2, tilt: .18, roll: .08, eyes: [[.18, -.12, -.12], [.10, .02, -.20]], blink: .7, puff: .90 }] },
    Faint: { d: [8, 10, 8, 18], keys: [{ blink: .7, head: [0, -.08, 0], eyes: [[.04, -.08, .02], [.04, -.04, .02]] }, { blink: 1, y: -.18, head: [.06, -.16, .02], puff: .92, shell: [0, -.06, 0], roll: .10, eyes: [[.16, -.26, .06], [.12, -.20, .06]], phase: 1 }, { blink: 1.2, y: -.36, head: [.10, -.26, .04], hp: -.15, puff: .80, shell: [.03, -.18, 0], roll: .16, eyes: [[.30, -.48, .10], [.24, -.44, .12]], phase: 3 }, { blink: 1.3, y: -.42, head: [.12, -.32, .04], hp: -.2, hr: .12, puff: .72, shell: [.04, -.26, 0], roll: .18, eyes: [[.36, -.62, .12], [.30, -.60, .14]], phase: 5 }] },
  },
};
