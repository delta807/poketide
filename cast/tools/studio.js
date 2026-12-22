// Browser side of the cast renderer: ray-marches a creature's distance field (creatures/*.js)
// and returns either a shaded picture or a grid of palette indices for pixel-art sprites.
window.Studio = (() => {
  const VS = `#version 300 es
void main(){vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0.,1.);}`;

  const HEAD = `#version 300 es
precision highp float; precision highp int;
uniform vec3 J[64]; uniform float P[32]; uniform vec3 ramp[160]; uniform vec4 matp[40];
uniform vec3 ro,cf,cr,cu,L; uniform float persp,halfH,yaw,farD; uniform vec2 res,off; uniform vec4 bound; uniform int mode;
float gB=0.;struct Hit{float d;float m;vec3 q;}; Hit H;
void add(float d,float m,vec3 q){if(d<H.d)H=Hit(d,m,q);}
void blend(float d,float m,vec3 q,float k){float h=max(k-abs(H.d-d),0.)/k;float n=min(H.d,d)-h*h*k*.25;if(d<H.d){H.m=m;H.q=q;}H.d=n;}
void carve(float d,float m,vec3 q,float k){float h=max(k-abs(H.d+d),0.)/k;float n=max(H.d,-d)+h*h*k*.25;if(-d>H.d){H.m=m;H.q=q;}H.d=n;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float ell(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/max(b,1e-5);}
float sph(vec3 p,float r){return length(p)-r;}
float cap(vec3 p,vec3 a,vec3 b,float r1,float r2){vec3 e=b-a;float h=clamp(dot(p-a,e)/dot(e,e),0.,1.);return length(p-a-e*h)-mix(r1,r2,h);}
float along(vec3 p,vec3 a,vec3 b){vec3 e=b-a;return clamp(dot(p-a,e)/dot(e,e),0.,1.);}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float hash(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
// Rotate a point into a frame whose +z axis is f, with u as the rough up.
vec3 into(vec3 p,vec3 f,vec3 u){vec3 z=normalize(f),x=normalize(cross(u,z)),y=cross(z,x);return vec3(dot(p,x),dot(p,y),dot(p,z));}
`;

  const TAIL = `
float map(vec3 w){vec3 p=w;float c=cos(yaw),s=sin(yaw);p.xz=vec2(c*w.x-s*w.z,s*w.x+c*w.z);
 float bd=length(p-bound.xyz)-bound.w;if(bd>.6){H=Hit(bd,0.,p);return bd;}
 H=Hit(1e3,0.,p);creature(p);return H.d;}
vec3 nrm(vec3 p,float e){vec2 k=vec2(1,-1);return normalize(k.xyy*map(p+k.xyy*e)+k.yyx*map(p+k.yyx*e)+k.yxy*map(p+k.yxy*e)+k.xxx*map(p+k.xxx*e));}
float shadow(vec3 p,vec3 l){float r=1.,t=.05;for(int i=0;i<64;i++){float h=map(p+l*t);r=min(r,7.*h/t);t+=clamp(h*.6,.02,.2);if(r<.01||t>5.)break;}return clamp(r,0.,1.);}
float occ(vec3 p,vec3 n){float o=0.,s=1.;for(int i=0;i<5;i++){float h=.02+.09*float(i);o+=(h-map(p+n*h))*s;s*=.72;}return clamp(1.-1.5*o,0.,1.);}
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
vec3 R4(float m,float t){int b=int(m+.5)*4;t=clamp(t,0.,.999)*3.;int i=int(t);float f=fract(t);return mix(ramp[b+i],ramp[b+i+1],smoothstep(.32,.68,f));}
void main(){
 vec2 uv=(gl_FragCoord.xy+off)/res*2.-1.;uv.x*=res.x/res.y;
 vec3 o,d;if(persp>0.){o=ro;d=normalize(cf+persp*(uv.x*cr+uv.y*cu));}else{o=ro+halfH*(uv.x*cr+uv.y*cu);d=cf;}
 float t=0.,h;bool hit=false;
 for(int i=0;i<130;i++){h=map(o+d*t);if(h<.0012+t*.00012){hit=true;break;}t+=h*.82;if(t>farD)break;}
 if(!hit&&h<.006&&t<farD)hit=true;
 vec3 lw=normalize(L.x*cr+L.y*cu-L.z*cf);
 if(!hit){
  o0=vec4(0);o1=vec4(0,0,0,1e3);
  return;}
 vec3 p=o+d*t;map(p);gB=0.;float m=paint(H.m,H.q);vec3 n=nrm(p,mode==0?.012:.002+t*.0002);
 vec4 mp=matp[int(m+.5)]; // x glow, y gloss, z wrap, w ink
 float df=dot(n,lw);
 if(mode==0){float a=occ(p,n);float v=df*.62+.38;v=v*mix(.55,1.,a)+.1*n.y;v+=gB;float tone=v>.86?3.:v>.52?2.:v>.24?1.:0.;if(mp.x>0.)tone=clamp(floor(2.2+gB*3.),0.,3.);
  o0=vec4((m*4.+tone)/255.,0,0,1);o1=vec4(n,t);return;}
 float a=occ(p,n),sh=df>0.?shadow(p+n*.01,lw):1.;
 float v=(df*mix(.35,1.,sh))*.55+.45;v*=mix(.45,1.,a);v+=.10*n.y;v+=(noise(H.q*26.)-.5)*.05;
 vec3 c=R4(m,mix(v,.34+.5*v,mp.x)+gB);
 vec3 hv=normalize(lw-d);float sp=pow(max(dot(n,hv),0.),mix(18.,90.,mp.y))*mp.y*sh;c+=smoothstep(.25,.6,sp)*mp.y*vec3(1.,.97,.9)*.75;
 float fr=pow(1.-max(dot(n,-d),0.),3.);vec3 bl=normalize(-lw+vec3(0,.9,0)-cf*-.2);c+=fr*smoothstep(-.1,.7,dot(n,bl)+.35)*rimc()*(1.-mp.x)*mix(.5,1.,a);
 o0=vec4(clamp(c,0.,1.),1);o1=vec4(n,t);if(mp.x>0.)o1.xyz*=1.;o0.a=1.;
 o1.x=m;}
`;

  const INK = `#version 300 es
precision highp float;uniform sampler2D A,B;uniform vec2 off;uniform float w,gap;uniform vec3 ink;out vec4 o;
void main(){ivec2 q=ivec2(gl_FragCoord.xy);vec4 c=texelFetch(A,q,0),b=texelFetch(B,q,0);ivec2 S=textureSize(A,0)-1;
 float e=0.;bool cr=b.w<900.&&b.z>-1.5&&c.a>.99;
 for(int i=0;i<16;i++){float an=float(i)*.3927;vec2 dr=vec2(cos(an),sin(an));
  for(int k=1;k<=2;k++){float rr=w*(k==1?.5:1.);ivec2 r=clamp(q+ivec2(round(dr*rr)),ivec2(0),S);vec4 cc=texelFetch(A,r,0),bb=texelFetch(B,r,0);bool c2=cc.a>.99;
   if(cr!=c2)e=max(e,1.);
   else if(cr){float dz=b.w-bb.w;if(dz>gap)e=max(e,k==1?.9:.55*step(gap*2.,dz)+.0);else if(abs(b.x-bb.x)>.5&&k==1&&rr<=w*.5)e=max(e,.0);}}}
 vec3 col=c.rgb;float a=c.a;
 if(e>0.){vec3 base=cr?c.rgb:ink;vec3 k=mix(ink,base*.25,cr?.35:0.);col=mix(col,k,e);a=max(a,e);}
 o=vec4(col*a,a);}`;

  let gl, cv, prog, ink, cur;
  function sh(t, s) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
  function link(v, f) { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; }
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

  function load(c) {
    if (!gl) { cv = document.createElement('canvas'); gl = cv.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false }); gl.getExtension('EXT_color_buffer_float'); gl.bindVertexArray(gl.createVertexArray()); ink = link(VS, INK); }
    cur = c; const rc = hex(c.rim || '#88aaff').map(v => (v).toFixed(3));
    prog = link(VS, HEAD + `vec3 rimc(){return vec3(${rc})*${(c.rimAmt ?? .7).toFixed(2)};}\n` + Object.keys(c.mats).map((k, i) => `const float ${k}=${i}.;`).join('\n') + '\n' + c.glsl + TAIL);
  }
  const U = n => gl.getUniformLocation(prog, n);
  function target(w, h) {
    const mk = (i, f, a, b) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); return t; };
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); const a = mk(0, gl.RGBA8), b = mk(1, gl.RGBA32F); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); return { f, a, b, w, h };
  }
  function drop(t) { gl.deleteTexture(t.a); gl.deleteTexture(t.b); gl.deleteFramebuffer(t.f); }
  function uniforms(pose, cam, w, h, mode) {
    gl.useProgram(prog);
    const j = new Float32Array(192); (pose.J || []).forEach((v, i) => j.set(v, i * 3)); gl.uniform3fv(U('J[0]'), j);
    const p = new Float32Array(32); p.set(pose.P || []); gl.uniform1fv(U('P[0]'), p);
    const r = new Float32Array(480), mp = new Float32Array(160);
    Object.values(cur.mats).forEach((m, i) => { m.ramp.forEach((c, k) => r.set(hex(c), (i * 4 + k) * 3)); mp.set([m.glow || 0, m.gloss || 0, 0, 0], i * 4); });
    gl.uniform3fv(U('ramp[0]'), r); gl.uniform4fv(U('matp[0]'), mp);
    const pi = cam.pitch * Math.PI / 180, ya = (cam.orbit || 0) * Math.PI / 180, D = cam.dist || 8, T = cam.target;
    const f = [-Math.sin(ya) * Math.cos(pi), -Math.sin(pi), -Math.cos(ya) * Math.cos(pi)];
    const rt = [Math.cos(ya), 0, -Math.sin(ya)], up = [rt[1] * f[2] - rt[2] * f[1], rt[2] * f[0] - rt[0] * f[2], rt[0] * f[1] - rt[1] * f[0]];
    gl.uniform3f(U('ro'), T[0] - f[0] * D, T[1] - f[1] * D, T[2] - f[2] * D); gl.uniform3fv(U('cf'), f); gl.uniform3fv(U('cr'), rt); gl.uniform3fv(U('cu'), up);
    const l = cam.light || [-.55, .75, .6], ln = Math.hypot(...l); gl.uniform3f(U('L'), l[0] / ln, l[1] / ln, l[2] / ln);
    gl.uniform1f(U('persp'), cam.fov ? Math.tan(cam.fov * Math.PI / 360) : 0); gl.uniform1f(U('halfH'), cam.halfH || 1);
    gl.uniform1f(U('yaw'), cam.yaw || 0); gl.uniform1f(U('farD'), D + (cam.far || 5));
    gl.uniform2f(U('res'), w, h); gl.uniform2f(U('off'), 0, 0); gl.uniform4fv(U('bound'), pose.bound || cur.bound); gl.uniform1i(U('mode'), mode);
  }

  /** Shaded picture with ink lines. Returns a transparent PNG data URL of w x h. */
  function picture(pose, cam, w, h, ss = 2, line = 2.2) {
    const W = w * ss, Hh = h * ss, t = target(W, Hh); uniforms(pose, cam, W, Hh, 1);
    gl.viewport(0, 0, W, Hh); gl.enable(gl.SCISSOR_TEST);
    const T = 256; for (let y = 0; y < Hh; y += T) for (let x = 0; x < W; x += T) { gl.scissor(x, y, T, T); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); }
    gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); cv.width = W; cv.height = Hh; gl.viewport(0, 0, W, Hh); gl.useProgram(ink);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.a); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t.b); gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(gl.getUniformLocation(ink, 'A'), 0); gl.uniform1i(gl.getUniformLocation(ink, 'B'), 1); gl.uniform1f(gl.getUniformLocation(ink, 'w'), line * ss); gl.uniform1f(gl.getUniformLocation(ink, 'gap'), cam.gap || .09); gl.uniform3fv(gl.getUniformLocation(ink, 'ink'), hex(cur.ink));
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); drop(t);
    const o = document.createElement('canvas'); o.width = w; o.height = h; const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, 0, w, h); return o.toDataURL('image/png');
  }

  /** One sprite frame: Uint8 palette index per pixel, 255 = clear, 254 = ink line. */
  function sprite(pose, cam, w, h, ss = 4) {
    const W = w * ss, Hh = h * ss; if (!sprite.t || sprite.t.w !== W || sprite.t.h !== Hh) { if (sprite.t) drop(sprite.t); sprite.t = target(W, Hh); }
    const t = sprite.t; gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); uniforms(pose, cam, W, Hh, 0); gl.viewport(0, 0, W, Hh); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const a = new Uint8Array(W * Hh * 4), b = new Float32Array(W * Hh * 4);
    gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, W, Hh, gl.RGBA, gl.UNSIGNED_BYTE, a); gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.readPixels(0, 0, W, Hh, gl.RGBA, gl.FLOAT, b);
    const px = new Uint8Array(w * h).fill(255), z = new Float32Array(w * h).fill(1e3), wt = Object.values(cur.mats).map(m => m.weight || 1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = {}; let cov = 0, zs = 0;
      for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) { const k = ((h - 1 - y) * ss + j) * W + x * ss + i; if (a[k * 4 + 3] > 128) { cov++; zs += b[k * 4 + 3]; const id = a[k * 4]; n[id] = (n[id] || 0) + wt[id >> 2]; } }
      if (cov < ss * ss * .42) continue; let best = 0, bi = 0; for (const k in n) if (n[k] > best) { best = n[k]; bi = +k; } px[y * w + x] = bi; z[y * w + x] = zs / cov;
    }
    const out = px.slice(), gap = cam.gap || .28;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = y * w + x, N = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      if (px[k] === 255) { if (N.some(([i, j]) => { const X = x + i, Y = y + j; return X >= 0 && Y >= 0 && X < w && Y < h && px[Y * w + X] !== 255; })) out[k] = 254; }
      else if (N.some(([i, j]) => { const X = x + i, Y = y + j; return X >= 0 && Y >= 0 && X < w && Y < h && px[Y * w + X] !== 255 && z[k] - z[Y * w + X] > gap; })) out[k] = (px[k] >> 2) * 4 + Math.max(0, (px[k] & 3) - 2);
    }
    return out;
  }
  return { load, picture, sprite, get cur() { return cur; } };
})();
