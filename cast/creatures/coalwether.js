// Coalwether: fire, playable. A hearth-ram whose fleece is lamp wick and whose horns are burning coils.
(window.Cast = window.Cast || {}).coalwether = {
  bound: [0, .95, .1, 1.75], ink: '#170b14', rim: '#ff9a5a', rimAmt: .55,
  mats: {
    WOOL: { ramp: ['#1c1220', '#33212f', '#553744', '#80586a'] },
    RUST: { ramp: ['#3a1620', '#6b2a28', '#a4492f', '#d47a45'] },
    EMBER: { ramp: ['#b32a0c', '#ee540f', '#ff8f22', '#ffd257'], glow: 1 },
    COIL: { ramp: ['#4d1024', '#8f1f2c', '#cb3d31', '#f4794c'], gloss: .15 },
    CLAY: { ramp: ['#3b0c1f', '#6d1626', '#9e2a2b', '#c85240'] },
    ASH: { ramp: ['#77707c', '#a9a2a6', '#d8d2cc', '#fffaf0'] },
    FACE: { ramp: ['#7d5a58', '#b8937c', '#e6cda8', '#fff2d2'] },
    MASK: { ramp: ['#2b1a26', '#4a2f38', '#6e4a4c', '#916863'] },
    NOSE: { ramp: ['#1a0f18', '#2f1e29', '#57404a', '#9a8188'], gloss: .5 },
    HOOF: { ramp: ['#120b13', '#241823', '#40303c', '#6c5863'], gloss: .35 },
    EYE: { ramp: ['#e07a12', '#ffb52b', '#ffd95e', '#fff3b8'], glow: .8, gloss: .6, weight: 2 },
    PUPIL: { ramp: ['#160a12', '#160a12', '#24121c', '#3a2230'], gloss: 1, weight: 4 },
    SHINE: { ramp: ['#fff6e0', '#fffdf5', '#ffffff', '#ffffff'], glow: 1, weight: 3 },
  },
  glsl: `
void lock(vec3 s,vec3 a,vec3 e,float r1,float r2,float id,float k){float h=along(s,a,e);vec3 c=a+(e-a)*h;float an=atan(s.x-c.x+s.y-c.y,s.z-c.z);
 float r=mix(r1,r2,h*h)*(1.+.10*sin(h*3.1));float d=length(s-c)-r+.013*sin(h*17.+an*2.+id)*(1.-h*.6);blend(d*.82,WOOL,vec3(h,id,3.),k);}
void creature(vec3 p){
 vec3 b=p-J[0];b.yz*=rot(P[0]);b.xy*=rot(P[1]);
 add(ell(b-vec3(0,.03,.14),vec3(.47,.46,.52)),WOOL,vec3(0));blend(ell(b-vec3(0,-.02,-.34),vec3(.40,.40,.42)),WOOL,vec3(0),.2);
 vec3 s=vec3(abs(b.x),b.yz);float side=b.x>0.?1.:-1.;
 for(int t=0;t<3;t++){float ft=float(t);float n=t==1?6.:5.;float th=1.22-ft*.60;
  for(float i=0.;i<n;i++){float u=(i-(n-1.)*.5)/(n*.5);float z=u*.72;float tp=sqrt(max(1.-u*u*.62,0.))*(1.+.10*u);
   vec3 a=vec3(cos(th)*.45*tp,sin(th)*.42*tp+.03*u,z);
   float ln=.40+.13*ft+.05*sin(i*2.3+ft*4.);float sw=P[4]*(1.+.3*sin(i*1.9+ft));
   vec3 e=a+vec3(.20-.05*ft+sw*.10*side,-ln,u*.18-P[5]*.18);
   lock(s,a,e,.138,.030,i+ft*7.,.035);}}
 for(float i=0.;i<3.;i++){vec3 a=vec3(.05+.15*i,.12-.04*i,.60-.07*i*i*.8);lock(s,a,a+vec3(.05*i,-.54+.05*i,.13-P[5]*.12),.14,.028,20.+i,.035);
  a=vec3(.04+.16*i,.18-.05*i,-.60+.06*i*i*.7);lock(s,a,a+vec3(.05*i,-.52+.04*i,-.24-P[5]*.18),.13,.028,30.+i,.035);}
 for(int i=0;i<4;i++){add(cap(p,J[2+i],J[6+i],.13,.085),MASK,vec3(0,1,0));blend(cap(p,J[6+i],J[10+i]+vec3(0,.06,0),.078,.062),MASK,vec3(along(p,J[6+i],J[10+i]),2,0),.04);
  vec3 h=p-J[10+i];h.yz*=rot(J[14+i].x);float hf=max(cap(h,vec3(0,.05,-.01),vec3(0,-.10,.045),.085,.135),-(h.y+.095));hf=max(hf,-(length(vec2(h.x,(h.z-.17)*.5))-.028));add(hf,HOOF,h);
  blend(ell(h-vec3(0,.085,-.01),vec3(.105,.045,.10)),WOOL,vec3(0),.02);}
 add(cap(p,J[0]+vec3(0,.12,.40),J[1]+vec3(0,-.02,-.10),.28,.23),WOOL,vec3(0));
 vec3 q=p-J[1];q.xz*=rot(P[3]);q.yz*=rot(P[2]);q.xy*=rot(P[6]);q/=1.18;vec3 m=vec3(abs(q.x),q.yz);
 Hit keep=H;H=Hit(ell(q,vec3(.235,.225,.24)),FACE,q);
 blend(cap(q,vec3(0,.04,.12),vec3(0,-.19,.42),.170,.098),FACE,q,.10);
 blend(ell(m-vec3(.062,-.215,.42),vec3(.072,.070,.085)),FACE,q,.05);
 blend(ell(q-vec3(0,-.300,.37),vec3(.075,.05,.09)),MASK,q,.03);
 
 H.d*=1.18;if(keep.d<H.d)H=keep;
 add(ell(q-vec3(0,-.165,.512),vec3(.070,.045,.040))*1.18,NOSE,q);
 vec3 e=m-vec3(.138,.030,.205);vec3 eo=into(e,vec3(.50,.02,.86),vec3(0,1,0));
 add(ell(eo,vec3(.105,.100,.055))*1.18,EYE,eo);
 float lid=max(ell(eo,vec3(.117,.112,.068)),-(eo.y-.048+P[7]*.14-eo.x*.50));add(lid*1.18,FACE,vec3(9.));
 add(cap(m,vec3(.060,.098,.268),vec3(.215,.165,.150),.034,.046)*1.18,WOOL,vec3(0));
 vec3 r=m-vec3(.24,-.03,-.03);r.y+=r.x*r.x*1.2;add(ell(r-vec3(.13,-.02,.03),vec3(.16,.045,.075)),MASK,q);
 add(ell(q-vec3(0,.18,-.05),vec3(.20,.13,.19))*1.18,WOOL,vec3(0));
 lock(q,vec3(.0,.27,.05),vec3(.02,.13,.30),.085,.025,40.,.02);lock(m,vec3(.11,.26,.0),vec3(.12,.20,.20),.07,.022,41.,.02);
 vec3 cq=into(m-vec3(.31,.30,-.27),vec3(.90,.10,.40),vec3(0,1,0));cq.x=-cq.x;
 float R=length(cq.xy),an=atan(cq.y,cq.x)/6.28318,sp=.140,Um=P[8];
 float u=floor(R/sp-an+.5)+an;if(u>Um)u-=1.;if(u<.45)u+=1.;
 float cone=.24*(1.-u/3.5);float dc=length(vec2(R-u*sp,cq.z-cone))-.057;
 float ea=Um*6.28318;vec3 end=vec3(cos(ea)*Um*sp,sin(ea)*Um*sp,.24*(1.-Um/3.5));float de=length(cq-end)-.062;
 add(dc*1.05,COIL,vec3(max(Um-u,0.),u,1.));add(de*1.05,EMBER,vec3(0));
 add(cap(cq,vec3(0,0,-.10),vec3(0,0,.18),.075,.06),CLAY,vec3(0));add(ell(cq-vec3(0,0,.215),vec3(.128,.128,.070)),HOOF,vec3(0));add(sph(cq-vec3(0,0,.275),.036),RUST,vec3(0));
}
float paint(float m,vec3 q){
 if(m==WOOL&&q.z==3.){float w=.045*sin(q.y*5.3)+.03*sin(q.y*2.1);float t=(q.x-.66-w)/(.34-w);if(t>0.){gB=mix(-.62,.40,t*t*(1.6-.6*t));return EMBER;}return q.x>.53+w?RUST:WOOL;}
 if(m==COIL&&q.z==1.){return q.x<.03?EMBER:q.x<.09?ASH:fract(q.y*7.)<.14?CLAY:COIL;}
 if(m==FACE&&q.x<8.){return q.y<-.245&&q.z>.30?MASK:FACE;}
 if(m==MASK&&q.y==2.){float a=q.x;return a>.40&&a<.50?RUST:MASK;}
 if(m==NOSE){vec2 n=vec2(abs(q.x)-.034,q.y+.160);return length(n*vec2(1.,1.4))<.016?PUPIL:NOSE;}
 if(m==EYE){vec2 c=q.xy-vec2(-.010,-.018);if(length(q.xy-vec2(-.040,.008))<.018)return SHINE;float bx=max(abs(c.x)-.026,0.);if(bx*bx+c.y*c.y<.00075)return PUPIL;gB=-.25+3.*(-q.y);return EYE;}
 return m;}
`,
  /** Joints from a loose description of the stance. */
  rig(o = {}) {
    const d = { x: 0, y: 0, z: 0, pitch: 0, roll: 0, head: [0, 1.12, .84], hp: 0, hy: 0, hr: 0, sway: 0, drag: 0, blink: 0, coil: 3.28, feet: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], ...o };
    const B = [d.x, .93 + d.y, d.z], J = []; J[0] = B; J[1] = [d.x + d.head[0], d.head[1] + d.y, d.head[2] + d.z];
    [[.25, .43], [-.25, .43], [.25, -.43], [-.25, -.43]].forEach(([x, z], i) => {
      const f = d.feet[i], top = [d.x + x, .74 + d.y + z * Math.sin(d.pitch), d.z + z], foot = [x * 1.06 + f[0], .10 + f[1], z + .02 + f[2]], back = i > 1 ? -.10 : .06 + Math.max(0, f[1]) * .5;
      J[2 + i] = top; J[10 + i] = foot; J[14 + i] = [f[3] || 0, 0, 0]; J[6 + i] = [(top[0] + foot[0]) / 2, (top[1] + foot[1]) / 2, (top[2] + foot[2]) / 2 + back];
    });
    return { J, P: [d.pitch, d.roll, d.hp, d.hy, d.sway, d.drag, d.hr, d.blink, d.coil] };
  },
  hero() { return this.rig({ pitch: .05, hp: .10, hy: .22, head: [.05, 1.07, .92], feet: [[.02, .26, .24, .7], [-.03, 0, .02], [.03, 0, .10], [-.03, 0, -.14]], sway: .3 }); },
  sprite: { ppu: 21, box: 104, head: [0, 1.12, 1.0, .52, '#e2683a'] },
  anims: {
    Idle: { d: [16, 9, 9, 16, 9, 9], pose(u) { const s = Math.sin(u * 6.283); return Cast.coalwether.rig({ y: -.015 + .022 * s, hp: .04 * s, sway: .25 * Math.sin(u * 6.283 - .8), head: [0, 1.11 + .012 * s, .90] }); } },
    Walk: { d: [4, 4, 4, 4, 4, 4, 4, 4], pose(u) { const f = p => { const a = (u + p) * 6.283; return [0, Math.max(0, Math.sin(a)) * .15, Math.cos(a) * -.19, Math.max(0, Math.sin(a)) * .6]; }, b = Math.abs(Math.sin(u * 6.283)); return Cast.coalwether.rig({ y: .035 * b, roll: .05 * Math.sin(u * 6.283), sway: .7 * Math.sin(u * 6.283 - .6), drag: .35, hp: -.06 + .06 * b, head: [0, 1.09, .92], feet: [f(0), f(.5), f(.5), f(0)] }); } },
    Attack: { d: [4, 3, 5, 2, 2, 5, 3, 3, 4], keys: [{}, { z: -.14, y: -.03, hp: .20, pitch: .07 }, { z: -.28, y: -.07, hp: .30, pitch: .13, drag: -.4 }, { z: .15, y: .05, hp: -.55, pitch: -.06, drag: .9, head: [0, 1.00, 1.00] }, { z: .46, y: .03, hp: -.95, pitch: -.14, drag: 1.3, head: [0, .92, 1.04] }, { z: .50, y: -.02, hp: -.85, pitch: -.12, drag: .1, sway: .5, head: [0, .92, 1.02] }, { z: .32, y: 0, hp: -.45, drag: -.4 }, { z: .14, hp: -.15 }, { z: .04 }], feet: 1 },
    Shoot: { d: [6, 5, 3, 3, 3, 3, 4, 6], keys: [{}, { y: .03, hp: .30, pitch: .05, head: [0, 1.17, .84], sway: .5 }, { y: -.05, hp: -.25, sway: 2.4, hr: .18, roll: .10 }, { y: -.05, hp: -.25, sway: -2.2, hr: -.18, roll: -.10 }, { y: -.05, hp: -.25, sway: 2.2, hr: .16, roll: .09 }, { y: -.04, hp: -.20, sway: -1.6, hr: -.12, roll: -.06 }, { y: -.02, sway: .8 }, {}] },
    Charge: { d: [4, 4, 4, 4, 4, 4], pose(u) { const a = u * 6.283, k = Math.max(0, Math.sin(a)); return Cast.coalwether.rig({ y: -.05 + .01 * Math.sin(a * 3), z: -.05, hp: -.34, head: [0, 1.00, .95], sway: .3 * Math.sin(a * 2), feet: [[0, k * .20, .16 * Math.cos(a), k * .8], [0, 0, .03], [.02, 0, -.08], [-.02, 0, -.08]] }); } },
    Hurt: { d: [2, 8], keys: [{ z: -.10, y: .04, hp: .35, pitch: .10, blink: .7, sway: -1, drag: -.9 }, { z: -.22, y: .02, hp: .50, pitch: .15, blink: .9, sway: -1.4, drag: -1.3 }] },
    Faint: { d: [8, 10, 6, 14], keys: [{ y: -.05, hp: .2, blink: .4 }, { y: -.18, hp: -.2, blink: .8, roll: .12, head: [.04, 1.0, .9] }, { y: -.36, hp: -.45, blink: 1, roll: .2, head: [.08, .92, .92], sway: 1.6 }, { y: -.40, hp: -.35, blink: 1, roll: .22, hr: .3, head: [.12, .82, .94], sway: 1.2 }], splay: .5 },
  },
};
