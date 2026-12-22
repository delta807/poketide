// Walloprawn: water, playable. An upright mantis shrimp who boxes; each punch boils the water it goes through.
(window.Cast = window.Cast || {}).walloprawn = {
  bound: [0, 1.05, -.1, 1.75], ink: '#0a1626', rim: '#7ff0ff', rimAmt: .6,
  view: { bg: '#f3d9c0', target: [-.22, 1.12, -.05], fov: 18.5 },
  mats: {
    SHELL: { ramp: ['#0b3440', '#0f5f5c', '#1f9a7c', '#7fe0a4'], gloss: .45 },
    EDGE: { ramp: ['#7a2413', '#c8471c', '#f58a2c', '#ffd070'], gloss: .4 },
    BELLY: { ramp: ['#8a6a78', '#c9a59a', '#f1dcc0', '#fffbe8'], gloss: .15 },
    CLUB: { ramp: ['#5c0f35', '#b01f45', '#ec4a50', '#ff9d80'], gloss: .7 },
    KNUCK: { ramp: ['#a8677a', '#e6a99c', '#ffe3c6', '#fffdf0'], gloss: .7 },
    ARM: { ramp: ['#0d2c55', '#17539a', '#2f8ed8', '#8fd8ff'], gloss: .4 },
    LEG: { ramp: ['#6e2016', '#b8431d', '#ee7a2c', '#ffbf6a'], gloss: .3 },
    FAN: { ramp: ['#10265c', '#2043a0', '#3d78e0', '#8fc4ff'], gloss: .4 },
    SPOT: { ramp: ['#8a2a5a', '#e2508a', '#ff8fb0', '#ffd6dc'], gloss: .4 },
    GOLD: { ramp: ['#9a5a16', '#e09a24', '#ffd24a', '#fff2a8'], gloss: .4 },
    EYE: { ramp: ['#6a4aa8', '#a58ae8', '#dccbff', '#ffffff'], gloss: .9, weight: 1.4 },
    PUPIL: { ramp: ['#0d0a20', '#120e2a', '#221a44', '#44357a'], gloss: 1, weight: 2.4 },
    SHINE: { ramp: ['#ffffff', '#ffffff', '#ffffff', '#ffffff'], glow: 1, weight: 2 },
  },
  // J: 0-7 tail-to-neck spine, 8 head, 9/10 shoulders, 11/12 elbows, 13/14 fists, 15/16 fist aim, 17.. legs (hip, knee, foot) x6, 36/37 eye tips
  glsl: `
float plate(vec3 p,vec3 a,vec3 b,float w,float h){vec3 q=into(p-(a+b)*.5,b-a,vec3(0,1,0));float L=length(b-a);
 float t=clamp(q.z/L+.5,0.,1.);float k=mix(1.10,.90,t);return ell(vec3(q.xy/k,q.z),vec3(w,h,L*.86));}
void creature(vec3 p){
 vec3 m=vec3(abs(p.x),p.yz);
 for(int i=0;i<7;i++){vec3 a=J[i],b=J[i+1];float f=float(i);float w=mix(.17,.33,min(f/4.,1.)),h=mix(.13,.29,min(f/5.,1.));
  vec3 q=into(p-(a+b)*.5,b-a,vec3(0,1,0));float d=plate(p,a,b,w,h);add(d*.85,SHELL,vec3(q.z/length(b-a),atan(q.x,q.y),20.+f));}
 // belly
 add(cap(p,J[4]+vec3(0,-.02,.17),J[7]+vec3(0,-.10,.13),.20,.19),BELLY,vec3(p.y,0,1));
 // tail fan
 {vec3 q=p-J[0];q.yz*=rot(P[0]);vec3 n=vec3(abs(q.x),q.yz);
  add(ell(q-vec3(0,.02,-.16),vec3(.15,.055,.25)),SHELL,vec3(9));
  for(int i=0;i<3;i++){float f=float(i);float an=.42+f*.52*P[1];vec3 r=n;r.xz*=rot(-an);r.z+=.02;float d=ell(r-vec3(0,.02*f,-.30),vec3(.125,.035,.29-.03*f));add(d*.8,FAN,vec3(r.x,-r.z,4.));}}
 // walking legs
 for(int i=0;i<6;i++){vec3 a=J[17+i*3],b=J[18+i*3],c=J[19+i*3];add(cap(p,a,b,.072,.058),LEG,vec3(0));blend(cap(p,b,c,.058,.028),LEG,vec3(along(p,b,c),1,0),.02);}
 // swim skirt
 for(float i=0.;i<4.;i++){vec3 a=mix(J[2],J[4],i/3.)+vec3(0,-.12,0);vec3 q=m-a-vec3(.17,-.09,0);q.xy*=rot(-.45);add(ell(q,vec3(.05,.15,.075)),GOLD,vec3(0));}
 // head shield
 vec3 q=p-J[8];q.xz*=rot(P[3]);q.yz*=rot(P[2]);q.xy*=rot(P[4]);q/=1.14;vec3 n=vec3(abs(q.x),q.yz);
 add(cap(p,J[7],J[8]+vec3(0,-.08,-.02),.25,.22),SHELL,vec3(9));
 add(ell(q-vec3(0,.0,-.02),vec3(.29,.25,.27)),SHELL,vec3(q.x,q.y,2.));
 add(ell(q-vec3(0,-.10,.13),vec3(.20,.15,.17)),BELLY,vec3(q.x,q.y,2.));
 // face: a curled moustache of mouthparts over a small crooked smile
 carve(ell(q-vec3(.015,-.185,.285),vec3(.075,.020,.05)),PUPIL,vec3(0),.012);
 {vec3 a=vec3(.0,-.080,.305);for(int i=0;i<7;i++){float t=float(i)/6.;float t2=(t+1./6.);vec3 b=vec3(.27*t2-.03*t2*t2,-.080-.16*sin(t2*2.2)*(1.-t2*.45)+.150*t2*t2*t2+.02*sin(P[5])*t2,.305+.02*t2-.075*t2*t2);add(cap(n,a,b,.052*(1.-.72*t),.052*(1.-.72*t2)),EDGE,vec3(0));a=b;}}
 // paddles
 {vec3 r=n-vec3(.27,.03,.06);r.xy*=rot(.42+P[6]);r.xz*=rot(.35);add(ell(r-vec3(.24,0,0),vec3(.27,.125,.045))*.85,CLUB,vec3(r.x,r.y,4.));}
 // whiskers
 {vec3 a=vec3(.06,.20,-.10);for(int i=0;i<7;i++){float t=float(i);vec3 b=a+vec3(.020+.006*t,.105-.022*t,-.085-.022*t);add(cap(n,a,b,.032-.0025*t,.030-.0025*t),EDGE,vec3(0));a=b;}}
 // eyes on stalks
 for(int i=0;i<2;i++){float sd=i==0?1.:-1.;vec3 base=vec3(.12*sd,.17,.12),tip=J[36+i];add(cap(q,base,tip,.058,.062),ARM,vec3(0));
  vec3 e=q-tip-vec3(.01*sd,.10,.02);vec3 eo=into(e,vec3(.30*sd,P[8],.95),vec3(0,1,0));eo.xy*=rot(-.16*sd);add(ell(eo,vec3(.155,.175,.145)),EYE,vec3(eo.xy*vec2(sd,1.),eo.z));
  float lid=max(ell(eo,vec3(.170,.190,.160)),-(eo.y-.075+P[7]*.22-eo.x*sd*.38));add(lid,SHELL,vec3(9));}
 // arms
 for(int i=0;i<2;i++){float sd=i==0?1.:-1.;vec3 s=J[9+i],e=J[11+i],f=J[13+i];
  add(cap(p,s,e,.105,.115),ARM,vec3(along(p,s,e),2,0));add(cap(p,e,f,.105,.085),ARM,vec3(along(p,e,f),2,0));
  add(sph(p-e,.125),EDGE,vec3(0));
  vec3 g=into(p-f,J[15+i],vec3(0,1,0));float d=ell(g-vec3(0,0,.10),vec3(.225,.215,.285));add(d,CLUB,vec3(g.x*sd,g.y,5.));
  blend(ell(g-vec3(0,.02,.30),vec3(.125,.115,.105)),KNUCK,g,.05);blend(ell(g-vec3(-.17*sd,.03,.06),vec3(.075,.08,.14)),CLUB,vec3(0),.04);
  add(max(ell(g-vec3(0,0,-.10),vec3(.165,.160,.075)),-1.),GOLD,vec3(0));}
}
float paint(float m,vec3 q){
 if(m==SHELL&&q.z>=20.){if(q.x<-.30)return EDGE;float a=abs(q.y);if(q.x<-.18)return ARM;if(length(vec2((a-.95)*.33,(q.x-.12)*.42))<.055)return GOLD;return SHELL;}
 if(m==SHELL&&q.z==2.){float y=q.y+q.x*q.x*1.6;if(y<-.03)return EDGE;if(y<.025)return ARM;return SHELL;}
 if(m==FAN){float e=length(vec2(q.x*2.2,q.y-.28));if(q.y>.50)return EDGE;if(q.y>.45)return GOLD;if(length(vec2(q.x,q.y-.33))<.05)return PUPIL;if(length(vec2(q.x,q.y-.33))<.085)return GOLD;return FAN;}
 if(m==CLUB&&q.z==4.){if(q.x>.43)return GOLD;if(length(vec2(q.x-.27,q.y*1.5))<.045)return PUPIL;if(length(vec2(q.x-.27,q.y*1.5))<.080)return ARM;return EDGE;}
 if(m==CLUB&&q.z==5.){return CLUB;}
 if(m==BELLY&&q.y==0.)return fract(q.x*6.)<.13?EDGE:BELLY;
 if(m==LEG&&q.y==1.)return q.x>.72?ARM:q.x>.30&&q.x<.42?GOLD:LEG;
 if(m==ARM&&q.y==2.)return abs(q.x-.45)<.09?GOLD:ARM;
 if(m==EYE){if(length(q.xy-vec2(-.055,.062))<.028)return SHINE;if(q.z<.0)return EYE;vec2 c=q.xy-vec2(-.01,-.015);float bx=max(abs(c.x)-.050,0.);float d=sqrt(bx*bx+c.y*c.y);if(d<.044)return PUPIL;if(d<.066)return ARM;if(abs(c.y)<.018)return SPOT;return EYE;}
 return m;}
`,
  rig(o = {}) {
    const d = { x: 0, y: 0, z: 0, lean: 0, head: [0, 0, 0], hp: 0, hy: 0, hr: 0, fan: 1, tail: 0, up: 0, tash: 0, pad: 0, blink: 0, small: 0, eye: [[0, 0], [0, 0]], step: [0, 0, 0, 0, 0, 0], lift: [0, 0, 0, 0, 0, 0],
      R: { s: [0, 0, 0], e: [0, 0, 0], f: [0, 0, 0], aim: [-.25, .35, 1] }, L: { s: [0, 0, 0], e: [0, 0, 0], f: [0, 0, 0], aim: [.25, .35, 1] }, ...o };
    const J = [], sp = [[0, .16, -.98], [0, .19, -.74], [0, .29, -.50], [0, .47, -.31], [0, .71, -.20], [0, .95, -.13], [0, 1.17, -.05], [0, 1.36, .02]];
    sp.forEach(([x, y, z], i) => { const k = i / 7; J[i] = [x + d.x * k * k + (i < 3 ? d.tail * (3 - i) * .1 : 0), Math.max(.12, y + d.y * k + (i < 3 ? d.up * (3 - i) / 3 : 0)), z + d.z * k + Math.sin(d.lean) * k * k * 1.1]; });
    const T = J[7]; J[8] = [T[0] + d.head[0], T[1] + .24 + d.head[1], T[2] + .08 + d.head[2]];
    [d.R, d.L].forEach((a, i) => { const s = i ? -1 : 1, add = (p, q) => p.map((v, k) => v + q[k]);
      J[9 + i] = add([T[0] + .25 * s, T[1] - .08, T[2] + .08], a.s); J[11 + i] = add([T[0] + .55 * s, T[1] - .34, T[2] + .22], a.e); J[13 + i] = add([T[0] + .40 * s, T[1] - .06, T[2] + .50], a.f); J[15 + i] = a.aim; });
    for (let i = 0; i < 6; i++) { const s = i % 2 ? -1 : 1, r = i >> 1, h = J[3 + (r === 0 ? 2 : r === 1 ? 1 : 0)], hz = [.05, -.02, -.02][r], st = d.step[i], li = d.lift[i], fx = [.40, .50, .44][r] * s, fz = [.30, -.08, -.48][r];
      const hip = [h[0] + .16 * s, h[1] - .12, h[2] + hz], foot = [fx + d.x * .1, .03 + li, fz + st]; J[17 + i * 3] = hip; J[19 + i * 3] = foot; J[18 + i * 3] = [(hip[0] + foot[0]) / 2 + .13 * s, Math.max(hip[1], .34) * .72 + .16 + li * .6, (hip[2] + foot[2]) / 2 + [.06, 0, -.05][r]]; }
    J[36] = [.22 + d.eye[0][0], .34 + d.eye[0][1], .15]; J[37] = [-.22 + d.eye[1][0], .34 + d.eye[1][1], .15];
    return { J, P: [-d.up * 3.2, d.fan, d.hp, d.hy, d.hr, d.tash, d.pad, d.blink * 1.3 - .3 * d.small, .5 * d.small] };
  },
  hero() { return this.rig({ lean: .05, hy: .12, hr: .06, hp: .02, tail: -1.9, fan: 1.15, up: .20, eye: [[.02, .0], [-.03, .05]],
    R: { s: [0, 0, 0], e: [.10, .0, -.02], f: [.16, .10, .0], aim: [-.25, .85, .7] }, L: { s: [0, 0, .04], e: [-.06, .0, .16], f: [-.02, -.20, .32], aim: [.15, .12, 1] } }); },
  sprite: { base: { small: 1 }, ppu: 20, box: 112, head: [0, 1.92, .2, .60, '#f3b98c'] },
  legs(u, k = .16) { const st = [], li = []; for (let i = 0; i < 6; i++) { const a = (u + ((i + (i >> 1)) % 2) * .5) * 6.283; st.push(-Math.cos(a) * k); li.push(Math.max(0, Math.sin(a)) * .13); } return { step: st, lift: li }; },
  anims: {
    Idle: { d: [10, 8, 8, 10, 8, 8], pose(u) { const s = Math.sin(u * 6.283), c = Math.cos(u * 6.283); return Cast.walloprawn.rig({ small: 1,  y: .025 * s, tail: -.35 * c, up: .05, tash: u * 6.283, R: { s: [0, 0, 0], e: [0, .02 * s, 0], f: [0, .05 * s, .04 * c], aim: [-.25, .5, .9] }, L: { s: [0, 0, 0], e: [0, -.02 * s, 0], f: [0, -.05 * s, -.04 * c], aim: [.25, .5, .9] }, eye: [[.01 * s, .012 * c], [-.01 * c, .012 * s]] }); } },
    Walk: { d: [4, 4, 4, 4, 4, 4, 4, 4], pose(u) { const s = Math.sin(u * 6.283), C = Cast.walloprawn; return C.rig({ small: 1,  ...C.legs(u), y: .03 * Math.abs(s), lean: .10, tail: .5 * s, up: .06, hr: .04 * s, R: { s: [0, 0, 0], e: [0, 0, .04 * s], f: [0, .02, .10 * s], aim: [-.2, .45, 1] }, L: { s: [0, 0, 0], e: [0, 0, -.04 * s], f: [0, .02, -.10 * s], aim: [.2, .45, 1] } }); } },
    Attack: { d: [3, 5, 2, 3, 2, 2, 4, 3, 4], keys: [{}, { lean: -.10, hy: .15, R: { s: [0, 0, -.08], e: [.10, .02, -.30], f: [.08, .02, -.36], aim: [-.1, .3, 1] } }, { lean: .16, hy: -.12, z: .08, R: { s: [-.02, 0, .12], e: [-.14, .16, .42], f: [-.26, .04, .62], aim: [-.08, .05, 1] } }, { lean: .18, hy: -.16, z: .10, R: { s: [-.02, 0, .14], e: [-.16, .18, .46], f: [-.28, .04, .70], aim: [-.08, .05, 1] }, L: { s: [0, 0, -.06], e: [-.06, .0, -.22], f: [-.06, .02, -.26], aim: [.1, .3, 1] } }, { lean: .16, z: .10, R: { s: [0, 0, 0], e: [0, .05, .05], f: [0, .05, .10], aim: [-.2, .4, 1] }, L: { s: [.02, 0, .10], e: [.10, .14, .30], f: [.20, .06, .44], aim: [.08, .1, 1] } }, { lean: .24, hy: .16, z: .14, L: { s: [.02, 0, .16], e: [.16, .18, .48], f: [.28, .05, .76], aim: [.08, .05, 1] } }, { lean: .22, hy: .16, z: .14, L: { s: [.02, 0, .16], e: [.16, .18, .48], f: [.28, .05, .74], aim: [.08, .05, 1] } }, { lean: .10, z: .06, L: { s: [0, 0, .05], e: [.05, .06, .16], f: [.08, .04, .24], aim: [.15, .2, 1] } }, {}] },
    Shoot: { d: [5, 8, 2, 3, 4, 4, 4, 5], keys: [{}, { lean: -.18, y: -.04, up: .2, R: { s: [0, 0, -.08], e: [.10, .0, -.32], f: [.02, -.06, -.40], aim: [-.1, .1, 1] }, L: { s: [0, 0, -.08], e: [-.10, .0, -.32], f: [-.02, -.06, -.40], aim: [.1, .1, 1] } }, { lean: .18, z: .06, R: { s: [0, 0, .1], e: [-.14, .14, .36], f: [-.20, .02, .52], aim: [-.05, .05, 1] }, L: { s: [0, 0, .1], e: [.14, .14, .36], f: [.20, .02, .52], aim: [.05, .05, 1] } }, { lean: .24, z: .10, up: .1, R: { s: [0, 0, .14], e: [-.16, .16, .44], f: [-.22, .02, .68], aim: [-.05, .0, 1] }, L: { s: [0, 0, .14], e: [.16, .16, .44], f: [.22, .02, .68], aim: [.05, .0, 1] } }, { lean: .22, z: .10, up: .1, R: { s: [0, 0, .14], e: [-.16, .16, .42], f: [-.22, .04, .64], aim: [-.05, .0, 1] }, L: { s: [0, 0, .14], e: [.16, .16, .42], f: [.22, .04, .64], aim: [.05, .0, 1] } }, { lean: .12, z: .06, R: { s: [0, 0, .05], e: [-.06, .06, .2], f: [-.1, .04, .3], aim: [-.1, .2, 1] }, L: { s: [0, 0, .05], e: [.06, .06, .2], f: [.1, .04, .3], aim: [.1, .2, 1] } }, { lean: .04 }, {}] },
    Charge: { d: [3, 3, 3, 3, 3, 3], pose(u) { const j = Math.sin(u * 18.85) * .02, s = Math.sin(u * 6.283); return Cast.walloprawn.rig({ small: 1,  lean: -.10, y: -.05, up: .15 + .05 * s, x: j, hp: .05, tash: u * 6.283, R: { s: [0, 0, 0], e: [.06, .02, -.08], f: [-.10, .14 + j, -.10], aim: [-.5, 1, .5] }, L: { s: [0, 0, 0], e: [-.06, .02, -.08], f: [.10, .14 - j, -.10], aim: [.5, 1, .5] } }); } },
    Hurt: { d: [2, 8], keys: [{ lean: -.18, hp: .2, up: .2, eye: [[.06, .03], [-.06, .03]], R: { s: [0, 0, 0], e: [.08, .1, 0], f: [.22, .18, -.1], aim: [.3, 1, .3] }, L: { s: [0, 0, 0], e: [-.08, .1, 0], f: [-.22, .18, -.1], aim: [-.3, 1, .3] } }, { lean: -.30, hp: .35, up: .3, blink: .5, eye: [[.10, .0], [-.10, .05]], R: { s: [0, 0, 0], e: [.12, .16, 0], f: [.30, .26, -.1], aim: [.5, 1, .2] }, L: { s: [0, 0, 0], e: [-.12, .16, 0], f: [-.30, .26, -.1], aim: [-.5, 1, .2] } }] },
    Faint: { d: [8, 8, 6, 16], keys: [{ lean: -.15, blink: .5, hr: .15 }, { y: -.22, lean: .2, blink: .8, hr: -.15, eye: [[.08, -.05], [-.08, -.05]], R: { s: [0, 0, 0], e: [.05, -.12, 0], f: [.1, -.35, -.1], aim: [.1, -.4, 1] }, L: { s: [0, 0, 0], e: [-.05, -.12, 0], f: [-.1, -.35, -.1], aim: [-.1, -.4, 1] } }, { y: -.58, z: .16, lean: .35, blink: 1, hp: -.25, eye: [[.14, -.14], [-.14, -.12]], R: { s: [0, 0, 0], e: [.1, -.12, .06], f: [.2, -.42, .05], aim: [.2, -.2, 1] }, L: { s: [0, 0, 0], e: [-.1, -.12, .06], f: [-.2, -.42, .05], aim: [-.2, -.2, 1] } }, { y: -.74, z: .24, lean: .42, blink: 1, hp: -.35, hr: .12, eye: [[.18, -.22], [-.18, -.18]], R: { s: [0, 0, 0], e: [.14, -.02, .06], f: [.26, -.32, .08], aim: [.3, -.05, 1] }, L: { s: [0, 0, 0], e: [-.14, -.02, .06], f: [-.26, -.32, .08], aim: [-.3, -.05, 1] } }] },
  },
};
