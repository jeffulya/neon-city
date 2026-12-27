// How the city is drawn: rounded glass towers with real rooms behind the windows, wet streets, sky.
import { THREE, V } from './util.js';
import { LIGHT } from './body.js';
import { PITCH } from './city.js';

// One rounded tower shape. Corner size is set per building, so corners stay round at any size.
function tower(K, bev) {
  const A = [], B = [], I = [], rings = [[0, 0, 0], [1, 0, 0]]; for (let i = 1; i <= bev; i++) rings.push([1, (i / bev) * Math.PI / 2, 0]); rings.push([1, Math.PI / 2, 1]);
  const cols = []; for (let f = 0; f < 4; f++) { for (let i = K; i >= 0; i--) cols.push([f, -1, (i / K) * Math.PI / 4]); for (let i = 0; i <= K; i++) cols.push([f, 1, (i / K) * Math.PI / 4]); }
  for (const r of rings) for (const c of cols) { A.push(...c); B.push(...r); } const n = cols.length, w = n / 4;
  for (let r = 0; r < rings.length - 1; r++) for (let c = 0; c < n; c++) { if (c % w === w - 1) continue; const a = r * n + c, b = a + n; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(A, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(B, 3)); g.setIndex(I); return g;
}

const HASH = `float h1(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
  float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
const FOG = `uniform vec3 uFog,uCam,uHor;uniform float uFar;
  vec3 fogged(vec3 c,vec3 w){vec3 v=w-uCam;float d=length(v);float f=1.-exp(-pow(d*uFar,1.3)*1.75);f*=mix(1.05,.62,smoothstep(10.,150.,w.y));float g=(1.-exp(-d*.011))*exp(-max(w.y,0.)/16.)*.34;vec3 fc=mix(uFog,uHor,.35+.45*pow(max(dot(v/d,uSunD),0.),3.));return mix(c,fc,clamp(f+g*(1.-f),0.,1.));}`;

export function drawCity(city) {
  const T = city.theme, c = (h) => ({ value: new THREE.Color(h) }), grp = city.group = new THREE.Group();
  const U = city.U = { uTime: { value: 0 }, uCam: { value: V() }, uHero: { value: V() }, uFog: c(T.fog), uBase: c(T.base), uRoof: c(T.roof), uTrimA: c(T.trimA), uTrimB: c(T.trimB), uWinA: c(T.winA), uWinB: c(T.winB), uGround: c(T.ground), uTop: c(T.top), uHor: c(T.hor), uSun: c(T.sun), uDay: { value: T.light }, uHalf: { value: city.half }, uFar: { value: 1 / 560 }, uSunD: { value: V(0.55, 0.62, -0.55).normalize() }, uSunC: c(T.sunC), uSkyC: c(T.skyC), uGndC: c(T.gndC), uHorC: c(T.hor) };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `attribute vec3 aR,aPos,aSize;attribute vec4 aInfo;varying vec3 vN,vW;varying vec3 vU;flat varying vec3 vS,vI;
      void main(){float w=min(aSize.x,aSize.z),k=aInfo.z;float R=aInfo.w>=0.?aInfo.w:k>3.5&&k<4.5?w*.42:w*.46;float B=min(min(R*.8,aSize.y*.4),k<.5?1.5:.5);
        float f=position.x;vec2 n=f<.5?vec2(0,1):f<1.5?vec2(1,0):f<2.5?vec2(0,-1):vec2(-1,0);vec2 t=vec2(n.y,-n.x);vec2 h=aSize.xz*.5;float hn=abs(dot(n,h)),ht=abs(dot(t,h));
        vec2 d=n*cos(position.z)+t*position.y*sin(position.z);float ca=cos(aR.y),sa=sin(aR.y);vec2 q=n*(hn-R)+t*position.y*(ht-R)+d*(R-B*(1.-ca));if(aR.z>.5)q*=.001;
        float y=aR.x<.5?0.:aSize.y-B+B*sa;vN=normalize(vec3(d.x*ca,sa,d.y*ca)+(aR.z>.5?vec3(0.,9.,0.):vec3(0.)));vU=vec3(position.y*(ht-R+R*position.z),y,ht);vS=aSize;vI=aInfo.xyz;vW=aPos+vec3(h.x+q.x,y,h.y+q.y);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `precision highp float;varying vec3 vN,vW,vU;flat varying vec3 vS,vI;uniform vec3 uBase,uRoof,uTrimA,uTrimB,uWinA,uWinB;uniform float uTime,uDay;${LIGHT}${HASH}${FOG}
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
        if(up>.01||k>4.5||(k>.5&&k<1.5)){float gn=n2(vW.xz*.35)*.5+n2(vW.xz*1.9)*.25;vec3 r=lit(mix(uRoof,conc,step(4.5,k))*(.65+.5*gn),N,E,.42,.0);
          if(k>.5&&k<1.5){float s=band(vU.y-vS.y*.5,.16,fw.y);r+=trim*3.2*s*ns*(1.-up);}
          col=r;if(up<=.01){col*=.55+.45*smoothstep(0.,12.,vW.y);gl_FragColor=vec4(fogged(col,vW),1.);return;}}
        if(up<.99){
          // each floor is a ribbon of light with rounded ends; some towers carry waves, some are dark glass
          float st=fract(sd*7.77),fl=st<.4?4.4:st<.75?6.2:3.4;float y=uv.y+(st>.75?sin(uv.x*.16+sd)*1.6:0.);float fy=(fract(y/fl)-.5)*fl,fi=floor(y/fl);float near=clamp(1.45-far*.4,0.,1.);
          float L=(st<.75?9.:14.)*(.7+.6*h1(fi+sd*3.)),ox=h1(fi*1.7+sd)*L;float cx=floor((uv.x+ox)/L),lx=(uv.x+ox)-(cx+.5)*L;float id=h2(vec2(cx+floor(sd*31.),fi)),id2=h2(vec2(fi+3.,cx*1.7+sd));
          float hh=(st<.4?.95:st<.75?1.5:.55),hl=L*(.22+.24*id2)-hh;float dc=length(vec2(max(abs(lx)-hl,0.),fy))-hh;float on=smoothstep(.02,.0,id-(.20+.22*fract(sd*3.7)))*ns;
          vec3 wc=mix(uWinA,uWinB,smoothstep(.55,.85,id2));float inside=smoothstep(far*.7+.05,-far*.7-.05,dc);float body=.55+.45*smoothstep(-hh,hh,fy)+.35*exp(-abs(lx)/max(hl,.5));
          vec3 R=reflect(-E,N);float fr=.05+.95*pow(clamp(1.-dot(N,E),0.,1.),4.);vec3 rf=env(R);float az=atan(R.z,R.x)*2.6;float sk=.16+.12*sin(az*2.1+sd)+.08*sin(az*5.3+sd*2.);rf=mix(rf*.35+uHorC*.06,rf,smoothstep(sk-.12,sk+.12,R.y));
          vec3 dark=uBase*(.07+.05*st)+uDay*uWinA*.14;vec3 li=wc*(.30+.65*id*4.*(1.-id))*body;vec3 avg=wc*(.20+.22*fract(sd*3.7))*.17*ns;
          vec3 s=dark+mix(avg,on*(li*inside+wc*.12*exp(-max(dc,0.)*1.3)*smoothstep(0.,.8,min(fl*.5-abs(fy),L*.5-abs(lx)))),near)+rf*mix(fr,min(1.,fr*2.+.12),uDay)*1.35;
          float rib=smoothstep(.09+far,.02,abs(abs(fy)-fl*.5))*near;s=mix(s,lit(conc*.5,N,E,.8,.6),rib*.5);
          float ty=vS.y-vU.y;float strip=step(.7,fract(sd*2.3))*step(20.,vS.y);float sw=band(uv.x-sin(uv.y*.07+sd+uTime*.15)*vU.z*.55,.13,fw.x);s+=trim*(3.2*sw+.35*exp(-abs(uv.x-sin(uv.y*.07+sd+uTime*.15)*vU.z*.55)*1.2))*ns*strip;
          s+=trim*(4.*band(ty-1.2,.13,fw.y)+.5*exp(-abs(ty-1.2)*.55))*ns*step(.45,fract(sd*4.1));
          s*=.72+.28*smoothstep(0.,9.,vW.y);s+=(uGndC*1.6+vec3(1.,.6,.3)*.05*ns)*exp(-vW.y/8.)*.5;col=mix(s,col,up);
        }
        gl_FragColor=vec4(fogged(col,vW),1.);}`,
  });
  const put = (list, geo) => { const N = list.length, P = new Float32Array(N * 3), S = new Float32Array(N * 3), I = new Float32Array(N * 4); list.forEach((b, i) => { P.set([b.x0, b.y0, b.z0], i * 3); S.set([b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0], i * 3); I.set([b.seed, b.mix, b.kind, b.rad ?? -1], i * 4); }); geo.list = list; geo.setAttribute('aPos', new THREE.InstancedBufferAttribute(P, 3)); geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(S, 3)); geo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(I, 4)); geo.instanceCount = N; const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; grp.add(m); (city.geos ||= []).push(geo); };
  const all = city.boxes.filter((b) => b.kind !== 9).concat(city.deco); put(all.filter((b) => b.kind < 2), tower(7, 4)); put(all.filter((b) => b.kind >= 2 && b.kind !== 6), tower(3, 2)); put(all.filter((b) => b.kind === 6), tower(1, 0));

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
        float mn=min(s.x,s.y);float road=smoothstep(12.1+fw,11.9-fw,mn);float n=n2(p*.16)*.6+n2(p*.7)*.3+n2(p*4.)*.1*near;float wet=smoothstep(.42,.72,n2(p*.07+3.)*.7+n2(p*.31)*.4)*(1.-uDay*.7);
        vec3 E=normalize(uCam-vW);vec3 N=normalize(vec3((n2(p*1.7)-.5)*.05*(1.-wet),1.,(n2(p*1.7+9.)-.5)*.05*(1.-wet)));vec3 alb=mix(uGround*(1.5+.5*n),uGround*(.65+.5*n),road);
        vec2 tl=abs(fract(p/2.)-.5)*2.;alb*=1.-.22*(1.-road)*near*smoothstep(.93,.99,max(tl.x,tl.y));
        bool nx=s.x<s.y;float a=nx?s.x:s.y,al=nx?p.y:p.x,o=nx?s.y:s.x;vec2 sg=vec2(m.x<P*.5?1.:-1.,m.y<P*.5?1.:-1.);
        float mark=0.;if(o>15.){mark=smoothstep(.13+fw,.13-fw*.2,abs(a))*smoothstep(.0,.06,.5-abs(fract(al/8.)-.5)-.24);}mark+=smoothstep(.1+fw,.1,abs(mn-11.3))*step(15.,o);float zb=step(12.6,o)*step(o,15.4)*step(a,10.5);mark+=zb*smoothstep(.0,.08+fw,.25-abs(fract(a/1.7)-.5));
        alb=mix(alb,vec3(.5),clamp(mark,0.,1.)*road*.42*near);
        vec3 c=lit(alb,N,E,.2,0.);float fr=.03+.97*pow(clamp(1.-E.y,0.,1.),5.);vec3 R=reflect(-E,N);vec3 ev=env(vec3(R.x,abs(R.y)*.7+.05,R.z));ev=mix(vec3(dot(ev,vec3(.33))),ev,.6);c=c*.62+ev*fr*mix(.10,.62,wet)*(.4+.6*road);
        // pools of lamplight, and their streaks on wet road
        vec2 lp=vec2(nx?a:o,0.);float ll=mod(al+8.,16.)-8.;float dl=length(vec2(mn-12.6,ll));float lm=step(17.,o);c+=vec3(1.,.68,.38)*ns*lm*(alb*3.4*exp(-dl*dl*.028)+.5*wet*fr*exp(-dl*.35));
        if(o>12.&&road>.01){float dir=nx?sg.x:sg.y;float L=step(5.8,a);float ln=a-(L>.5?8.4:3.2);c+=cars(ln,al,dir,(nx?id.x:id.y+40.)*4.+L+dir*2.,fw)*road*(ns*.9+.1);}
        float hd=distance(vW.xz,uHero.xz);c*=1.-.6*exp(-hd*hd*.9)*exp(-uHero.y*.07);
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

  // City limit: a soft curtain of light that appears only up close.
  const lm = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: world,
    fragmentShader: 'varying vec3 vW;uniform vec3 uHero,uTrimB;uniform float uTime;void main(){float d=distance(vW,uHero);float a=1.-smoothstep(4.,42.,d);if(a<=0.)discard;float w=.5+.5*sin(d*1.1-uTime*5.);float l=.5+.5*sin((vW.x+vW.z)*1.3+sin(vW.y*.4+uTime)*1.4);gl_FragColor=vec4(uTrimB*(w*w*w*.8+l*l*.25+.06)*a*a,1.);}',
  }), H = city.limit;
  for (let k = 0; k < 4; k++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(H * 2, 260), lm); w.position.set(k === 0 ? H : k === 1 ? -H : 0, 130, k === 2 ? H : k === 3 ? -H : 0); if (k < 2) w.rotation.y = Math.PI / 2; w.renderOrder = 20; grp.add(w); }
}
