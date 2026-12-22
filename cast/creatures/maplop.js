// Maplop: grass, playable. A leafhopper that wears a maple seed as a propeller and has gears for hips (real planthoppers do).
(window.Cast = window.Cast || {}).maplop = {
  bound: [0, 1.05, -.05, 1.75], ink: '#1d1420', rim: '#ffe9a0', rimAmt: .5,
  view: { bg: '#bfe0e6', target: [0, 1.46, 0], fov: 22 },
  mats: {
    LIME: { ramp: ['#2d5224', '#5b8f2f', '#a4c943', '#e8f08f'] },
    LEAF: { ramp: ['#173d2c', '#236339', '#439245', '#9ccb5e'], gloss: .2 },
    CREAM: { ramp: ['#8f7f52', '#cdbb80', '#f3e7b5', '#fffce6'] },
    RED: { ramp: ['#5e1020', '#a3242a', '#dc4a2c', '#ff925a'], gloss: .2 },
    GOLD: { ramp: ['#8f3a12', '#d0701c', '#f6a935', '#ffe08a'], gloss: .2 },
    NUT: { ramp: ['#3b2018', '#6f3f26', '#a8693a', '#e0a468'], gloss: .35 },
    COG: { ramp: ['#5a3412', '#a86a1c', '#e8ac34', '#fff0a0'], gloss: .6, weight: 1.3 },
    LEG: { ramp: ['#1b4436', '#2c7550', '#5aa866', '#b4dc8c'], gloss: .15 },
    EYE: { ramp: ['#2a0f2c', '#4d1840', '#8c2b52', '#e8706a'], gloss: 1, weight: 1.6 },
    RING: { ramp: ['#a08a4a', '#e2d08c', '#fff6cc', '#ffffff'] },
    SHINE: { ramp: ['#ffffff', '#ffffff', '#ffffff', '#ffffff'], glow: 1, weight: 3 },
    DARK: { ramp: ['#20131f', '#38222e', '#5a3a40', '#8f6a62'], gloss: .4 },
  },
  // J: 0 body, 1 head, 2 tail tip, 3 propeller hub, 4-9 hind legs (hip, knee, foot), 10-15 arms, 16-21 middle legs, 22/23 toe aim
  glsl: `
void blade(vec3 r,float sd){
 vec3 q=vec3(r.x*sd,r.yz);q.xz*=rot(P[9]);q.xy*=rot(P[5]);
 add(ell(q-vec3(.17,.0,.0),vec3(.215,.060,.150))*.8,GOLD,vec3(q.xz,9.));
 float t=clamp((q.x-.22)/1.22,0.,1.);float h=mix(.085,.335,smoothstep(0.,.72,t));float z=q.z+h-.09;q.y+=.22*z*z-.10*t*t;
 add(ell(vec3(q.x-.84,q.y,z),vec3(.66,.036,h))*.60,RED,vec3(t,z/h,7.));
 blend(cap(q,vec3(.24,.0,.06),vec3(1.20,-.0,.030),.066,.034)*.9,RED,vec3(t,2.,8.),.03);
}
void creature(vec3 p){
 vec3 b=p-J[0];b.yz*=rot(P[0]);b.xy*=rot(P[7]);vec3 n=vec3(abs(b.x),b.yz);
 // body, striped tail end and the leaf-shaped back plate
 add(ell(b-vec3(0,0,.02),vec3(.265,.265,.32)),LIME,vec3(b.xy,1.));
 {vec3 a=J[0]+vec3(0,-.02,-.16);float h=along(p,a,J[2]);add((cap(p,a,J[2],.225,.055)+.012*cos(h*31.))*.9,LIME,vec3(h,dot(p-a,vec3(0,1,-.6)),2.));}
 {vec3 q=b-vec3(0,.10,-.20);float w=.33*(1.-.55*smoothstep(-.1,-.62,q.z));float d=ell(q,vec3(w,.225+.03*exp(-q.x*q.x*400.),.56));add(max(d,-(q.y+.02+.10*q.z))*.8,LEAF,vec3(q.x,q.z,3.));}
 blend(cap(p,J[0]+vec3(0,.08,.18),J[1]+vec3(0,-.06,-.06),.17,.17),LIME,vec3(0,1,0),.05);
 // head: a wide wedge with an aviator's nose
 vec3 q=p-J[1];q.xz*=rot(P[2]);q.yz*=rot(P[1]);q.xy*=rot(P[3]);q/=1.34;vec3 m=vec3(abs(q.x),q.yz);
 add(ell(q,vec3(.325,.235,.255)),LIME,vec3(q.xy,4.));
 blend(ell(q-vec3(0,.12,.06),vec3(.23,.14,.24)),LIME,vec3(q.xy,4.),.06);
 blend(cap(q,vec3(0,-.07,.12),vec3(0,-.23,.19),.165,.095),LIME,vec3(q.xy,4.),.08);
 carve(max(abs(q.y+.205-1.5*q.x*q.x)-.010,abs(q.x)-.085)*.8,DARK,vec3(0),.012);
 for(int i=0;i<1;i++)add(ell(m-vec3(.030,-.105,.300),vec3(.012,.020,.02)),NUT,vec3(0));
 {vec3 e=into(m-vec3(.235,.030,.120),vec3(.72,.05,.70),vec3(0,1,0));add(ell(e,vec3(.158,.178,.120)),RING,vec3(0));add(ell(e-vec3(-.006,0,.022),vec3(.138,.158,.112)),EYE,e);
  float lid=max(ell(e,vec3(.172,.192,.134)),-(e.y-.095+P[6]*.25+e.x*.30));add(lid,LIME,vec3(0,1,0));}
 {vec3 a=vec3(.13,.19,.10);for(int i=0;i<4;i++){float t=float(i);vec3 c=a+vec3(.070-.004*t+.02*P[8],.060-.030*t,-.050-.020*t);add(cap(m,a,c,.030-.006*t,.024-.006*t),i<2?LEAF:RED,vec3(0));a=c;}}
 // maple-seed propeller
 {vec3 a=J[0]+vec3(0,.14,-.16),c=J[24];add(cap(p,a,c,.075,.048),NUT,vec3(9));blend(cap(p,c,J[3],.048,.042),NUT,vec3(9),.03);}
 {vec3 r=p-J[3];r.yz*=rot(P[10]);r.xy*=rot(P[11]);r.xz*=rot(P[4]);
  {float R=length(r.xz),an=atan(r.x,r.z);add(max(R-.125-.022*clamp(2.2*cos(an*8.),-1.,1.),abs(r.y-.055)-.035)*.8,COG,vec3(R*1.3,an,0));}
  blade(r,1.);blade(r,-1.);}
 // hind legs, geared at the hip
 for(int i=0;i<2;i++){float sd=i==0?1.:-1.;vec3 h=J[4+i*3],k=J[5+i*3],f=J[6+i*3];
  add(cap(p,h,k,.135,.062),LEG,vec3(along(p,h,k),1,0));blend(cap(p,k,f,.056,.034),LEG,vec3(along(p,k,f),2,0),.03);
  vec3 a=normalize(J[22+i]);add(cap(p,f-a*.06,f+a*.20,.045,.030),DARK,vec3(0));
  vec3 g=p-h-vec3(.150*sd,0,0);g.xz*=rot(.10*sd);float r=length(g.yz),an=atan(g.y,g.z)+P[12];
  add(max(r-.185-.032*clamp(2.2*cos(an*9.),-1.,1.),abs(g.x)-.040)*.8,COG,vec3(r,an,g.x));}
 for(int i=0;i<4;i++){vec3 s=J[0]+(p.x>0.?vec3(0):vec3(0));int o=10+i*3;add(cap(p,J[o],J[o+1],.052,.044),LEG,vec3(0));blend(cap(p,J[o+1],J[o+2],.042,.028),LEG,vec3(along(p,J[o+1],J[o+2]),2,0),.02);}
}
float paint(float m,vec3 q){
 if(m==LIME&&q.z==1.)return q.y<-.02?CREAM:LIME;
 if(m==LIME&&q.z==2.){return q.x>.88?RED:fract(q.x*4.+.1)<.36?CREAM:LIME;}
 if(m==LIME&&q.z==4.){return q.y<-.085+.9*q.x*q.x?CREAM:LIME;}
 if(m==LEAF&&q.z==3.){float a=abs(q.x);if(a<.014)return LIME;float v=fract((q.y+a*1.1)*6.5);if(q.y<-.36-.25*a)return RED;return v<.12?LIME:LEAF;}
 if(m==RED&&q.z==7.){float t=q.x,v=q.y;float w=fract((v*.55+t*1.9*(1.-.25*v))*3.6);gB=.10-.25*t;if(w<.13&&t>.08)return NUT;return v<-.15+.9*(1.-t)-.3*sin(t*9.)*.3-1.05*t+.45?GOLD:RED;}
 if(m==LEG&&q.y==1.)return fract(q.x*4.)<.18&&q.x<.95?LEAF:LEG;
 if(m==LEG&&q.y==2.)return q.x>.78?DARK:q.x>.30&&q.x<.42?GOLD:LEG;
 if(m==GOLD&&q.z==9.)return fract(q.y*9.+q.x*3.)<.14?NUT:q.x<.10?LIME:GOLD;
 if(m==COG)return q.x<.062?NUT:q.x<.085?DARK:COG;
 if(m==EYE){if(length(q.xy-vec2(-.048,.062))<.036)return SHINE;if(length(q.xy-vec2(.040,-.060))<.018)return SHINE;gB=-.12+4.2*max(-q.y-.02,0.);return EYE;}
 return m;}
`,
  rig(o = {}) {
    const d = { x: 0, y: 0, z: 0, pitch: -.30, roll: 0, head: [0, 0, 0], hp: 0, hy: 0, hr: 0, tail: [0, 0, 0], spin: 0, droop: .98, sweep: .62, tilt: -.25, bank: 0, blink: 0, ant: 0, wind: 0, hub: [0, 0, 0],
      legs: [[0, 0, 0], [0, 0, 0]], knee: [0, 0, 0], arms: [[0, 0, 0], [0, 0, 0]], mid: [[0, 0, 0], [0, 0, 0]], toe: [.25, 0, 1], ...o };
    const B = [d.x, .62 + d.y, d.z], J = [], add = (a, b) => a.map((v, i) => v + b[i]); J[0] = B;
    J[1] = add(B, [d.head[0], .40 + d.head[1], .30 + d.head[2]]); J[2] = add(B, [d.tail[0], -.26 + d.tail[1], -.58 + d.tail[2]]); J[3] = add(B, [d.hub[0], .92 + d.hub[1], -.30 + d.hub[2]]); J[24] = add(B, [d.hub[0] * .4, .50 + d.hub[1] * .5, -.27 + d.hub[2] * .5]);
    [1, -1].forEach((s, i) => { const g = d.legs[i], h = add(B, [.25 * s, -.12, -.10]), f = [.42 * s + g[0], .05 + g[1], .06 + g[2]], k = [(h[0] + f[0]) / 2 + (.12 + d.knee[0]) * s, h[1] + .36 + d.knee[1], h[2] - .40 + d.knee[2]];
      J[4 + i * 3] = h; J[5 + i * 3] = k; J[6 + i * 3] = f; J[22 + i] = [d.toe[0] * s, d.toe[1], d.toe[2]];
      const a = d.arms[i], S = add(B, [.17 * s, -.02, .24]), H = add(B, [.20 * s + a[0], -.26 + a[1], .50 + a[2]]); J[10 + i * 3] = S; J[11 + i * 3] = [(S[0] + H[0]) / 2 + .13 * s, (S[1] + H[1]) / 2 - .06, (S[2] + H[2]) / 2 + .02]; J[12 + i * 3] = H;
      const w = d.mid[i], T = add(B, [.18 * s, -.14, .10]), F = [.40 * s + w[0], .03 + w[1], .34 + w[2]]; J[16 + i * 3] = T; J[17 + i * 3] = [(T[0] + F[0]) / 2 + .12 * s, (T[1] + F[1]) / 2 + .10, (T[2] + F[2]) / 2 + .04]; J[18 + i * 3] = F; });
    return { J, P: [d.pitch, d.hp, d.hy, d.hr, d.spin, d.droop, d.blink, d.roll, d.ant, d.sweep, d.tilt, d.bank, d.wind] };
  },
  hero() { return this.rig({ y: .60, z: .05, pitch: -.40, head: [.04, .02, .04], hy: .12, hp: .08, hr: -.12, spin: .50, droop: -.10, sweep: .0, tilt: -.24, bank: -.20, blink: -.22, ant: .6, hub: [.02, .14, .0], tail: [-.10, .06, .02],
    legs: [[.34, .34, -.62], [-.02, .52, .16]], knee: [.14, -.14, .06], toe: [.5, -.8, .1], arms: [[.30, .44, .10], [-.24, .06, .06]], mid: [[.16, .46, .06], [-.16, .52, .06]] }); },
  sprite: { ppu: 20, box: 112, head: [0, 1.06, .36, .54, '#8fcbd6'] },
  anims: {
    Idle: { d: [12, 8, 8, 12, 8, 8], pose(u) { const a = u * 6.283, s = Math.sin(a), c = Math.cos(a); return Cast.maplop.rig({ y: -.02 + .02 * s, head: [0, .012 * s, 0], hy: .10 * Math.sin(a), droop: .72 + .05 * c, sweep: .55, tilt: .12, ant: c, blink: -.18, wind: 0, arms: [[0, .02 * s, 0], [0, -.02 * s, 0]] }); } },
    // hop, whirl, land
    Walk: { d: [4, 3, 3, 4, 4, 3, 3, 4], pose(u) { const i = Math.round(u * 8), y = [-.12, .08, .26, .34, .32, .20, .06, -.10][i], k = Math.max(0, y) / .34, sp = [0, .7, 1.5, 2.3, 3.1, 3.9, 4.6, 6.283][i]; return Cast.maplop.rig({ y, pitch: -.30 - .15 * (i < 4 ? k : -k), head: [0, 0, .03 * k], droop: .72 * (1 - k) - .06 * k, sweep: .55 * (1 - k), tilt: .12 * (1 - k) - .08, spin: sp, wind: sp, ant: -k, blink: -.18, legs: [[.02, y > 0 ? y * .75 : 0, -.30 * k], [-.02, y > 0 ? y * .75 : 0, -.30 * k]], knee: [0, -.12 * k, 0], toe: [.25, -.7 * k, 1], mid: [[0, Math.max(0, y) * 1.1, 0], [0, Math.max(0, y) * 1.1, 0]], arms: [[.05 * k, .14 * k, 0], [-.05 * k, .14 * k, 0]] }); } },
    Attack: { d: [4, 5, 2, 2, 2, 4, 3, 4], keys: [{ blink: -.18 }, { y: -.20, pitch: -.12, head: [0, -.02, .02], blink: .25, droop: .4, sweep: .8, wind: -1, knee: [.05, .02, 0] }, { y: .34, z: .16, pitch: .20, head: [0, 0, -.06], blink: .2, droop: .05, spin: 1.2, sweep: .1, wind: .8, hp: .1, legs: [[-.06, .28, .22], [.06, .28, .22]], knee: [0, .02, .16], toe: [.1, .2, 1], mid: [[0, .4, .05], [0, .4, .05]] }, { y: .38, z: .30, pitch: .45, head: [0, -.02, -.12], blink: .2, droop: -.05, spin: 2.4, sweep: 0, wind: 2, hp: .2, legs: [[-.14, .48, .86], [.14, .48, .86]], knee: [-.04, -.12, .52], toe: [.05, .7, .7], mid: [[0, .5, .1], [0, .5, .1]] }, { y: .36, z: .38, pitch: .50, head: [0, -.02, -.12], blink: .2, droop: -.05, spin: 3.6, sweep: 0, wind: 2.6, hp: .2, legs: [[-.16, .46, 1.0], [.16, .46, 1.0]], knee: [-.04, -.14, .60], toe: [.05, .7, .7], mid: [[0, .5, .1], [0, .5, .1]] }, { y: .26, z: .30, pitch: .10, blink: 0, droop: .1, spin: 4.8, sweep: .1, wind: 2, legs: [[0, .24, .3], [0, .24, .3]], knee: [0, 0, .2], mid: [[0, .3, 0], [0, .3, 0]] }, { y: -.08, z: .16, droop: .5, sweep: .4, spin: 6.283, legs: [[0, 0, .1], [0, 0, .1]] }, { blink: -.18 }] },
    Shoot: { d: [4, 4, 2, 2, 2, 2, 3, 5], keys: [{ blink: -.18 }, { y: -.10, pitch: -.45, head: [0, .02, -.04], droop: .2, sweep: .3, blink: .2, spin: -.4 }, { y: .02, pitch: .0, droop: -.04, sweep: 0, tilt: .75, hub: [0, -.05, .16], spin: .8, blink: .1, head: [0, -.06, .06], hp: -.1 }, { y: .02, pitch: .02, droop: -.04, sweep: 0, tilt: .8, hub: [0, -.05, .18], spin: 1.85, blink: .1, head: [0, -.06, .06], hp: -.1 }, { y: .02, pitch: .02, droop: -.04, sweep: 0, tilt: .8, hub: [0, -.05, .18], spin: 2.9, blink: .1, head: [0, -.06, .06], hp: -.1 }, { y: .02, pitch: 0, droop: 0, sweep: 0, tilt: .7, hub: [0, -.04, .14], spin: 3.95, blink: 0, head: [0, -.05, .05], hp: -.1 }, { droop: .3, sweep: .2, tilt: .2, spin: 5.4 }, { blink: -.18 }] },
    Charge: { d: [3, 3, 3, 3, 3, 3], pose(u) { const a = u * 3.1416, j = Math.sin(u * 18.85) * .02; return Cast.maplop.rig({ y: -.17 + j, pitch: -.38, droop: -.04, sweep: 0, tilt: 0, spin: a, wind: -u * 2.09, blink: .3, ant: 1 + j * 10, knee: [.06, .06, 0], head: [j, -.02, .02], hp: .08, arms: [[.05, .10, -.12], [-.05, .10, -.12]] }); } },
    Hurt: { d: [2, 8], keys: [{ y: .04, z: -.08, pitch: -.60, head: [.02, .02, -.08], hp: .25, blink: -.3, droop: .2, sweep: -.1, spin: .5, arms: [[.14, .2, -.1], [-.14, .2, -.1]] }, { y: .10, z: -.18, pitch: -.80, roll: .15, head: [.04, .0, -.14], hp: .30, hr: .2, blink: .6, droop: -.2, sweep: -.2, spin: 1.1, arms: [[.24, .34, -.14], [-.24, .30, -.14]], legs: [[.08, .12, .1], [-.02, 0, 0]] }] },
    Faint: { d: [8, 9, 6, 18], keys: [{ y: -.08, blink: .5, droop: .7, hr: .1 }, { y: -.24, blink: .8, pitch: -.05, roll: .15, head: [.05, -.06, .02], hp: -.2, droop: .8, sweep: .9, bank: .2 }, { y: -.40, blink: 1.1, pitch: .05, roll: .30, head: [.14, -.18, .06], hp: -.25, hr: .3, droop: .75, sweep: 1.0, hub: [.10, -.10, 0], bank: .3, arms: [[.12, .06, .05], [-.12, .06, .05]], legs: [[.2, 0, 0], [-.2, 0, 0]], knee: [.12, -.08, 0] }, { y: -.44, blink: 1.2, pitch: .08, roll: .34, head: [.18, -.24, .08], hp: -.25, hr: .4, droop: .85, sweep: 1.0, hub: [.20, -.24, 0], bank: .4, arms: [[.16, .06, .08], [-.16, .06, .08]], legs: [[.28, 0, .05], [-.28, 0, .05]], knee: [.18, -.14, 0] }] },
  },
};
