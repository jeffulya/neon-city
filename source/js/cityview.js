// How the city is drawn: rounded glass towers with real rooms behind the windows, wet streets, sky.
import { THREE, V } from './util.js';
import { LIGHT, LU } from './body.js';
import { PITCH } from './city.js';

// One rounded tower shape. Corner size is set per building, so corners stay round at any size.
function tower(K, bev) {
  const A = [], B = [], I = [], rings = [[0, 0, 0], [1, 0, 0]]; for (let i = 1; i <= bev; i++) rings.push([1, (i / bev) * Math.PI / 2, 0]); rings.push([1, Math.PI / 2, 1]);
  const cols = []; for (let f = 0; f < 4; f++) { for (let i = K; i >= 0; i--) cols.push([f, -1, (i / K) * Math.PI / 4]); for (let i = 0; i <= K; i++) cols.push([f, 1, (i / K) * Math.PI / 4]); }
  for (const r of rings) for (const c of cols) { A.push(...c); B.push(...r); } const n = cols.length, w = n / 4;
  for (let r = 0; r < rings.length - 1; r++) for (let c = 0; c < n; c++) { if (c % w === w - 1) continue; const a = r * n + c, b = a + n; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(A, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(B, 3)); g.setIndex(I); return g;
}

export const HASH = `float h1(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
  float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
const FOG = `uniform vec3 uFog,uCam,uHor;uniform float uFar;
  vec3 fogged(vec3 c,vec3 w){vec3 v=w-uCam;float d=length(v);float f=1.-exp(-pow(d*uFar,1.3)*1.75);f*=mix(1.05,.62,smoothstep(10.,150.,w.y));float g=(1.-exp(-d*.011))*exp(-max(w.y,0.)/16.)*.34;vec3 fc=mix(uFog,uHor,.35+.45*pow(max(dot(v/d,uSunD),0.),3.));return mix(c,fc,clamp(f+g*(1.-f),0.,1.));}`;

export function drawCity(city) {
  const T = city.theme, c = (h) => ({ value: new THREE.Color(h) }), grp = city.group = new THREE.Group();
  const U = city.U = { uTime: { value: 0 }, uCam: { value: V() }, uHero: { value: V() }, uFog: c(T.fog), uBase: c(T.base), uRoof: c(T.roof), uTrimA: c(T.trimA), uTrimB: c(T.trimB), uWinA: c(T.winA), uWinB: c(T.winB), uGround: c(T.ground), uTop: c(T.top), uHor: c(T.hor), uSun: c(T.sun), uDay: { value: T.light }, uHalf: { value: city.half }, uFar: { value: 1 / 560 }, uSunD: { value: V(0.55, 0.62, -0.55).normalize() }, uSunC: c(T.sunC), uSkyC: c(T.skyC), uGndC: c(T.gndC), uHorC: c(T.hor), ...LU };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `attribute vec3 aR,aPos,aSize;attribute vec4 aInfo;varying vec3 vN,vW;varying vec3 vU;flat varying vec3 vS,vI;
      void main(){float w=min(aSize.x,aSize.z),k=aInfo.z;float R=aInfo.w>=0.?aInfo.w:k>3.5&&k<4.5?w*.42:w*.46;float B=min(min(R*.8,aSize.y*.4),k<.5?1.5:.5);
        float f=position.x;vec2 n=f<.5?vec2(0,1):f<1.5?vec2(1,0):f<2.5?vec2(0,-1):vec2(-1,0);vec2 t=vec2(n.y,-n.x);vec2 h=aSize.xz*.5;float hn=abs(dot(n,h)),ht=abs(dot(t,h));
        vec2 d=n*cos(position.z)+t*position.y*sin(position.z);float ca=cos(aR.y),sa=sin(aR.y);vec2 q=n*(hn-R)+t*position.y*(ht-R)+d*(R-B*(1.-ca));if(aR.z>.5)q*=.001;
        float y=aR.x<.5?0.:aSize.y-B+B*sa;vN=normalize(vec3(d.x*ca,sa,d.y*ca)+(aR.z>.5?vec3(0.,9.,0.):vec3(0.)));vU=vec3(position.y*(ht-R+R*position.z),y,ht);vS=aSize;vI=aInfo.xyz;vW=aPos+vec3(h.x+q.x,y,h.y+q.y);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `precision highp float;varying vec3 vN,vW,vU;flat varying vec3 vS,vI;uniform vec3 uBase,uRoof,uTrimA,uTrimB,uWinA,uWinB;uniform float uTime,uDay;${LIGHT}${HASH}${FOG}
      float boxy(vec2 q,vec2 h,float r){vec2 d=abs(q)-h+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
      // A real room behind the glass: walls, ceiling lamp, things on the floor, sometimes a curtain.
      vec3 room(vec2 p,vec2 sz,vec3 dr,vec3 wc,float id){float D=3.2+3.*fract(id*17.3);vec3 k=vec3(((dr.x>0.?sz.x:0.)-p.x)/(abs(dr.x)<1e-4?1e-4:dr.x),((dr.y>0.?sz.y:0.)-p.y)/(abs(dr.y)<1e-4?1e-4:dr.y),D/max(dr.z,1e-3));float t=min(min(k.x,k.y),k.z);vec3 h=vec3(p,0.)+dr*t;float dp=h.z/D;
        vec3 wall=mix(vec3(.75,.68,.6),mix(vec3(.5,.62,.75),vec3(.78,.55,.45),fract(id*5.7)),.6);vec3 c;
        if(t==k.y){c=dr.y>0.?vec3(.62)+2.6*smoothstep(.55,.35,abs(h.x/sz.x-.5)*2.)*smoothstep(.34,.2,abs(dp-.5)):vec3(.22,.17,.14);}
        else{c=wall*(.55+.45*h.y/sz.y);if(t==k.z){if(sz.y>4.5){vec2 g=vec2(h.x/.42,h.y/.62),gi=floor(g),gf=fract(g);float hs=h2(gi+id*77.);vec3 it=.42+.22*cos(6.283*(hs*1.7+vec3(0.,.33,.67)));c=mix(c,it*1.1,step(.3,hs)*step(gf.y,.35+.5*fract(hs*9.))*step(.12,gf.x)*step(h.y,3.1));}else{float bw=1.3+fract(id*19.),bf=fract(h.x/bw),f=h2(vec2(floor(h.x/bw),id*91.));c=mix(c,vec3(.12,.1,.1),step(h.y,.75+.35*f)*step(.18,bf)*step(bf,.9)*step(.3,f));}float pc=boxy(vec2(h.x-sz.x*.5,h.y-sz.y*.62),vec2(.55,.35),.02);c=mix(c,vec3(.25,.3,.42)+.4*fract(id*33.),step(pc,0.)*step(.5,fract(id*8.1)));}}
        return c*wc*(1.05-.5*dp);}
      float band(float x,float w,float f){return clamp((w-abs(x))/f+.5,0.,1.)*min(1.,w*2./f+.15);}
      void main(){
        vec3 N=normalize(vN),E=normalize(uCam-vW);float k=vI.z;vec3 trim=mix(uTrimA,uTrimB,step(.5,vI.y));vec3 col;float sd=vI.x,ns=1.-uDay;
        float up=smoothstep(.35,.8,N.y);vec2 uv=vU.xy;vec2 fw=fwidth(uv)+1e-3;float far=max(fw.x,fw.y);
        if(k>5.5&&k<6.5){vec3 g=vec3(1.,.72,.42);float hd=smoothstep(.0,.1,vU.y-vS.y+.4);col=vS.y>2.?lit(vec3(.03),N,E,.5,.6):g*(5.*ns+.4);gl_FragColor=vec4(fogged(col,vW),1.);return;}
        if(k>1.5&&k<2.5){ // light panel with slow moving shapes
          vec2 q=vec2(uv.x/max(vS.x,vS.z),uv.y/vS.y);float ar=vS.y/max(vS.x,vS.z);vec2 z=vec2(q.x,(q.y-.5)*ar);float ty=floor(fract(sd*5.3)*4.),v;
          if(ty<.5){float r=length(vec2(z.x,mod(z.y+uTime*.1,1.)-.5));v=smoothstep(.03,.0,abs(r-.26)-.045)+smoothstep(.12,.1,r);}
          else if(ty<1.5){float w=.22*sin(z.y*3.+uTime*.9+sd);v=smoothstep(.09,.06,abs(z.x-w))+.7*smoothstep(.05,.03,abs(z.x+w*1.4));}
          else if(ty<2.5){float b=fract(z.y*1.4-uTime*.16);v=smoothstep(.05,.02,abs(abs(z.x)*.8+b-.62)-.06);}
          else{v=smoothstep(.45,.0,length(vec2(z.x*1.4,mod(z.y,1.6)-.8)))*.9;v+=smoothstep(.03,.0,abs(abs(z.x)-.36));}
          vec3 c2=mix(trim,mix(uTrimB,uTrimA,step(.5,vI.y)),q.y);float e=smoothstep(.5,.44,abs(q.x))*smoothstep(.5,.47,abs(q.y-.5));col=lit(vec3(.02),N,E,.8,.3)+(c2*.07+mix(c2,vec3(1.),.15)*v*1.9)*e*mix(1.,.5,uDay);
          gl_FragColor=vec4(fogged(col,vW),1.);return;}
        if(k>2.5&&k<3.5){col=vec3(.03)+vec3(1.,.1,.08)*7.*smoothstep(.93,.98,vU.y/vS.y)*(.35+.65*smoothstep(.2,.9,sin(uTime*2.2+sd)));gl_FragColor=vec4(fogged(col,vW),1.);return;}
        vec3 conc=mix(uBase,uBase*vec3(1.25,1.1,1.05),h1(sd));
        if(up>.01||k>4.5||(k>.5&&k<1.5)){float gn=n2(vW.xz*.35)*.5+n2(vW.xz*1.9)*.25;vec3 r=lit(mix(uRoof,conc,step(4.5,k))*(.65+.5*gn),N,E,.42,.0);r=(r+uRoof*2.2*pts(vW,N))*shade(vW+N*.08);
          if(k>.5&&k<1.5){float s=band(vU.y-vS.y*.5,.16,fw.y);r+=trim*3.2*s*ns*(1.-up);}
          col=r;if(up<=.01){col*=.55+.45*smoothstep(0.,12.,vW.y);gl_FragColor=vec4(fogged(col,vW),1.);return;}}
        if(up<.99){
          // four kinds of building: glass curtain wall, punched windows, long bands, and dark glass with fins
          float st=fract(sd*7.77);bool gl=st<.36,pu=st>=.36&&st<.66,bd=st>=.66&&st<.84;float F=pu?3.4:3.8,B=gl?1.7:pu?2.7:bd?3.4:2.1;float shop=step(vW.y,4.8)*step(vW.y-vU.y,.5);if(shop>.5){F=4.8;B=5.2;}
          float y=uv.y,x=uv.x+B*50.*.5;float fi=floor(y/F),cx=floor(x/B);vec2 q=vec2(x-(cx+.5)*B,y-(fi+.5)*F);vec2 hw=vec2(B*.5,F*.5)-(gl?vec2(.05,.3):pu?vec2(.62,.72):bd?vec2(.04,.95):vec2(.1,.2));if(shop>.5){hw=vec2(B*.5-.22,1.75);q.y+=.45;}
          float px=max(far,.004);float bx=boxy(q,hw,pu?.12:.03);float inn=smoothstep(px*.7,-px*.7,bx);float near=clamp(1.5-far*.55,0.,1.);
          float nr=gl?3.:pu?1.:bd?2.:4.;if(shop>.5)nr=1.;float rm=floor(cx/nr);float id=h2(vec2(rm+floor(sd*31.),fi+7.)),id2=h2(vec2(fi+3.,rm*1.7+sd));float busy=.16+.30*fract(sd*3.7);float whole=step(.90,h1(fi*1.3+sd*5.));float on=max(step(id,busy),whole*step(id,.86))*ns;if(shop>.5)on=step(id,.8)*max(ns,.25);
          vec3 wc=mix(uWinA,uWinB,smoothstep(.62,.8,id2)*.85+whole*.1);if(shop>.5)wc=mix(vec3(1.,.82,.6),mix(uTrimA,uTrimB,id2),.45);
          vec3 T=normalize(vec3(N.z,0.,-N.x)+1e-5),V=-E;vec3 dr=vec3(dot(V,T),V.y,max(-dot(V,N),.02));vec2 rs=vec2(B*nr,F);vec2 rp=vec2(x-rm*nr*B,y-fi*F);
          vec3 li=wc*(.5+1.7*id2*id2);if(far<.5){float cur=step(.6,fract(id2*13.))*(1.-shop);vec3 rmc=room(rp,rs,dr,wc,id2)*(.7+1.9*id2*id2);float cl=.5+.5*sin(x*9.+id*40.);float ck=cur*smoothstep(.0,.12,abs(rp.x/rs.x-.5)-.5+.30+.4*fract(id2*29.));rmc=mix(rmc,wc*(.75+.35*cl),ck*.85);li=mix(rmc,li*.8,smoothstep(.12,.5,far));}
          vec3 R=reflect(-E,N+(vec3(h1(cx+fi*9.),h1(cx*3.+fi),h1(cx*7.-fi))-.5)*.035*near);float fr=.05+.95*pow(clamp(1.-dot(N,E),0.,1.),4.);vec3 rf=env(R);float az=atan(R.z,R.x)*2.6;float sk=.16+.12*sin(az*2.1+sd)+.08*sin(az*5.3+sd*2.)+.05*step(.5,fract(az*1.7));rf=mix(rf*.35+uHorC*.05,rf,smoothstep(sk-.05,sk+.05,R.y));
          vec3 glass=uBase*.035+uDay*uWinA*.14+on*li/(1.+.35*max(li.r,max(li.g,li.b)))+rf*mix(fr,min(1.,fr*2.+.12),uDay)*1.25;
          // the building itself: stone and metal with depth around every opening
          float gr=n2(vec2(uv.x*.7,uv.y*.09)+sd)*.5+n2(uv*2.7)*.25;vec3 mat=(gl?vec3(.16):bd?conc*.75:pu?conc:vec3(.1))*(.62+.6*gr);vec3 Nw=normalize(N+(T*sign(q.x)*smoothstep(.16,.0,abs(abs(q.x)-hw.x-.08))+vec3(0.,sign(q.y),0.)*smoothstep(.16,.0,abs(abs(q.y)-hw.y-.08)))*.55*near);
          vec3 wallc=lit(mat,Nw,E,gl?.7:.35,gl?.5:0.);wallc*=1.-.35*smoothstep(.35,.0,q.y-hw.y)*step(hw.y,q.y)*near;wallc+=mat*wc*on*.5*exp(-max(bx,0.)*2.6)*near;
          float rev=smoothstep(.0,.45,-bx);glass*=mix(1.,.55+.45*rev,near*(pu?1.:.5));
          float cov=(hw.x*2./B)*(hw.y*2./F);vec3 avg=mix(wallc,uBase*.035+wc*(busy*.8+.08*whole)*1.5*ns+rf*fr,cov);vec3 s=mix(avg,mix(wallc,glass,inn),near);
          s+=(mat*1.3+.05)*pts(vW,Nw)*mix(1.,.45,inn);s*=mix(1.,shade(vW+N*.1),.8);
          float ty=vS.y-vU.y;float strip=step(.8,fract(sd*2.3))*step(24.,vS.y);float sw=band(abs(uv.x)-vU.z*.62,.09,fw.x);s+=trim*(4.2*sw+.3*exp(-abs(abs(uv.x)-vU.z*.62)*1.5))*ns*strip;
          s+=trim*(4.*band(ty-1.1,.1,fw.y)+.4*exp(-abs(ty-1.1)*.7))*ns*step(.6,fract(sd*4.1));if(shop>.5){float sg=band(uv.y-4.25,.14,fw.y);s+=mix(uTrimA,uTrimB,step(.5,id2))*sg*3.*ns*step(.35,fract(id*7.));}
          s*=.6+.4*smoothstep(0.,14.,vW.y);s+=mat*vec3(1.,.66,.36)*.55*ns*exp(-vW.y/5.)*(1.-inn*.8);col=mix(s,col,up);
        }
        gl_FragColor=vec4(fogged(col,vW),1.);}`,
  });
  const put = (list, geo) => { const N = list.length, P = new Float32Array(N * 3), S = new Float32Array(N * 3), I = new Float32Array(N * 4); list.forEach((b, i) => { P.set([b.x0, b.y0, b.z0], i * 3); S.set([b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0], i * 3); I.set([b.seed, b.mix, b.kind, b.rad ?? -1], i * 4); }); geo.list = list; geo.setAttribute('aPos', new THREE.InstancedBufferAttribute(P, 3)); geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(S, 3)); geo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(I, 4)); geo.instanceCount = N; const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; grp.add(m); (city.geos ||= []).push(geo); };
  const all = city.boxes.filter((b) => b.kind !== 9).concat(city.deco); put(all.filter((b) => b.kind < 2), tower(5, 2)); put(all.filter((b) => b.kind >= 2 && b.kind !== 6), tower(3, 2)); put(all.filter((b) => b.kind === 6), tower(1, 0));

  if (city.rails?.length) { // rails: thin glowing tubes with light running along them
    const K = 14, Q = 7, P = [], N = [], T2 = [], I = [], p = V(), q = V(); for (const R of city.rails) { const base = P.length / 3; for (let i = 0; i <= K; i++) { city.railAt(R, i / K, p); for (let a = 0; a <= Q; a++) { const an = (a / Q) * Math.PI * 2, c = Math.cos(an), s = Math.sin(an); q.set(R.ax ? 0 : c, s, R.ax ? c : 0); P.push(p.x + q.x * 0.13, p.y - 0.1 + q.y * 0.13, p.z + q.z * 0.13); N.push(q.x, q.y, q.z); T2.push((R.a + (R.b - R.a) * i / K)); } } for (let i = 0; i < K; i++) for (let a = 0; a < Q; a++) { const e = base + i * (Q + 1) + a, f = e + Q + 1; I.push(e, f, e + 1, e + 1, f, f + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('al', new THREE.Float32BufferAttribute(T2, 1)); g.setIndex(I);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: 'attribute float al;varying float vA;varying vec3 vN,vW;void main(){vA=al;vN=normal;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: `precision highp float;varying float vA;varying vec3 vN,vW;uniform float uTime,uDay;uniform vec3 uTrimA;${LIGHT}${FOG}void main(){float w=pow(.5+.5*sin(vA*.22-uTime*5.),6.);gl_FragColor=vec4(fogged(mix(vec3(.25,1.,.55),vec3(.8,1.,.9),w)*(.9+2.6*w)*mix(1.,.5,uDay),vW),1.);}` })); m.frustumCulled = false; grp.add(m);
  }
  const world = 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: U, vertexShader: world,
    fragmentShader: `precision highp float;varying vec3 vW;uniform vec3 uGround,uTrimA,uTrimB,uHero;uniform float uTime,uHalf,uDay;${LIGHT}${HASH}${FOG}
      const float P=${PITCH}.;
      vec3 cars(float a,float al,float dir,float id,float fw){float w=smoothstep(.95,.3,abs(a));float s=al*dir-uTime*(17.+8.*h1(id));float c=floor(s/38.);float on=step(.4,h1(c*1.7+id*7.));float f=fract(s/38.)*38.;vec3 h=vec3(1.,.93,.8)*exp(-abs(f-30.)*1.6)*2.2+vec3(1.,.93,.8)*.32*exp(-max(f-30.,0.)*.22)*step(30.,f);vec3 t=vec3(1.,.09,.06)*(exp(-abs(f-25.)*1.8)*2.2+.28*exp(-max(25.-f,0.)*.16)*step(f,25.));return (h+t)*on*w;}
      void main(){vec2 p=vW.xz+uHalf;vec2 m=mod(p,P);vec2 s=min(m,P-m);vec2 id=floor((p+P*.5)/P);float fw=max(fwidth(p.x),fwidth(p.y))+.002;float near=clamp(1.3-fw*.5,0.,1.),ns=1.-uDay;
        float mn=min(s.x,s.y);float road=smoothstep(12.1+fw,11.9-fw,mn);float n=n2(p*.16)*.45+n2(p*.7)*.3+(n2(p*4.)*.15+n2(p*19.)*.22)*near;float crk=smoothstep(.035,.0,abs(n2(p*.33+n2(p*1.1)*.6)-.5))*near;float wet=smoothstep(.42,.72,n2(p*.07+3.)*.7+n2(p*.31)*.4)*(1.-uDay*.7);
        vec3 E=normalize(uCam-vW);vec3 N=normalize(vec3((n2(p*1.7)-.5)*.05*(1.-wet),1.,(n2(p*1.7+9.)-.5)*.05*(1.-wet)));vec3 alb=mix(uGround*(1.5+.5*n),uGround*(1.0+.7*n),road);
        alb*=1.-.4*crk*road;vec2 tl=abs(fract(p/2.)-.5)*2.;alb*=1.-.22*(1.-road)*near*smoothstep(.93,.99,max(tl.x,tl.y));
        bool nx=s.x<s.y;float a=nx?s.x:s.y,al=nx?p.y:p.x,o=nx?s.y:s.x;vec2 sg=vec2(m.x<P*.5?1.:-1.,m.y<P*.5?1.:-1.);
        float mark=0.;if(o>15.){mark=smoothstep(.13+fw,.13-fw*.2,abs(a))*smoothstep(.0,.06,.5-abs(fract(al/8.)-.5)-.24);}mark+=smoothstep(.1+fw,.1,abs(mn-11.3))*step(15.,o);float zb=step(12.6,o)*step(o,15.4)*step(a,10.5);mark+=zb*smoothstep(.0,.08+fw,.25-abs(fract(a/1.7)-.5));
        alb=mix(alb,vec3(.5),clamp(mark,0.,1.)*road*.42*near);
        vec3 c=lit(alb,N,E,.2,0.);float sh=shade(vec3(vW.x,.06,vW.z));c+=(alb*2.4+.02)*pts(vW,vec3(0.,1.,0.));float fr=.03+.97*pow(clamp(1.-E.y,0.,1.),5.);vec3 R=reflect(-E,N);vec3 ev=env(vec3(R.x,abs(R.y)*.7+.05,R.z));ev=mix(vec3(dot(ev,vec3(.33))),ev,.6);c=c*.62+ev*fr*mix(.10,.62,wet)*(.4+.6*road);
        // pools of lamplight, and their streaks on wet road
        vec2 lp=vec2(nx?a:o,0.);float ll=mod(al+8.,16.)-8.;float dl=length(vec2(mn-12.6,ll));float lm=smoothstep(11.,21.,o);c+=vec3(1.,.68,.38)*ns*lm*(alb*3.4*exp(-dl*dl*.028)+.5*wet*fr*exp(-dl*.35));
        if(o>12.&&road>.01){float dir=nx?sg.x:sg.y;float L=step(5.8,a);float ln=a-(L>.5?8.4:3.2);c+=cars(ln,al,dir,(nx?id.x:id.y+40.)*4.+L+dir*2.,fw)*road*(ns*.9+.1)*smoothstep(105.,150.,distance(vW.xz,uCam.xz));}
        c*=mix(1.,sh,.9);
        gl_FragColor=vec4(fogged(c,vW),1.);}`,
  })); ground.frustumCulled = false; grp.add(ground);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 20), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `precision highp float;varying vec3 vD;uniform vec3 uTop,uHor,uSun,uFog;uniform float uDay,uTime;${HASH}
      void main(){vec3 d=normalize(vD);float y=max(d.y,0.);vec3 md=normalize(vec3(.55,.34,-.75));float a=acos(clamp(dot(d,md),-1.,1.));
        vec3 c=mix(uHor,uTop,pow(clamp(y*1.5,0.,1.),.5));c=mix(mix(uFog,uHor,.4),c,smoothstep(-.03,.2,d.y));
        vec2 q=d.xz/(d.y+.22)*1.5+uTime*.004;float cl=n2(q)*.5+n2(q*2.1+3.)*.28+n2(q*4.3)*.14+n2(q*9.)*.08;cl=smoothstep(.42,.86,cl)*smoothstep(.02,.22,d.y);
        vec2 sp=vec2(atan(d.z,d.x)*70.,d.y*70.);vec2 sf=fract(sp)-.5;float h=h2(floor(sp));float st=smoothstep(.22,.0,length(sf+(vec2(h,fract(h*57.))-.5)*.5))*step(.93,h);c+=st*(.5+1.5*fract(h*91.))*(1.-uDay)*smoothstep(.12,.5,d.y)*(1.-cl);
        float R=uDay>.5?.05:.105;float disc=smoothstep(R+.002,R-.002,a);float cr=.8+.2*n2(d.xy*34.)-.16*smoothstep(.4,.7,n2(d.yz*15.+4.));c=mix(c,uSun*mix(cr*1.15,4.,uDay),disc);c+=uSun*(.34*exp(-a*7.)+.12*exp(-a*2.2));
        c=mix(c,mix(uHor*1.1,uSun*(.32+.55*uDay),.25+.7*exp(-a*2.4)),cl*mix(.55,.8,uDay));
        gl_FragColor=vec4(c,1.);}`,
  })); sky.frustumCulled = false; sky.renderOrder = 10; grp.add(sky);

  city.cars = makeCars(U); grp.add(city.cars.mesh); if (city.rain) grp.add(makeRain(U));
  // City limit: a soft curtain of light that appears only up close.
  const lm = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: world,
    fragmentShader: 'varying vec3 vW;uniform vec3 uHero,uTrimB;uniform float uTime;void main(){float d=distance(vW,uHero);float a=1.-smoothstep(4.,42.,d);if(a<=0.)discard;float w=.5+.5*sin(d*1.1-uTime*5.);float l=.5+.5*sin((vW.x+vW.z)*1.3+sin(vW.y*.4+uTime)*1.4);gl_FragColor=vec4(uTrimB*(w*w*w*.3+l*l*.09+.015)*a*a,1.);}',
  }), H = city.limit;
  for (let k = 0; k < 4; k++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(H * 2, 260), lm); w.position.set(k === 0 ? H : k === 1 ? -H : 0, 130, k === 2 ? H : k === 3 ? -H : 0); if (k < 2) w.rotation.y = Math.PI / 2; w.renderOrder = 20; grp.add(w); }
}

// Real traffic close to you: rounded cars that catch the light, with lamps that sweep the road.
const CARN = 64;
function makeCars(U) {
  const P = [], N = [], K = [], I = [], pill = (cx, cy, cz, sx, sy, sz, k, tap = 1) => { const n = 7, m = 10, b = P.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const a = (i / n) * Math.PI, t = (j / m) * Math.PI * 2, q = (v) => Math.sign(v) * Math.abs(v) ** 0.42; let x = q(Math.sin(a)) * q(Math.cos(t)), z = q(Math.sin(a)) * q(Math.sin(t)), y = q(Math.cos(a)); const f = y > 0 ? 1 - (1 - tap) * y : 1; N.push(...V(Math.sin(a) * Math.cos(t) / sx, Math.cos(a) / sy, Math.sin(a) * Math.sin(t) / sz).normalize().toArray()); P.push(cx + x * sx * f, cy + y * sy, cz + z * sz * f); K.push(k); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = b + i * (m + 1) + j, c = a + m + 1; I.push(a, a + 1, c, a + 1, c + 1, c); } };
  pill(0, 0.72, 0, 0.98, 0.42, 2.25, 0, 0.94); pill(0, 1.22, -0.2, 0.82, 0.4, 1.25, 1, 0.76); for (const x of [-0.68, 0.68]) { pill(x, 0.78, 2.18, 0.2, 0.1, 0.12, 2); pill(x, 0.82, -2.18, 0.24, 0.08, 0.1, 3); for (const z of [-1.4, 1.4]) pill(x * 1.28, 0.36, z, 0.14, 0.36, 0.36, 4); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('kd', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); const at = new THREE.InstancedBufferAttribute(new Float32Array(CARN * 4), 4), co = new THREE.InstancedBufferAttribute(new Float32Array(CARN * 3), 3); at.setUsage(THREE.DynamicDrawUsage); co.setUsage(THREE.DynamicDrawUsage); g.setAttribute('at', at); g.setAttribute('co', co); g.instanceCount = 0;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'attribute float kd;attribute vec4 at;attribute vec3 co;varying vec3 vN,vW,vC;varying float vK;void main(){float c=cos(at.w),s=sin(at.w);mat2 R=mat2(c,-s,s,c);vec3 p=position;p.xz=R*p.xz;vN=normal;vN.xz=R*vN.xz;vW=p+at.xyz;vC=co;vK=kd;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}', fragmentShader: `precision highp float;varying vec3 vN,vW,vC;varying float vK;uniform float uDay;${LIGHT}${FOG}void main(){vec3 N=normalize(vN),E=normalize(uCam-vW);vec3 a=vK<.5?vC:vec3(.02);float ns=1.-uDay;vec3 c=lit(a,N,E,.9,.35)+(a*1.4+.04)*pts(vW,N);c*=.55+.45*smoothstep(.2,1.,vW.y);c*=mix(1.,shade(vW+N*.05),.8);if(vK>1.5&&vK<2.5)c=vec3(1.,.94,.82)*(7.*ns+.8);if(vK>2.5&&vK<3.5)c=vec3(1.,.06,.03)*(4.5*ns+.5);if(vK>3.5)c=vec3(.012);gl_FragColor=vec4(fogged(c,vW),1.);}` })); m.frustumCulled = false; m.renderOrder = 1; return { mesh: m, g, at, co };
}
const PAINT = [[0.5, 0.52, 0.56], [0.04, 0.045, 0.06], [0.42, 0.05, 0.05], [0.07, 0.13, 0.32], [0.55, 0.42, 0.1], [0.62, 0.64, 0.68]], h1 = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
export function driveCars(city, cam, t, fx) {
  const C = city.cars; let n = 0; const R = 128, S = 38, half = city.half, seen = []; for (const v of [0, 1]) for (let i = 0; i <= city.n; i++) { const mid = -half + i * PITCH, across = v ? cam.z : cam.x, al = v ? cam.x : cam.z; if (Math.abs(mid - across) > R) continue; for (const [o, d] of [[-8.4, 1], [-3.2, 1], [3.2, -1], [8.4, -1]]) { const id = i * 9.7 + v * 113 + o, sp = 13 + 7 * h1(id), run = t * sp; for (let k = Math.ceil(((al - R) * d - run) / S - (d < 0 ? 7 : 0)); k <= ((al + R) * d - run) / S + (d < 0 ? 7 : 0); k++) { if (h1(k * 1.7 + id) < 0.55) continue; const s = (k * S + run + 14 * h1(k + id)) * d; if (Math.abs(s - al) > R || Math.abs(s) > half + 10 || n >= CARN) continue; const lane = mid + (v ? -o : o); seen.push([v ? s : lane, v ? lane : s, v ? (d > 0 ? Math.PI / 2 : -Math.PI / 2) : d > 0 ? 0 : Math.PI, h1(k * 3.3 + id)]); n++; } } }
  seen.forEach((c, i) => { C.at.setXYZW(i, c[0], 0, c[1], c[2]); const p = PAINT[(c[3] * PAINT.length) | 0]; C.co.setXYZ(i, ...p); }); C.g.instanceCount = n; C.at.needsUpdate = C.co.needsUpdate = true; city.traffic = seen; if (fx && city.theme.light < 0.9) for (const c of seen) { const s = Math.sin(c[2]), k = Math.cos(c[2]); if (Math.hypot(c[0] - cam.x, c[1] - cam.z) < 100) { fx.floorGlow(c[0] + s * 8, c[1] + k * 8, 3.4, 7.5, c[2], 1, 0.86, 0.66, 0.34); fx.floorGlow(c[0] - s * 3.6, c[1] - k * 3.6, 2.2, 2.6, c[2], 1, 0.05, 0.03, 0.5); } }
}
// Rain falls in a box that moves with the camera.
function makeRain(U) {
  const n = 900, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('r', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map(() => Math.random()), 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'attribute vec4 r;uniform float uTime;uniform vec3 uCam;varying float a;void main(){vec3 b=vec3(44.,34.,44.);vec3 p=r.xyz*b;p.y-=uTime*(46.+14.*r.w);p.x+=uTime*5.;p=mod(p-uCam,b)-b*.5+uCam;vec3 d=normalize(vec3(-.09,1.,0.));vec3 s=normalize(cross(d,p-uCam));float l=length(p-uCam);a=smoothstep(1.5,5.,l)*smoothstep(24.,12.,l)*position.y*step(.1,p.y);p+=s*position.x*.011+d*position.y*(1.1+.5*r.w);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'varying float a;uniform vec3 uHorC;void main(){gl_FragColor=vec4((uHorC*.6+vec3(.16,.19,.24))*a*.7,1.);}' })); m.frustumCulled = false; m.renderOrder = 34; return m;
}
