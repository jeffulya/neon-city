// The mushroom forest: the same endless grid, grown instead of built. Stalks to swing from and run up, soft caps that throw you back into the air.
import { THREE, V, G, clamp } from './util.js';
import { LIGHT } from './body.js';
import { PITCH } from './city.js';
import { HASH, FOG } from './glsl.js';

// Caps are round on top, so the ground under your feet follows the curve.
export function topAt(b, x, z) { const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, R = (b.x1 - b.x0) / 2, q = Math.min(1, ((x - cx) ** 2 + (z - cz) ** 2) / (R * R)); return b.y1 - b.dome * q; }

export function plantGrove(ct, r) {
  const n = ct.n, mid = (n - 1) / 2; ct.heights = [];
  const rod = (x, z, w, y0, y1, kind = 0) => { const b = { rad: w, x0: x - w, x1: x + w, z0: z - w, z1: z + w, y0, y1, kind, seed: r() * 97, mix: r() }; ct.boxes.push(b); ct.maxH = Math.max(ct.maxH, y1); return b; };
  // cap: R wide, D tall over the curve, t thick at the lip
  const cap = (x, z, R, top, D, t, soft = 1) => { const b = rod(x, z, R, top - D - t, top, 7); b.dome = D; b.soft = soft; return b; };
  const shroom = (x, z, w, h, R, D) => { rod(x, z, w, 0, h - D * 0.5); cap(x, z, R, h, D, 1.1 + R * 0.05); };
  const puff = (x, z, R) => { const b = rod(x, z, R, 0, R * 1.35, 8); b.dome = R * 0.95; b.soft = 1.25; };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = ct.bx(i), z = ct.bx(j), c = Math.max(Math.abs(i - mid), Math.abs(j - mid)), down = 0.5 + 0.28 * Math.cos((i - mid) / n * 6.283) + 0.22 * Math.cos((j - mid) / n * 12.566 + 1); let top = 0;
    if (ct.arena && c < ct.arena) { ct.heights[i * n + j] = 0; continue; }
    const q = r();
    if (q < 0.1) { for (let k = 0; k < 4; k++) puff(x + r.range(-14, 14), z + r.range(-14, 14), r.range(2.6, 5)); shroom(x + r.range(-5, 5), z + r.range(-5, 5), 1.5, r.range(12, 20), r.range(6, 8), 3); top = 8; }
    else if (q < 0.36) { // a giant, with shelves growing out of the stalk
      const h = r.range(52, 92) + down * 34, w = r.range(5, 7.4), R = r.range(17, 21.5); shroom(x, z, w, h, R, R * 0.36); let a = r() * 6.283; for (let y = r.range(14, 20); y < h - 20; y += r.range(11, 18)) { a += r.range(1.4, 2.8); const S = r.range(4, 6.5); cap(x + Math.cos(a) * (w + S * 0.45), z + Math.sin(a) * (w + S * 0.45), S, y, S * 0.24, 0.9); } top = h; if (r() < 0.6) { const b = r() * 6.283; shroom(x + Math.cos(b) * 15.5, z + Math.sin(b) * 15.5, 1.5, r.range(11, 20), r.range(4, 5), 2); }
    } else if (q < 0.54) { // two that lean on the same roots
      const v = r() < 0.5 ? 1 : 0; for (const s of [-1, 1]) { const h = r.range(28, 64) + down * 26, R = r.range(10.5, 13); shroom(x + s * 11 * v, z + s * 11 * (1 - v), r.range(2.8, 4), h, R, R * 0.4); top = Math.max(top, h); }
      if (r() < 0.5) puff(x + 12 * (1 - v), z + 12 * v, 3.4);
    } else if (q < 0.76) { // a family of small ones, stepped like stairs
      const h0 = r.range(12, 20) + down * 8, a0 = r() * 6.283, m = 5; for (let k = 0; k < m; k++) { const a = a0 + (k / m) * 6.283, h = h0 + k * r.range(5, 8.5), R = r.range(5.8, 8); shroom(x + Math.cos(a) * 12.5, z + Math.sin(a) * 12.5, r.range(1.4, 2.2), h, R, R * 0.42); top = Math.max(top, h); }
    } else { // an ancient trunk, big enough to run around, with a moss top
      const h = r.range(36, 78) + down * 34, w = r.range(10, 14.5); rod(x, z, w, 0, h, 0).mix = 1; let a = r() * 6.283; for (let y = 12; y < h - 6; y += r.range(9, 15)) { a += r.range(1.2, 2.6); const S = r.range(4.5, 7); cap(x + Math.cos(a) * (w + S * 0.4), z + Math.sin(a) * (w + S * 0.4), S, y, S * 0.22, 1); } if (r() < 0.7) { const R = r.range(5, 7.5); rod(x, z, 1.8, h, h + 11, 0); cap(x, z, R, h + 13, R * 0.42, 1.2); } top = h;
    }
    ct.heights[i * n + j] = top;
  }
  // Giants on the horizon. They keep their distance.
  for (let k = 0; k < 64; k++) { const a = (k / 64) * 6.283 + r.range(-0.04, 0.04), D = 470 + r.range(0, 220), x = Math.cos(a) * D, z = Math.sin(a) * D, h = r.range(70, 210), w = h * r.range(0.05, 0.08), R = h * r.range(0.22, 0.34), F = (o) => { Object.assign(o, { far: 1, seed: r() * 97, mix: r() }); ct.deco.push(o); }; F({ kind: 0, rad: w, x0: x - w, x1: x + w, z0: z - w, z1: z + w, y0: 0, y1: h - R * 0.2 }); F({ kind: 7, rad: R, x0: x - R, x1: x + R, z0: z - R, z1: z + R, y0: h - R * 0.5, y1: h, dome: R * 0.42 }); }
}

// A surface spun around an axis. aV says where along its outline each ring sits.
function spun(seg, vs, flip) { const P = [], I = [], w = seg + 1; for (const v of vs) for (let i = 0; i <= seg; i++) P.push((i / seg) * Math.PI * 2, v, 0); for (let r = 0; r < vs.length - 1; r++) for (let i = 0; i < seg; i++) { const a = r * w + i, b = a + w; flip ? I.push(a, a + 1, b, a + 1, b + 1, b) : I.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; }

const HEAD = 'attribute vec3 aPos,aSize;attribute vec4 aInfo;uniform vec3 uCam;uniform float uW,uTime;uniform vec4 uHop;varying vec3 vN,vW;varying vec4 vU;flat varying vec4 vI;flat varying vec3 vS;vec2 home(vec2 ct){return aInfo.w<0.?uCam.xz:uW*floor((uCam.xz-ct)/uW+.5);}';
const FRAG = `precision highp float;varying vec3 vN,vW;varying vec4 vU;flat varying vec4 vI;flat varying vec3 vS;uniform vec3 uBase,uRoof,uTrimA,uTrimB,uWinA,uWinB;uniform float uTime,uDay;${LIGHT}${HASH}${FOG}
  vec3 hue(float s){float k=fract(s*3.71)*4.;return k<1.?uTrimA:k<2.?uTrimB:k<3.?uWinA:uWinB;}`;

export function drawGrove(city, U) {
  const grp = city.group = new THREE.Group(); U.uHop = { value: new THREE.Vector4(0, 0, -99, 0) }; city.cars = null; city.traffic = [];
  city.hop = (b, p, k) => U.uHop.value.set((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, G.time % 3600, k);
  const put = (list, geo, mat, lod) => { const N = list.length, P = new Float32Array(N * 3), S = new Float32Array(N * 3), I = new Float32Array(N * 4); geo.list = list; for (const [k, A, n] of [['aPos', P, 3], ['aSize', S, 3], ['aInfo', I, 4]]) geo.setAttribute(k, new THREE.InstancedBufferAttribute(A, n)); geo.instanceCount = N; geo.lod = lod; const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; grp.add(m); (city.geos ||= []).push(geo); };
  const all = city.boxes.concat(city.deco), mk = (v, f) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: v, fragmentShader: f });
  // Stalks and trunks: flared at the root, ribbed, lit from above by the cap's own glow.
  const stalk = mk(`${HEAD}void main(){float R=aSize.x*.5,H=aSize.y,v=position.y,a=position.x;float tk=step(.999,aInfo.y);float y=v>1.?H:v*H;float fl=1.+(tk>.5?.10:.34)*exp(-y/(R*1.1))*step(aPos.y,.5);float rib=1.+(.035+.05*tk)*sin(a*(tk>.5?9.:7.)+aInfo.x+sin(y*.12+aInfo.x)*1.4);float r=R*fl*rib*(v>1.?.001:1.);vec2 d=vec2(cos(a),sin(a));vec2 ct=aPos.xz+R;
    vN=v>1.?vec3(0.,1.,0.):normalize(vec3(d.x,.12*exp(-y/R),d.y));vU=vec4(a*R,y,H,a);vI=aInfo;vS=aSize;vW=vec3(ct.x+d.x*r,aPos.y+y,ct.y+d.y*r);vW.xz+=home(ct);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
  `${FRAG}void main(){vec3 N=normalize(vN),E=normalize(uCam-vW);float tk=step(.999,vI.y),ns=1.-uDay;vec3 g=hue(vI.x);float px=max(fwidth(vU.x),fwidth(vU.y));float near=clamp(1.4-px*1.2,0.,1.);float R=vS.x*.5;
    float fib=n2(vec2(vU.x*2.6,vU.y*.16)+vI.x)*.6+n2(vec2(vU.x*7.,vU.y*.5))*.4*near;float ring=smoothstep(.0,.12,abs(fract(vU.y/7.+n2(vec2(vU.x*.3,vI.x))*.5)-.5)-.02);
    vec3 a=mix(mix(vec3(.62,.55,.5),uBase*1.3,.4),vec3(.2,.15,.13)*1.2,tk)*(.55+.6*fib)*(.8+.2*ring);float moss=smoothstep(.45,.7,n2(vec2(vU.x*.25,vU.y*.1)+vI.x*2.))*smoothstep(30.,3.,vU.y)+tk*step(.9,N.y);a=mix(a,vec3(.1,.24,.1)*(.6+.8*fib),clamp(moss,0.,1.)*.8);
    vec3 T=normalize(vec3(-N.z,0.,N.x)+1e-4);float dx=(n2(vec2(vU.x*2.6+.12,vU.y*.16)+vI.x)-n2(vec2(vU.x*2.6-.12,vU.y*.16)+vI.x));vec3 Nw=normalize(N-T*dx*1.6*near);
    vec3 c=lit(a,Nw,E,.22,0.);c+=(a*2.2+.03)*pts(vW,Nw);c*=mix(1.,shade(vW+N*.1),.8);
    float up=vU.z-vU.y;c+=a*g*ns*(1.-tk)*(1.5*exp(-up/9.)+.2);// light falling from the gills
    vec2 q=vec2(vU.x*.55,vU.y*.42)+vec2(0.,h1(floor(vU.x*.55)+vI.x)*5.);vec2 ip=floor(q);float h=h2(ip+floor(vI.x*7.));vec2 o=fract(q)-.5-.5*(vec2(h,fract(h*31.))-.5);float dd=length(o*vec2(1.,1.35));float br=.55+.45*sin(uTime*1.1+h*40.);float dot_=smoothstep(.06+.11*fract(h*53.),.03+.07*fract(h*53.),dd)*step(.86,h);c+=g*ns*dot_*(1.6+2.2*br)*mix(.35,1.,near)+g*ns*step(.86,h)*exp(-dd*7.)*.35;
    float vein=smoothstep(.05,.0,abs(n2(vec2(vU.x*.35,vU.y*.055)+vI.x)-.5))*tk;c+=g*ns*vein*(.5+.7*pow(.5+.5*sin(vU.y*.18-uTime*1.4+vI.x),4.))*1.3;
    c*=.5+.5*smoothstep(0.,7.,vW.y);c+=a*uTrimA*.5*ns*exp(-vW.y/4.);gl_FragColor=vec4(fogged(c,vW),1.);}`);
  // Caps: a dome with spots, a soft lip, and glowing gills underneath. They dip when you land.
  const cap = mk(`${HEAD}void main(){float R=aSize.x*.5,H=aSize.y,v=position.y,a=position.x;float D=aInfo.z;vec2 d=vec2(cos(a),sin(a));vec2 ct=aPos.xz+R;float r,y,un=0.;vec3 n;float lip=H-D;
    if(v<=1.){r=R*sin(v*1.5708);float q=r/R;y=H-D*q*q;n=normalize(vec3(d.x*2.*D*q/R,1.,d.y*2.*D*q/R));}
    else if(v<=2.){float u=(v-1.)*3.1416;r=R-lip*.18*(1.-cos(u))*.5+lip*.32*sin(u);y=lip*(.5+.5*cos(u));n=normalize(vec3(d.x*sin(u)+d.x*.3,cos(u),d.y*sin(u)+d.y*.3));}
    else{float u=v-2.;r=R*mix(.97,.04,u);y=(D*.62)*sin(u*1.45);un=1.;n=normalize(vec3(-d.x*.5,-1.,-d.y*.5));}
    float w=1.+.014*sin(a*3.+aInfo.x)+.02*sin(a*5.+aInfo.x*2.);r*=mix(1.,w,smoothstep(.4,1.,r/R));vec2 sh=home(ct);
    float t=uTime-uHop.z;vec2 hd=ct-uHop.xy;hd-=uW*floor(hd/uW+.5);if(t>0.&&t<1.6&&dot(hd,hd)<.3){float s=uHop.w*exp(-t*3.4)*cos(t*17.);y-=s*(1.-.5*r/R);r*=1.+s*.035;}
    float br=sin(uTime*.7+aInfo.x)*.12*step(0.,aInfo.w);y+=br*r/R;
    vN=n;vU=vec4(d*r,r/R,un+a*.0001);vI=vec4(aInfo.xyz,a);vS=aSize;vW=vec3(ct.x+d.x*r+sh.x,aPos.y+y,ct.y+d.y*r+sh.y);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
  `${FRAG}void main(){vec3 N=normalize(vN),E=normalize(uCam-vW);float ns=1.-uDay,R=vS.x*.5;vec3 g=hue(vI.x);float un=step(.5,vU.w);vec3 c;
    float px=max(fwidth(vU.x),fwidth(vU.y))+1e-4;float near=clamp(1.4-px*1.5,0.,1.);
    if(un>.5){float K=floor(26.+R*5.);float an=vI.w*K/6.2832;float fw=fwidth(vI.w)*K/6.2832;if(fw>1.)fw=1.;float gl=mix(abs(fract(an)-.5)*2.,.5,smoothstep(.35,.9,fw));float pul=.72+.28*sin(uTime*.9+vI.x+vU.z*5.);
      vec3 a=mix(vec3(.5,.42,.4),g*.6,.5)*(.25+.75*gl);c=lit(a,N,E,.1,0.)+(a*2.+.02)*pts(vW,N);c+=g*ns*pul*(gl*gl*1.5*mix(.35,1.,vU.z*vU.z)+.16)+g*.12*uDay*gl;}
    else{float gr=n2(vU.xy*1.3+vI.x)*.6+n2(vU.xy*4.7)*.4*near;float k=fract(vI.x*1.93);vec3 b=mix(mix(vec3(.55,.09,.07),vec3(.12,.16,.42),step(.34,k)),mix(vec3(.36,.1,.42),vec3(.62,.34,.1),step(.84,k)),step(.62,k));
      float S=k<.62?R*.19+.35:R*.11+.3;vec2 q=vU.xy/S;vec2 ip=floor(q);float sp=0.,hl=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec2 o=ip+vec2(i,j);float h=h2(o+floor(vI.x*11.));if(h<.52)continue;vec2 ce=o+.5+.55*(vec2(fract(h*17.3),fract(h*57.1))-.5);float rr=.16+.24*fract(h*91.7);float d=length(q-ce)+.022*sin(atan(q.y-ce.y,q.x-ce.x)*3.+h*30.);sp=max(sp,smoothstep(rr+.03+px/S,rr-.03-px/S,d));hl=max(hl,exp(-max(d-rr,0.)*7.));}
      float stripe=k>.62&&k<.84?smoothstep(.2,.5,sin(vI.w*(8.+floor(R)))*.5+.5)*smoothstep(.3,.9,vU.z):0.;b*=.6+.7*gr;b=mix(b,b*1.9,stripe*.6);b*=mix(1.15,.62,smoothstep(.35,1.,vU.z));vec3 a=mix(b,vec3(.78,.74,.66)*(.7+.4*gr),sp);
      vec3 Nw=normalize(N+vec3(gr-.5,0.,n2(vU.yx*1.3)-.5)*.22*near+vec3(0.,sp*.25,0.));c=lit(a,Nw,E,.62,0.)+(a*2.2+.04)*pts(vW,Nw);c*=mix(1.,shade(vW+N*.1),.92);c+=g*ns*(sp*(.38+.22*sin(uTime*1.3+vI.x+vU.x*.4))+hl*.1);
      float rim=smoothstep(.90,.985,vU.z);c+=g*ns*rim*(.9+.4*sin(uTime*.9+vI.x))*1.3;float f=pow(1.-max(dot(N,E),0.),3.);c+=(b*1.4+g*.12)*f*(.35+uDay);}
    c*=.6+.4*smoothstep(0.,9.,vW.y);gl_FragColor=vec4(fogged(c,vW),1.);}`);
  const CP = all.filter((b) => b.kind > 6), ST = all.filter((b) => b.kind === 0); put(CP.slice(), spun(30, [0.001, 0.16, 0.34, 0.52, 0.7, 0.86, 1, 1.25, 1.5, 1.75, 2, 2.3, 2.65, 3], true), cap, 1); put(CP, spun(14, [0.001, 0.45, 0.8, 1, 1.5, 2, 3], true), cap, 2);
  put(ST.slice(), spun(24, [0, 0.03, 0.08, 0.2, 0.5, 1, 1.01]), stalk, 1); put(ST, spun(9, [0, 0.1, 1]), stalk, 2);
  city.info = (b) => [b.seed, b.mix, b.dome || 0, b.far ? -1 : 1];

  // Hanging vines you can ride: the rails, grown over.
  if (city.rails?.length) {
    const K = 14, Q = 6, P = [], N = [], T2 = [], RC = [], I = [], p = V(); for (const R of city.rails) { const base = P.length / 3; for (let i = 0; i <= K; i++) { city.railAt(R, i / K, p); for (let q = 0; q <= Q; q++) { const an = (q / Q) * Math.PI * 2, c = Math.cos(an), s = Math.sin(an), w = 0.17 + 0.05 * Math.sin(i * 2.1 + q); P.push(p.x + (R.ax ? 0 : c) * w, p.y - 0.12 + s * w, p.z + (R.ax ? c : 0) * w); N.push(R.ax ? 0 : c, s, R.ax ? c : 0); T2.push(R.a + (R.b - R.a) * i / K); RC.push(R.ax ? (R.a + R.b) / 2 : R.c, R.ax ? R.c : (R.a + R.b) / 2); } } for (let i = 0; i < K; i++) for (let q = 0; q < Q; q++) { const e = base + i * (Q + 1) + q, f = e + Q + 1; I.push(e, f, e + 1, e + 1, f, f + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('rc', new THREE.Float32BufferAttribute(RC, 2)); g.setAttribute('al', new THREE.Float32BufferAttribute(T2, 1)); g.setIndex(I);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: 'attribute float al;attribute vec2 rc;uniform vec3 uCam;uniform float uW;varying float vA;varying vec3 vN,vW;void main(){vA=al;vN=normal;vW=position;vW.xz+=uW*floor((uCam.xz-rc)/uW+.5);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}', fragmentShader: `precision highp float;varying float vA;varying vec3 vN,vW;uniform float uTime,uDay;${LIGHT}${FOG}void main(){vec3 N=normalize(vN),E=normalize(uCam-vW);float w=pow(.5+.5*sin(vA*.22-uTime*4.),6.),b=pow(.5+.5*sin(vA*2.6),10.);vec3 c=lit(vec3(.1,.34,.12),N,E,.4,0.)+vec3(.35,1.,.35)*(.35+1.8*w+1.8*b)*mix(1.,.6,uDay);gl_FragColor=vec4(fogged(c,vW),1.);}` })); m.frustumCulled = false; grp.add(m);
  }

  // Forest floor: moss, roots of light running between the stalks, small still pools.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600).rotateX(-Math.PI / 2), mk('varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', `precision highp float;varying vec3 vW;uniform vec3 uGround,uTrimA,uTrimB,uWinB;uniform float uTime,uHalf,uDay;${LIGHT}${HASH}${FOG}
    void main(){vec2 p=vW.xz+uHalf;p=mod(p,uW);float fw=max(fwidth(vW.x),fwidth(vW.z))+.002,near=clamp(1.3-fw*.6,0.,1.),ns=1.-uDay;vec2 m=mod(p,${PITCH}.);float mn=min(min(m.x,${PITCH}.-m.x),min(m.y,${PITCH}.-m.y));
      float n=n2(p*.12)*.5+n2(p*.55)*.3,f=(n2(p*3.1)*.5+n2(p*9.7)*.5)*near+.5*(1.-near);float path=smoothstep(13.,6.,mn+n*7.);vec3 a=mix(uGround*(1.4+1.5*f)*vec3(.9,1.25,.85),vec3(.17,.12,.1)*(.7+.7*f),path*.75);
      float pool=smoothstep(.66,.7,n2(p*.045+7.)*.75+n2(p*.21)*.3)*(1.-path);vec3 E=normalize(uCam-vW);vec3 N=normalize(vec3((f-.5)*.5*(1.-pool)+pool*.03*sin(p.x*1.7+uTime),1.,(n2(p*3.1+5.)-.5)*.5*(1.-pool)));a=mix(a,vec3(.02,.05,.06),pool);
      vec3 c=lit(a,N,E,mix(.12,.9,pool),0.);c+=(a*2.4+.02)*pts(vW,vec3(0.,1.,0.));
      float q=n2(p*.075)*.7+n2(p*.24)*.3,v=smoothstep(.013+fw*.04,.0,abs(q-.5));float run=pow(.5+.5*sin(q*30.+(p.x+p.y)*.09-uTime*1.6),5.);vec3 g=mix(uTrimA,uTrimB,smoothstep(.35,.65,n2(p*.02)));float vb=smoothstep(.3,.62,n2(p*.031+4.));c+=g*ns*(v*(.10+.95*run)*(.25+vb)+exp(-abs(q-.5)*30.)*.05*vb)*(1.-pool*.6);
      vec2 s=p*1.5,ip=floor(s);float h=h2(ip);float sp=smoothstep(.16,.04,length(fract(s)-.5-.5*(vec2(h,fract(h*41.))-.5)))*step(.93,h)*near;c+=mix(g,uWinB,fract(h*77.))*sp*ns*(1.2+1.*sin(uTime*2.+h*60.));
      c*=mix(1.,shade(vec3(vW.x,.06,vW.z)),.9);gl_FragColor=vec4(fogged(c,vW),1.);}`)); ground.frustumCulled = false; grp.add(ground); city.ground = ground;

  // Ferns and little lantern plants. They live on a grid that follows the camera, so there is always undergrowth and never a cost.
  let fern, spore; city.tick = () => { fern.instanceCount = G.low ? 420 : 1156; spore.instanceCount = G.low ? 160 : 420; };
  { const P = [], I = [], S = 5; for (let b = 0; b < 5; b++) { const o = P.length / 3; for (let i = 0; i <= S; i++) for (const x of [-1, 1]) P.push(x, i / S, b); for (let i = 0; i < S; i++) { const e = o + i * 2; I.push(e, e + 1, e + 2, e + 1, e + 3, e + 2); } }
    const D = 34, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const C = new Float32Array(D * D * 2); fern = g; Array.from({ length: D * D }, (_, i) => [i % D - D / 2, Math.floor(i / D) - D / 2]).sort((a, b) => Math.hypot(...a) - Math.hypot(...b)).forEach((q, i) => C.set(q, i * 2)); g.setAttribute('ce', new THREE.InstancedBufferAttribute(C, 2)); g.instanceCount = D * D;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: `attribute vec2 ce;uniform vec3 uCam,uHero;uniform float uTime,uHalf,uW;varying vec3 vN,vW;varying vec3 vU;flat varying float vS;${HASH}
      void main(){const float C=3.5;vec2 id=floor(uCam.xz/C)+ce;vec2 w=id*C;vec2 k=mod(id,floor(uW/C));float h=h2(k),h3=h2(k+31.);vec2 p=w+C*vec2(h,h3);vec2 m=mod(p+uHalf,${PITCH}.);m=min(m,${PITCH}.-m);float road=smoothstep(5.,14.,min(m.x,m.y));float far=distance(p,uCam.xz);float s=step(.3,fract(h*7.7))*(.3+road*(.55+1.9*h3*h3*h3))*smoothstep(59.,46.,far);
        float a=position.z*1.2566+h*6.;vec2 d=vec2(cos(a),sin(a));float t=position.y;float L=1.5+fract(h*13.);float lan=step(.8,fract(h3*9.));float out_=mix(L*(t*.75+t*t*.35),t*.35,lan);float y=mix(L*(1.5*t-1.05*t*t),t*1.9,lan);vec2 aw=p-uHero.xz;float hd=length(aw);vec2 push=aw/(hd+.1)*smoothstep(3.6,.4,hd)*t*(1.-smoothstep(1.,4.,uHero.y));
        float wd=mix(.26*sin(min(t*1.15+.12,1.)*3.1416),lan>.5?(t>.75?.16:.03):0.,lan);vec2 sd=vec2(-d.y,d.x)*position.x*wd;vec2 q=d*out_+sd+.10*t*vec2(sin(uTime*1.6+p.x*.4),cos(uTime*1.3+p.y*.4));vW=vec3(p.x+(q.x+push.x)*s,y*s*(1.-.5*length(push)),p.y+(q.y+push.y)*s);vN=normalize(vec3(-d.x*t,1.,-d.y*t));vU=vec3(position.x,t,lan);vS=h;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
      fragmentShader: `precision highp float;varying vec3 vN,vW,vU;flat varying float vS;uniform vec3 uTrimA,uTrimB,uWinA;uniform float uTime,uDay;${LIGHT}${FOG}void main(){vec3 N=normalize(vN),E=normalize(uCam-vW);if(dot(N,E)<0.)N=-N;float rib=abs(fract(vU.y*9.-abs(vU.x)*1.5)-.5)*2.;vec3 g=fract(vS*5.)<.5?uTrimA:fract(vS*5.)<.8?uTrimB:uWinA;vec3 a=mix(vec3(.05,.2,.1),vec3(.12,.36,.16),rib*.6+vU.y*.4);vec3 c=lit(a,N,E,.3,0.)+(a*2.+.02)*pts(vW,N);c*=.35+.65*vU.y;float ns=1.-uDay;c+=g*ns*(vU.z>.5?smoothstep(.74,.82,vU.y)*2.6*(.7+.3*sin(uTime*2.+vS*40.)):pow(vU.y,4.)*.55+smoothstep(.12,.0,abs(vU.x))*.14);gl_FragColor=vec4(fogged(c,vW),1.);}` })); m.frustumCulled = false; grp.add(m); }

  // Spores drift up through everything.
  { const n = 420, g = spore = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('r', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map(() => Math.random()), 4)); g.instanceCount = n;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 r;uniform float uTime;uniform vec3 uCam,uTrimA,uTrimB,uWinA;varying vec2 q;varying vec3 c;void main(){vec3 b=vec3(70.,46.,70.);vec3 p=r.xyz*b+vec3(sin(uTime*.5+r.w*40.)*1.6,uTime*(.5+r.w*1.1),cos(uTime*.4+r.w*70.)*1.6);p=mod(p-uCam+b*.5,b)-b*.5+uCam;q=position.xy;float d=distance(p,uCam);float a=smoothstep(35.,22.,d)*smoothstep(1.5,5.,d)*(.45+.55*sin(uTime*1.7+r.w*90.));c=mix(uTrimA,mix(uTrimB,uWinA,step(.8,r.w)),step(.5,r.w))*a;vec4 v=viewMatrix*vec4(p,1.);v.xy+=position.xy*(.05+.07*r.y);gl_Position=projectionMatrix*v;}', fragmentShader: 'precision highp float;varying vec2 q;varying vec3 c;void main(){float d=dot(q,q);if(d>1.)discard;gl_FragColor=vec4(c*(exp(-d*4.)*1.7),1.);}' })); m.frustumCulled = false; m.renderOrder = 28; grp.add(m); }

  // Sky: a ringed planet, a small moon, stars and slow curtains of light.
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 20), new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `precision highp float;varying vec3 vD;uniform vec3 uTop,uHor,uSun,uFog,uTrimA,uTrimB,uWinA;uniform float uDay,uTime;${HASH}
      void main(){vec3 d=normalize(vD);float y=max(d.y,0.),ns=1.-uDay;vec3 c=mix(uHor,uTop,pow(clamp(y*1.5,0.,1.),.5));c=mix(mix(uFog,uHor,.4),c,smoothstep(-.03,.2,d.y));
        vec2 sp=vec2(atan(d.z,d.x)*70.,d.y*70.),sf=fract(sp)-.5;float h=h2(floor(sp));float st=smoothstep(.2,.0,length(sf+(vec2(h,fract(h*57.))-.5)*.5))*step(.9,h);c+=st*(.5+1.7*fract(h*91.))*ns*smoothstep(.1,.45,d.y);
        float an=atan(d.z,d.x);float cu=n2(vec2(an*2.6+uTime*.012,uTime*.02))*.6+n2(vec2(an*7.-uTime*.02,3.))*.4;float ba=smoothstep(.10,.03,abs(d.y-.30-.2*(cu-.5)))*smoothstep(.35,.8,cu);float ray=.55+.45*n2(vec2(an*46.,uTime*.25));c+=mix(uTrimA,uTrimB,smoothstep(.2,.42,d.y))*ba*ray*.55*ns;
        vec3 P=normalize(vec3(.55,.36,-.75));vec3 X=normalize(cross(vec3(0.,1.,0.),P)),Y=cross(P,X);vec2 q=vec2(dot(d,X),dot(d,Y))/max(dot(d,P),.01);q=mat2(.93,-.37,.37,.93)*q;float f=step(0.,dot(d,P));float R=.235,l=length(q);
        float rr=length(vec2(q.x,q.y*4.2));float ri=smoothstep(.29,.30,rr)*smoothstep(.47,.455,rr)*(.35+.65*n2(vec2(rr*95.,1.)))*(1.-.8*smoothstep(.006,.0,abs(rr-.395)));float front=step(q.y,0.);
        float disc=smoothstep(R+.002,R-.002,l)*f;vec3 n=vec3(q/R,sqrt(max(0.,1.-l*l/(R*R))));float li=clamp(dot(n,normalize(vec3(-.6,.55,.5))),0.,1.);float bd=n2(vec2(q.y*24.+n2(q*9.)*2.2,2.))*.6+n2(vec2(q.y*60.,q.x*3.))*.4;vec3 pc=mix(uTrimB,uWinA,bd)*.55+.2;pc=mix(pc,uSun,.25)*(li*1.15)+c*.8*(1.-li);
        vec3 rc=mix(uSun,uTrimA,.3)*.55*ri*f;c=mix(c+rc*(1.-disc),mix(pc,pc*.35+rc*1.2,ri*front),disc);c+=uTrimB*.22*exp(-max(l-R,0.)*9.)*f*(1.-disc);
        vec3 M=normalize(vec3(-.7,.5,.3));float ma=acos(clamp(dot(d,M),-1.,1.));c=mix(c,uSun*(.75+.3*n2(d.xy*60.)),smoothstep(.047,.045,ma));c+=uSun*.16*exp(-ma*11.);
        vec2 cq=d.xz/(d.y+.22)*1.3+uTime*.003;float cl=smoothstep(.5,.95,n2(cq)*.55+n2(cq*2.3)*.3+n2(cq*5.)*.15)*smoothstep(.02,.2,d.y);c=mix(c,uHor*(1.+uDay),cl*.45);gl_FragColor=vec4(c,1.);}` })); sky.frustumCulled = false; sky.renderOrder = 10; grp.add(sky);
}
void clamp;
