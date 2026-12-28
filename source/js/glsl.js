// Shader snippets shared by the worlds.
export const HASH = `float h1(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
  float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
export const FOG = `uniform vec3 uFog,uCam,uHor;uniform float uFar,uW;uniform vec4 uWave;uniform vec3 uWaveC;
  vec3 fogged(vec3 c,vec3 w){if(uWave.w>.001){float wd=length(w.xz-uWave.xy)-uWave.z;c+=uWaveC*uWave.w*smoothstep(10.,60.,wd+uWave.z)*(exp(-abs(wd)*.16)+.30*exp(min(wd,0.)*.022)*step(wd,0.)*(.35+.65*smoothstep(0.,30.,w.y)));}vec3 v=w-uCam;float d=length(v);float f=1.-exp(-pow(d*uFar,1.3)*1.75);f*=mix(1.05,.62,smoothstep(10.,150.,w.y));float g=(1.-exp(-d*.011))*exp(-max(w.y,0.)/16.)*.34;vec3 fc=mix(uFog,uHor,.35+.45*pow(max(dot(v/d,uSunD),0.),3.));f=max(f,smoothstep(uW*.5-120.,uW*.5-24.,max(abs(v.x),abs(v.z)))*.97);return mix(c,fc,clamp(f+g*(1.-f),0.,1.));}`;
