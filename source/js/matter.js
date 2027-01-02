// What a swing is made of. Every element has its own substance: how it moves, what its edge looks like, and how it ends.
// Fused elements mix two substances, each pair in its own pattern. Every weapon cuts its own shape through the air.
import { THREE, V, G, clamp, rand } from './util.js';
import { NOISE } from './body.js';
import { HOT, ROCK, ROCKO, STEEL, STEELO } from './elem.js';
import { ELEMENTS, WEAPONS } from './arms.js';

const UP = V(0, 1, 0), a = V(), b = V(), c = V(), d = V(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), S3 = V(), rnd = () => V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
export const SUB = ['neon', 'fire', 'volt', 'frost', 'wind', 'water', 'metal', 'earth', 'gravity', 'sound', 'shadow', 'time', 'plant', 'poison'], IX = Object.fromEntries(SUB.map((k, i) => [k, i]));
const OLD = { plasma: ['fire', 'volt'], steam: ['fire', 'frost'], glass: ['volt', 'frost'] };
export const partsOf = (el) => (!el ? ['neon'] : ELEMENTS[el]?.of || OLD[el] || [el]);
// Numbers for the drawing code. Electricity runs yellow when it lives in stone.
export const subs = (el) => { const [A, B] = partsOf(el), n = (k) => (k === 'volt' && el === 'tesla' ? 14 : IX[k] ?? 0); return [n(A), n(B || A)]; };
const FUS = Object.keys(ELEMENTS).filter((k) => ELEMENTS[k].of);
// A number from 0 to 1 that belongs to this one pairing.
const own = (k, n = 0) => { let h = 2166136261 ^ n; for (const x of k || 'neon') h = Math.imul(h ^ x.charCodeAt(0), 16777619); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
export const modeOf = (el) => (el && FUS.includes(el) ? FUS.indexOf(el) % 6 : 0), seedOf = (el) => own(el) * 40;

export const MATTER = `${NOISE}
float h1(float x){return fract(sin(x*127.1)*43758.5);}float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
vec2 g2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5);}
vec3 vor(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y);float l=length(g+g2(i+g)-f);if(l<a){b=a;a=l;id=h2(i+g);}else if(l<b)b=l;}return vec3(a,b-a,id);}
float fb(vec2 p,float z){return ns(vec3(p,z))*.6+ns(vec3(p*2.3,z*1.3))*.28+ns(vec3(p*5.1,z))*.12;}
// k substance, q position in metres, u 0..1 along, v 0..1 inner to outer, w how solid it is here, t 0 fresh .. 1 gone, T clock. Returns colour already multiplied by how opaque it is.
vec4 matter(float k0,vec2 q,float u,float v,float w,float t,float T,float sd){
  if(w<=.004)return vec4(0.);float lf=1.-t,k=k0>13.5?2.:k0;
  if(k<.5){float l=pow(v,3.)*smoothstep(1.,.95,v);float s=.7+.3*sin(v*42.+u*5.);vec3 c=mix(vec3(.05,.75,1.),vec3(1.,.15,.75),smoothstep(.2,.9,u));return vec4((c*(w*.45*s+l*2.4)+pow(v,14.)*2.)*lf*lf,0.);}
  if(k<1.5){float n=fb(vec2(q.x*2.1-T*1.8,q.y*1.5+T*3.4),T*.9+sd);float f=w*1.05+n*1.7-1.12-t*1.05;float al=smoothstep(0.,.13,f),h=clamp(f*1.9,0.,1.)*(1.-t*.75);vec3 c=mix(vec3(.55,.025,0.),vec3(1.7,.42,.03),smoothstep(.08,.5,h));c=mix(c,vec3(2.6,1.7,.55),smoothstep(.55,1.,h));float em=step(.985,h2(floor(q*7.+vec2(0.,-T*9.))))*smoothstep(-.3,.0,f);return vec4(c*al+vec3(2.4,.7,.1)*em*lf,al*.75*smoothstep(1.,.5,t)+smoothstep(-.18,.05,f)*.35*t);}
  if(k<2.5){float fr=floor(T*26.);vec3 c=vec3(0.);for(int i=0;i<3;i++){float fi=float(i);float y=.72-fi*.24+(ns(vec3(q.x*1.7,fr*.7+fi*9.,sd))-.5)*.62+(ns(vec3(q.x*6.,fr,fi+sd))-.5)*.22;float dd=abs(v-y);c+=(vec3(.35,.5,1.6)*.016/(dd+.02)+vec3(1.5,1.6,2.)*smoothstep(.028,.0,dd)*1.15)*step(h1(fr+fi*3.1),1.15-t*.95);}if(k0>13.5)c=vec3(c.b*.95,c.b*.72,c.r*.35);return vec4(c*smoothstep(0.,.25,w)*(.4+.6*lf),0.);}
  if(k<3.5){vec3 o=vor(q*vec2(1.5,1.9)+sd);float al=step(t*1.1-.08,o.z)*step(.10,w+(o.z-.5)*.34);float ed=smoothstep(.07,.0,o.y),fc=.25+.75*h1(o.z*17.);vec3 c=mix(vec3(.06,.2,.42),vec3(.5,.85,1.05),fc*fc)+vec3(.9,1.2,1.4)*ed*.55;c+=vec3(1.5,1.8,2.)*pow(.5+.5*sin(q.x*2.+o.z*40.+T*2.),24.)*.8;return vec4(c*al,al*.82);}
  if(k<4.5){float n=ns(vec3(q.x*.45-T*1.5,q.y*1.1,sd));float yy=q.y*13.+n*9.+t*9.,s=pow(.5+.5*sin(yy),11.),dsh=smoothstep(.32,.62,ns(vec3(q.x*1.1-T*6.,floor(yy/6.283)*3.7,sd)));float al=s*dsh*smoothstep(0.,.35,w)*sqrt(lf);float cu=smoothstep(.06,.0,abs(length(vec2(fract(q.x*.55-T*.8)-.5,(v-.45)*1.1))-.26*(1.-.4*t)))*step(.5,h1(floor(q.x*.55-T*.8)+sd))*smoothstep(0.,.3,w);return vec4(vec3(.62,1.2,.98)*(al*1.9+cu*.7*lf)+vec3(.2,.45,.38)*w*.16*lf,al*.15);}
  if(k<5.5){float n=ns(vec3(q*1.1-vec2(T*2.4,0.),sd)),dr=ns(vec3(q*2.7,sd+2.));float f=w+.36*n-.34-t*(.35+1.15*dr);float al=smoothstep(0.,.05,f),rim=smoothstep(.15,.02,f)*al;float ca=pow(1.-abs(ns(vec3(q*3.1+T*1.5,sd))*2.-1.),6.);vec3 c=vec3(.01,.11,.30)+vec3(.02,.30,.62)*n+vec3(.35,.75,1.)*ca*.55+vec3(.8,1.05,1.2)*rim;return vec4(c*al,al*.72);}
  if(k<6.5){float x=q.x*1.35+q.y*.75,id=floor(x),fx1=min(fract(x),1.-fract(x))*2.;float gap=smoothstep(t*.95-.04,t*.95+.03,fx1+(h1(id+sd)-.5)*.25);float al=step(.12,w)*gap;float br=.55+.45*ns(vec3(q.x*.8,q.y*26.,sd));float hi=pow(.5+.5*sin(q.x*1.1+q.y*2.-T*8.+id*.7),14.);vec3 c=vec3(.20,.24,.31)*br+vec3(.7,.8,1.)*smoothstep(.86,.98,v)*1.3+vec3(1.7,1.8,2.)*hi*.7;return vec4(c*al,al*.95);}
  if(k<7.5){vec3 o=vor(q*vec2(1.25,1.5)+sd);float al=step(t*1.12-.06,o.z)*step(.16,w+(o.z-.5)*.5);float cr=smoothstep(.10,.02,o.y);vec3 c=mix(vec3(.085,.06,.045),vec3(.30,.22,.155),h1(o.z*31.))*(.6+.6*ns(vec3(q*6.,sd)));c=mix(c,vec3(2.1,.75,.12)*(1.-t*.9),cr*.85);return vec4(c*al,al);}
  if(k<8.5){float x=w-t*.85;x*=.8+.4*ns(vec3(q.x*1.2-T*2.,v*2.,sd));float core=smoothstep(.22,.38,x),rim=smoothstep(.0,.20,x)*smoothstep(.46,.24,x)+smoothstep(.05,.0,abs(v-.96))*step(.05,w)*lf;float st=step(.988,h2(floor(q*9.+vec2(T*3.,0.))));float sw=.5+.5*sin(q.x*3.-T*13.+v*14.);return vec4(vec3(.42,.14,1.35)*rim*(1.1+.9*sw)+vec3(1.2,.8,2.)*pow(rim,5.)*2.+vec3(.8,.6,1.4)*st*core,core*.96);}
  if(k<9.5){float ce=floor(q.x*2.6),am=.25+.75*h2(vec2(ce,floor(T*17.)));float bar=smoothstep(.5,.40,abs(fract(q.x*2.6)-.5));float top=am*(.25+.75*lf);float al=bar*step(1.-v,top)*step(.03,w)*step(.12,fract(v*9.))*lf;vec3 c=mix(vec3(1.5,.07,.2),vec3(1.8,1.3,1.2),smoothstep(.1,.02,abs(1.-v-top)+.02));float ln=smoothstep(.05,.0,abs(v-.5-.38*sin(q.x*5.-T*28.)*lf))*lf;return vec4(c*al*.85+vec3(1.6,.5,.6)*ln,al*.18);}
  if(k<10.5){float n=fb(vec2(q.x*.8+T*.7,q.y*1.1-T*.9),sd+T*.4);n=mix(n,fb(vec2(q.x*2.6+T*.9,q.y*.9),sd),.55);float f=w*1.1+n*1.75-1.2-t*1.;float al=smoothstep(0.,.05,f);float rim=smoothstep(.26,.0,f)*al,ey=smoothstep(.05,.0,abs(n-.52))*al*.35;return vec4(vec3(.72,.14,1.5)*(rim*1.5+ey*(.5+.5*sin(T*5.+q.x)))+vec3(.006,.001,.014),al*.96);}
  if(k<11.5){float al=step(u,1.02-t);float hd=smoothstep(.05,.0,abs(u-(1.02-t)))*step(.02,t);float tk=smoothstep(.09,.03,abs(fract(q.x*1.5)-.5))*smoothstep(.35,.55,v)*step(v,.95),big=step(.75,fract(floor(q.x*1.5)*.25));float ln=smoothstep(.035,.0,abs(v-.95))+smoothstep(.03,.0,abs(v-.36))*.7;float gh=.5+.5*sin(v*30.);vec3 g=vec3(1.35,.78,.24);return vec4((g*(ln*1.4+tk*(.7+1.1*big)+w*.14*gh)+vec3(2.,1.6,1.)*hd*w)*al*(.5+.5*lf),0.);}
  if(k<12.5){float x=q.x*1.15,id=floor(x),fx1=fract(x)-.5,sg=h1(id+sd)>.5?1.:-1.;float ly=(v-.52-.13*sg)*2.3;float lw=.42*(1.-4.*fx1*fx1)*smoothstep(0.,.3,w);float lf2=smoothstep(.04,-.04,abs(ly)-lw*(1.-t*.75));float vn=smoothstep(.05,.0,abs(ly))+smoothstep(.10,.03,abs(fract(fx1*6.+abs(ly)*2.4)-.5))*.45;float st=smoothstep(.06,.02,abs(v-.5-.05*sin(q.x*3.)));float th=smoothstep(.0,-.05,abs(fract(q.x*2.3)-.5)*1.6-(1.-abs(v-.5)*4.6)*.32);float pet=step(.86,h1(id*3.7+sd));vec3 gr=mix(vec3(.05,.24,.035),vec3(.36,.85,.12),.4+.6*ns(vec3(q*3.,sd)));gr=mix(gr,vec3(1.05,.16,.46),pet);gr=mix(gr,vec3(.22,.12,.04),smoothstep(.35,.95,t));float al=max(lf2,max(st,th)*step(.15,w))*smoothstep(1.,.75,t+.25*h1(id));return vec4((gr*(1.-.45*vn*lf2)+vec3(.55,1.,.2)*vn*lf2*.3)*al,al);}
  float n=ns(vec3(q*1.3+vec2(0.,T*.8),sd)),dp=ns(vec3(q.x*3.2,sd,1.));float drp=smoothstep(.55,.9,ns(vec3(q.x*2.4,sd,4.)))*.9;float f=w*(1.+drp)+.34*n+drp*.25-.42-t*(.4+.9*dp);vec3 o=vor(q*2.3+vec2(0.,-T*1.2)+sd);float bb=smoothstep(.34,.28,o.x)*step(.45,o.z),br=smoothstep(.06,.0,abs(o.x-.31))*step(.45,o.z);float al=smoothstep(0.,.05,f),rim=smoothstep(.16,.02,f)*al;return vec4((mix(vec3(.05,.085,.008),vec3(.22,.36,.02),n)+vec3(.62,1.1,.05)*(rim*1.3+br+bb*.22))*al,al*.86);}
// Two substances in one, in a pattern of their own.
vec4 blend2(float A,float B,float md,vec2 q,float u,float v,float w,float t,float T,float sd){
  if(A==B)return matter(A,q,u,v,w,t,T,sd);float m;
  if(md<.5)m=smoothstep(.42,.58,v+.16*(ns(vec3(q*1.6,sd))-.5));
  else if(md<1.5)m=smoothstep(.44,.56,fb(q*.9,sd+T*.25));
  else if(md<2.5)m=smoothstep(.35,.65,.5+.5*sin(q.x*2.1+q.y*1.3+sd));
  else if(md<3.5){vec3 o=vor(q*.95+sd);m=smoothstep(.20,.08,o.y);}
  else if(md<4.5)m=smoothstep(.30,.42,abs(v-.55));
  else m=smoothstep(.42,.58,.5+.5*sin(q.x*3.1-T*7.+v*9.+sd));
  vec4 a=matter(A,q,u,v,w,t*mix(1.12,.92,m),T,sd),b=matter(B,q+3.7,u,v,w,t,T,sd+5.);return mix(a,b,m);}`;

// How each weapon cuts. n copies, r reach, sp sweep, w thickness, gap between copies, wav a ripple, taper, lag between copies.
const S0 = { n: 1, r: 1, sp: 3.3, w: 0.42, gap: 0, wav: 0, bow: 0, lag: 0, tip: 0.5, th: 0.3 };
export const SHAPE = {
  fists: { sp: 1.7, w: 0.6, r: 0.8, tip: 0.2, th: 0.55 }, daggers: { sp: 2.2, w: 0.22, r: 0.85, n: 2, gap: 0.18, lag: 0.06, th: 0.13 }, katana: { sp: 3.6, w: 0.34, r: 1.1 }, staff: { sp: 5.4, w: 0.24, r: 1.1, th: 0.26 }, hammer: { sp: 2.7, w: 0.85, r: 1.05, tip: 0.15, th: 0.8 }, whip: { sp: 4.4, w: 0.16, r: 1.05, wav: 0.16, th: 0.12 }, lance: { sp: 2.2, w: 0.3, r: 1, th: 0.36 },
  claws: { n: 3, gap: 0.3, sp: 2.5, w: 0.17, th: 0.12, lag: 0.03 }, arms: { sp: 3, w: 0.38, n: 2, gap: 0.42, lag: 0.12, bow: 0.12 }, tonfa: { sp: 5.8, w: 0.36, r: 0.72, tip: 0.2 }, titan: { sp: 1.9, w: 1.05, r: 1.05, tip: 0.05, th: 1 }, lashers: { n: 2, gap: 0.55, sp: 4.8, w: 0.2, wav: 0.24, lag: 0.08, th: 0.18 }, sabers: { n: 2, gap: 0, sp: 3.5, w: 0.26, cross: 0.8, lag: 0.07 }, glaive: { sp: 6, w: 0.32, r: 1.05, bow: 0.1 }, chucks: { sp: 5.9, w: 0.22, r: 0.75, n: 2, gap: 0.22, wav: 0.08, lag: 0.05 }, axes: { n: 2, sp: 2.4, w: 0.55, cross: 0.55, tip: 0.2, lag: 0.08 }, dart: { sp: 1.6, w: 0.12, wav: 0.12, r: 1.15, th: 0.1 }, spear: { sp: 2.9, w: 0.26, r: 1.15, th: 0.28 }, cleaver: { sp: 3.2, w: 0.75, r: 1.15, tip: 0.1 }, snake: { sp: 4.8, w: 0.3, wav: 0.2, r: 1.1, th: 0.2 }, maul: { sp: 5.6, w: 0.6, r: 1.1, tip: 0.15 }, sansetsu: { n: 3, sp: 2.6, w: 0.24, gap: 0.12, cross: 0.4, lag: 0.09 }, flail: { sp: 5.2, w: 0.5, wav: 0.07, r: 1.05, tip: 0.05 },
  sai: { n: 3, gap: 0.14, sp: 1.8, w: 0.12, th: 0.09 }, rapier: { sp: 1.9, w: 0.1, r: 1.15, th: 0.1 }, piston: { sp: 1.5, w: 0.5, r: 0.9, th: 0.5, tip: 0.1 }, javelins: { sp: 1.4, w: 0.18, th: 0.14, r: 1.1 }, trident: { n: 3, gap: 0.34, sp: 2.7, w: 0.16, th: 0.13, r: 1.1 }, drill: { sp: 2.6, w: 0.6, th: 0.7, wav: 0.05, tip: 0.1 }, harpoon: { sp: 3.6, w: 0.18, wav: 0.18, th: 0.2, r: 1.1 },
};
for (const k in SHAPE) SHAPE[k] = { ...S0, ...SHAPE[k] };

const NM = 34, NR = 14;
const hk0 = (o) => o.hk === 2 || o.hk === 3;
export class Matter {
  constructor(scene, fx) {
    this.fx = fx; this.map = new Map(); this.scene = scene; const g = new THREE.PlaneGeometry(1, 1, 64, 4), g3 = new THREE.PlaneGeometry(1, 1, 72, 3);
    const mat = (ring) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: 0 }, A: { value: 0 }, B: { value: 0 }, md: { value: 0 }, sd: { value: 0 }, sp: { value: 3 }, w: { value: 0.4 }, wav: { value: 0 }, bow: { value: 0 }, tip: { value: 0.5 }, st: { value: 0 }, hk: { value: 0 }, R: { value: 3 }, k: { value: 1 }, gold: { value: 0 }, uT: fx.U.uT }, defines: ring ? { RING: 1 } : {},
      vertexShader: `uniform float sp,w,wav,bow,st,R,t,uT,sd,hk;varying vec2 vU;varying float nr;void main(){vU=uv;float a=(uv.x-.5)*sp;vec3 p;
        #ifdef RING
        float r=1.-w*(1.-uv.y);p=vec3(sin(a)*r,(1.-uv.y)*0.,cos(a)*r);
        #else
        if(st>.5){vec3 o=vec3(0.,0.,mix(-.15,1.5,uv.x));vec3 c=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;vec3 s=normalize(cross(vec3(0.,0.,1.),c-o));float pr=pow(uv.x,.5)*pow(max(0.,1.-uv.x),.55)*1.9;p=o+s*(uv.y-.5)*w*pr;p.xy+=wav*vec2(sin(uv.x*16.-uT*22.),cos(uv.x*13.-uT*19.))*uv.x;}
        else{float pf=hk>.5&&hk<1.5?pow(max(0.,sin(uv.x*3.1416)),.8)*.95+.03:.25+.75*sin(uv.x*3.1416);float r=1.-w*1.4*(1.-uv.y)*pf;r+=wav*sin(uv.x*19.+sd-t*7.)*(.4+uv.x);p=vec3(sin(a)*r,bow*sin(uv.x*6.283)+wav*.6*cos(uv.x*15.-t*6.),cos(a)*r);}
        #endif
        vec4 mv=modelViewMatrix*vec4(p,1.);nr=smoothstep(2.2,6.5,-mv.z);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `precision highp float;varying vec2 vU;varying float nr;uniform float t,A,B,md,sd,sp,w,tip,st,R,k,gold,uT,hk;${MATTER}
        void main(){float u=vU.x,v=vU.y,W,tt;vec2 q;
        #ifdef RING
        W=smoothstep(0.,.55,v)*smoothstep(1.,.9,v);W*=1.-t*.35;tt=clamp((t-.18)/.82,0.,1.);q=vec2(u*sp*R,v*w*R);
        #else
        float gr=min(1.,t*4.6),hd=gr*1.12;float rv=smoothstep(hd,hd-.10,u);tt=clamp((t-.17)/.83,0.,1.);
        if(st>.5){float y=abs(v-.5)*2.;W=(1.-y*y)*smoothstep(0.,.12,u)*rv;q=vec2(u*1.65*R,(v-.5)*w*R*1.4);v=1.-y*.6;}
        else{W=smoothstep(0.,.72,v)*smoothstep(1.,.95,v)*smoothstep(0.,.05+.3*tip,u)*smoothstep(1.,.98-.25*tip,u)*rv;q=vec2((u-.5)*sp*R,v*w*1.4*R);}
        #endif
        vec4 o=blend2(A,B,md,q,u,v,W,tt,uT,sd);o.rgb=mix(o.rgb,vec3(1.5,1.,.35)*dot(o.rgb,vec3(.4)),gold);
        #ifndef RING
        if(st<.5&&hk>.5&&hk<1.5){o*=mix(.25,1.,smoothstep(.15,.9,v));float e1=smoothstep(.80,.93,v)*smoothstep(1.,.975,v)*smoothstep(0.,.12,u)*smoothstep(1.,.88,u)*smoothstep(hd,hd-.1,u)*pow(max(0.,1.-t*1.25),1.2);o.rgb=mix(o.rgb*.8,vec3(1.3),e1);o.a=max(o.a,e1);}
        else if(st<.5&&hk>2.5){float sk=.35+.65*smoothstep(.35,.7,ns(vec3(v*9.,u*2.2,sd)));o*=.55*sk*smoothstep(0.,.5,u);}
        else if(st<.5){float ed=smoothstep(.93,.97,v)*smoothstep(1.,.975,v)*step(.02,W+.02)*smoothstep(0.,.1,u)*smoothstep(1.,.9,u)*smoothstep(hd,hd-.1,u)*pow(max(0.,1.-t*2.6),2.);o.rgb+=vec3(1.6)*ed;}
        #endif
        o*=k*smoothstep(1.,.9,t)*nr;if(max(o.a,max(o.r,max(o.g,o.b)))<.004)discard;gl_FragColor=o;}` });
    const mk = (n, geo, ring) => Array.from({ length: n }, () => { const m = new THREE.Mesh(geo, mat(ring)); m.visible = false; m.frustumCulled = false; m.renderOrder = ring ? 28 : 33; scene.add(m); return { m, t: 1, d: 1, u: m.material.uniforms }; }); this.S = mk(NM, g, false); this.R = mk(NR, g3, true); this.si = this.ri = 0;
    for (const [k, h] of [['fire', HOT.fire], ['volt', HOT.volt], ['frost', HOT.frost], ['wind', HOT.wind], ['water', HOT.water], ['metal', HOT.steel], ['earth', HOT.earth], ['gravity', HOT.grav], ['sound', HOT.sound], ['shadow', HOT.shade], ['time', HOT.time], ['plant', HOT.leaf], ['poison', HOT.tox]]) this.map.set(h, k); this.trails = new Ribbons(scene, fx);
  }
  know(col, el) { this.map.set(col, el); }
  put(s, el) { const u = s.u, [A, B] = subs(el); u.A.value = A; u.B.value = B; u.md.value = modeOf(el); u.sd.value = seedOf(el) + rand(6); }
  // A swing. shape = the weapon that made it, lv = how far that weapon has come.
  slash(p, dir, kind, radius, el, dur, o = {}) {
    const H = SHAPE[o.shape] || S0, lv = o.lv || 0, ec = o.echo ?? (hk0(o) ? 0 : lv >= 5 ? 2 : lv >= 2 ? 1 : 0), th = kind === 'jab', Hn = o.one && H.cross ? 1 : H.n, n = Hn * (1 + (G.low ? Math.min(1, ec) : ec)), tilt0 = { h: 0.35 + rand(-0.2, 0.2), h2: Math.PI - 0.35 + rand(-0.2, 0.2), up: Math.PI / 2 + 0.2, down: -Math.PI / 2 + 0.25, jab: rand(-3, 3) }[kind] ?? 0; let tilt = tilt0; if (o.tilt !== undefined && !th) tilt = o.tilt + rand(-0.05, 0.05); const hk = o.hk || 0;
    for (let i = 0; i < n; i++) {
      const cp = i % Hn, e = (i / Hn) | 0, s = this.S[this.si = (this.si + 1) % NM], u = s.u, m = s.m; s.t = -(cp * H.lag + e * 0.05) / 0.4; s.d = (0.42 + (o.big ? 0.22 : 0) + e * 0.06 + dur * 0.5) * 0.88 * (o.long || 1); m.visible = s.t >= 0; const R = radius * H.r * (e ? 1 + (e % 2 ? 0.17 : -0.2) * Math.ceil(e / 2) : 1); this.put(s, el);
      m.position.copy(p); m.scale.setScalar(R); m.rotation.set(-Math.asin(clamp(dir.y, -1, 1)), Math.atan2(dir.x, dir.z), 0, 'YXZ'); m.rotateZ(tilt + (H.cross && Hn > 1 ? (cp - (Hn - 1) / 2) * H.cross * 2 : 0)); if (cp || H.gap) m.translateY((cp - (Hn - 1) / 2) * H.gap); if (e) m.rotateX(rand(-0.16, 0.16));
      u.sp.value = o.sw ? Math.max(o.sw, Math.min(H.sp, o.sw * 1.25)) : H.sp; u.w.value = (th ? H.th : H.w) * (e ? 0.5 : 1 + 0.05 * lv); u.wav.value = H.wav; u.bow.value = H.bow; u.tip.value = H.tip; u.st.value = th ? 1 : 0; u.R.value = R; u.k.value = (e ? 0.28 : 0.76) * (o.k ?? 1); u.gold.value = o.gold ? 0.55 : 0; u.hk.value = hk; if (hk === 2) u.w.value *= 0.42; u.t.value = 0;
    }
  }
  ring(p, r, el, dur, normal) { const s = this.R[this.ri = (this.ri + 1) % NR], u = s.u; s.t = 0; s.d = dur * 1.5 + 0.12; s.r = r; s.follow = null; this.put(s, el); s.m.visible = true; s.m.position.copy(p); s.m.rotation.set(0, 0, 0); if (normal) s.m.quaternion.setFromUnitVectors(UP, normal); s.m.scale.setScalar(0.01); u.sp.value = 6.2832; u.w.value = 0.34; u.R.value = r; u.k.value = 0.8; u.t.value = 0; return s; }
  update(dt) {
    for (const s of this.S) if (s.t < 1) { s.t += dt / s.d; s.m.visible = s.t >= 0 && s.t < 1; s.u.t.value = clamp(s.t, 0, 1); }
    for (const s of this.R) if (s.t < 1) { s.t += dt / s.d; s.u.t.value = clamp(s.t, 0, 1); s.m.scale.setScalar(s.r * (1 - (1 - clamp(s.t * 1.25, 0, 1)) ** 3) + 0.01); if (s.follow) s.m.position.copy(s.follow); if (s.t >= 1) { s.m.visible = false; s.follow = null; } }
  }
}

// ---------- trails that follow a point ----------
const TN = 30, TC = 9;
class Ribbons {
  constructor(scene, fx) {
    this.L = Array.from({ length: TC }, () => { const g = new THREE.BufferGeometry(), n = TN * 2, at = (k) => new THREE.BufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage), P = at(3), U = at(3), I = []; for (let i = 0; i < TN - 1; i++) { const x = i * 2; I.push(x, x + 1, x + 2, x + 1, x + 3, x + 2); } g.setAttribute('position', P); g.setAttribute('uv3', U); g.setIndex(I); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { A: { value: 0 }, B: { value: 0 }, md: { value: 0 }, sd: { value: 0 }, k: { value: 1 }, uT: fx.U.uT }, vertexShader: 'attribute vec3 uv3;varying vec3 vU;varying float nr;void main(){vU=uv3;vec4 mv=viewMatrix*vec4(position,1.);nr=smoothstep(3.,8.5,-mv.z);gl_Position=projectionMatrix*mv;}', fragmentShader: `precision highp float;varying vec3 vU;varying float nr;uniform float A,B,md,sd,k,uT;${MATTER}void main(){float y=abs(vU.y-.5)*2.,u=vU.x,W=(1.-y*y)*smoothstep(0.,.06,u)*(1.-u*u);vec4 o=blend2(A,B,md,vec2(vU.z,vU.y*.9),u,1.-y*.7,W,clamp(u*1.05,0.,1.),uT,sd)*k*nr;o.rgb*=.75;if(max(o.a,max(o.r,max(o.g,o.b)))<.004)discard;gl_FragColor=o;}` })); m.frustumCulled = false; m.visible = false; m.renderOrder = 27; scene.add(m); return { m, P, U, h: [], u: m.material.uniforms, s: 0 }; });
  }
  // Feed trail i a new point. w = how wide it is at its freshest, life = how long it lasts.
  feed(i, p, el, w, life, k = 1) { const T = this.L[i]; if (!T || (G.low && i > 3 && i < 8)) return; const L = T.h[0]; T.w = w; T.life = life; T.on = G.time; T.k = k; if (T.el !== el) { T.el = el; const [A, B] = subs(el); T.u.A.value = A; T.u.B.value = B; T.u.md.value = modeOf(el); T.u.sd.value = seedOf(el) + i * 3; } if (L && L.p.distanceTo(p) > 14) T.h.length = 0; if (L && G.time - L.t < 0.016 && T.h.length > 1) { L.p.copy(p); return; } const o = T.h.length >= TN ? T.h.pop() : { p: V() }; o.p.copy(p); o.t = G.time; o.s = L ? L.s + L.p.distanceTo(p) : 0; T.h.unshift(o); }
  draw(eye) {
    for (const T of this.L) { const H = T.h; while (H.length && G.time - H[H.length - 1].t > T.life) H.pop(); if (H.length < 3) { T.m.visible = false; if (H.length && G.time - T.on > T.life) H.length = 0; continue; } T.m.visible = true; T.u.k.value = T.k; const P = T.P.array, U = T.U.array, n = H.length; for (let i = 0; i < TN; i++) { const j = Math.min(i, n - 1), o = H[j], u = clamp((G.time - o.t) / T.life, 0, 1); a.subVectors(H[Math.max(0, j - 1)].p, H[Math.min(n - 1, j + 1)].p); b.subVectors(eye, o.p); c.crossVectors(a, b); if (c.lengthSq() < 1e-7) c.set(0, 1, 0); c.normalize().multiplyScalar(T.w * (0.55 + 0.9 * Math.sin(Math.min(1, u * 1.5) * 1.57)) * (i >= n ? 0 : 1)); const k = i * 6; P[k] = o.p.x + c.x; P[k + 1] = o.p.y + c.y; P[k + 2] = o.p.z + c.z; P[k + 3] = o.p.x - c.x; P[k + 4] = o.p.y - c.y; P[k + 5] = o.p.z - c.z; U[k] = U[k + 3] = j === n - 1 ? Math.max(u, 0.97) : u; U[k + 1] = 0; U[k + 4] = 1; U[k + 2] = U[k + 5] = o.s; } T.P.needsUpdate = T.U.needsUpdate = true; }
  }
  clear() { for (const T of this.L) { T.h.length = 0; T.m.visible = false; } }
}

// ---------- what is left behind ----------
const ICE = [0.42, 0.74, 0.95, 0.18], ICEO = [0.8, 1.1, 1.3, 1.2], LEAF = [0.16, 0.42, 0.06, 0.05], LEAFO = [0.4, 1, 0.15, 0.8], PET = [0.9, 0.16, 0.4, 0.15], INK = [0.012, 0.006, 0.02, 0], INKO = [0.5, 0.1, 1, 1.6], GOLD = [1, 0.62, 0.2, 0.9], WAT = [0.03, 0.24, 0.6, 0.12], WATO = [0.5, 0.9, 1.2, 1], GOO = [0.3, 0.5, 0.02, 0.25], GOOO = [0.9, 1.4, 0.2, 1.3], RUST = [0.34, 0.12, 0.04, 0], VOLT = [0.5, 0.62, 1.4, 1], EMB = [1.6, 0.42, 0.05, 1.2], VOID = [0.004, 0.002, 0.012, 0], RED = [1.1, 0.08, 0.2, 0.8];
// gas drifts and thins. solid falls, bounces and crumbles. liquid drops and pools. energy flickers out.
const KIND = { fire: 'gas', poison: 'gas', shadow: 'gas', wind: 'gas', frost: 'solid', metal: 'solid', earth: 'solid', plant: 'solid', water: 'liquid', volt: 'energy', gravity: 'energy', sound: 'energy', time: 'energy', neon: 'energy' };
const BODYC = { fire: [EMB, [2, 0.8, 0.2, 1.5], 'octa', 0.13], frost: [ICE, ICEO, 'spike', 0.3], metal: [STEEL, STEELO, 'spike', 0.32], earth: [ROCK, ROCKO, 'rock', 0.3], plant: [LEAF, LEAFO, 'octa', 0.26], water: [WAT, WATO, 'octa', 0.17], poison: [GOO, GOOO, 'octa', 0.18], shadow: [INK, INKO, 'octa', 0.2], volt: [VOLT, VOLT, 'spike', 0.16], time: [GOLD, GOLD, 'octa', 0.12], gravity: [VOID, [0.6, 0.25, 1.4, 2], 'octa', 0.17], sound: [RED, RED, 'octa', 0.1], wind: [[0.5, 0.9, 0.75, 0.5], [0.6, 1.2, 1, 1], 'octa', 0.08] };
const wisp = (E, k, p, v, s, l) => { switch (k) { case 'fire': E.puff(p, v, s, l * 1.2, HOT.char, 0.5, HOT.fire, 1.5); break; case 'poison': E.puff(p, v, s * 1.1, l * 1.5, HOT.toxd, 0.3, HOT.none, 1.1); break; case 'shadow': E.puff(p, v, s, l * 1.1, HOT.dark, 0.8, HOT.none, 1.8); break; case 'wind': E.gust(p, s * 1.2, HOT.wind, 0.7, rand(-0.6, 1)); break; case 'frost': E.puff(p, v, s, l, HOT.mist, 0.24, HOT.none, 1.4); break; case 'earth': E.puff(p, v, s, l, HOT.dust, 0.5, HOT.none, 2); break; case 'water': E.puff(p, v, s, l, HOT.cloud, 0.3, HOT.none, 1.6); break; case 'volt': E.arc(p, a.copy(p).add(b.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(s)), HOT.volt, { w: 0.06, life: 0.14, fork: 1, jag: 0.25 }); break; case 'sound': E.fx.ring(p.clone(), 0.5 + s * 0.6, HOT.sound, 0.2, undefined, true); break; case 'plant': E.leaves(p, 1, 2); break; case 'gravity': for (let i = 0; i < 3; i++) { a.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(); E.fx.spark(b.copy(p).addScaledVector(a, s), a.multiplyScalar(-s * 3), HOT.grav, 0.32, 0.06, 0.2, 0.04); } break; case 'time': E.fx.spark(p, v.multiplyScalar(0.05), HOT.time, 1.1, 0.07, 3, 0.002); break; case 'metal': for (let i = 0; i < 2; i++) E.fx.spark(p, a.set(rand(-4, 4), rand(1, 5), rand(-4, 4)), HOT.steel, 0.3, 0.04, 1, 0.03, 26); break; default: E.fx.spark(p, v, Math.random() < 0.5 ? HOT.neon : HOT.pink, 0.4, 0.07, 1.5, 0.03); } };
export function remains(p, dir, el, n, spread = 1) {
  const E = G.fx.el, [A, B0] = partsOf(el), B = B0 || A, one = A === B; if (A === 'neon' || (G.swarm?.n > 30 && Math.random() < 0.7)) return; n = Math.ceil(n * (G.low ? 0.5 : 1)); const ka = KIND[A], kb = KIND[B], body = ka === 'solid' || (ka === 'liquid' && kb !== 'solid') ? A : kb === 'solid' || kb === 'liquid' ? B : A, soul = body === A ? B : A;
  for (let i = 0; i < n; i++) {
    const o = V().copy(p).add(rnd().multiplyScalar(0.7 * spread)), v = V().copy(dir).multiplyScalar(rand(2, 8)).add(c.set(rand(-4, 4), rand(1, 7), rand(-4, 4))), kd = KIND[body];
    if (kd === 'gas' || kd === 'energy') { wisp(E, i % 2 && !one ? soul : body, o, v.clone().multiplyScalar(0.5), rand(0.5, 1.1) * spread, rand(0.5, 1)); if (!one && ka === 'energy' && kb === 'energy' && i % 2) { const [cc, co, gg, sz] = BODYC[A]; E.solid({ g: gg, p: o.clone(), v: v.multiplyScalar(0.3), w: V(3, 5, 2), s: [sz, sz, sz], c: cc, o: BODYC[B][1], l: rand(0.35, 0.7), gr: -2 }); } continue; }
    // something solid or wet, carrying the other element inside until it breaks or dries
    const [cc, co, g, sz] = BODYC[body], s = sz * rand(0.55, 1.25) * (0.8 + 0.2 * spread), so = BODYC[soul], col = one ? cc : [cc[0] * 0.72 + so[0][0] * 0.28, cc[1] * 0.72 + so[0][1] * 0.28, cc[2] * 0.72 + so[0][2] * 0.28, Math.max(cc[3], so[0][3] * 0.6)], gas = KIND[soul] === 'gas', pet = body === 'plant' && Math.random() < 0.3;
    E.solid({ g, p: o, v, w: V(rand(-9, 9), rand(-9, 9), rand(-9, 9)), s: g === 'spike' ? [s * 0.34, s * 1.9, s * 0.34] : body === 'plant' ? [s, s * 0.16, s * 0.6] : [s, s, s], c: pet ? PET : col, o: one ? co : so[1], l: rand(0.7, 1.3) * (kd === 'liquid' ? 0.6 : 1), gr: body === 'plant' ? 9 : 32, bounce: kd === 'solid', f: one || G.low ? null : (r) => { if (Math.random() < (gas ? 0.10 : 0.05)) wisp(E, soul, r.p.clone(), V(0, gas ? 1.6 : 0, 0), 0.35, 0.45); }, end: (r) => { const q = r?.p ? r.p.clone() : o; if (kd === 'liquid') { G.fx.burst(q, body === 'water' ? HOT.foam : HOT.tox, 3, 4, { life: 0.3, size: 0.05, grav: 14 }); if (!one) wisp(E, soul, q, V(0, 1.5, 0), 0.5, 0.6); } else if (body === 'plant') wisp(E, one ? 'earth' : soul, q, V(0, 0.8, 0), 0.3, 0.5); else if (body === 'frost') { wisp(E, one ? 'frost' : soul, q, V(0, 0.7, 0), 0.5, 0.7); } else { E.chunks(q, 2, 2, body === 'earth' ? ROCK : STEEL, 0.7, 0.09, body === 'earth' ? 'rock' : 'spike'); if (!one) wisp(E, soul, q, V(0, 1, 0), 0.4, 0.6); else if (body === 'earth') wisp(E, 'earth', q, V(0, 0.6, 0), 0.4, 0.5); } } });
  }
}
void M; void S3; void Q; void d; void WEAPONS;
