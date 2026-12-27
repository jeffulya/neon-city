// Final picture: smooth edges, light that glows, film-style contrast.
import { THREE } from './util.js';
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post {
  constructor(gl) {
    this.gl = gl; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad); this.L = []; this.samples = 4; this.float = !!gl.getContext().getExtension('EXT_color_buffer_float') || !!gl.getContext().getExtension('EXT_color_buffer_half_float');
    const m = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'precision highp float;varying vec2 u;' + fs, uniforms: u, depthTest: false, depthWrite: false });
    this.down = m('uniform sampler2D t;uniform vec2 px;uniform float first;vec3 g(vec2 o){vec3 c=texture2D(t,u+o*px).rgb;if(!(c.r+c.g+c.b<1e4))c=vec3(0.);c=clamp(c,0.,14.);if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.75,1.7,l)+.02;c/=1.+l*.06;}return c;}void main(){vec3 c=g(vec2(0.))*4.+g(vec2(-1.))+g(vec2(1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.));gl_FragColor=vec4(c/8.,1.);}', { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = m('uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(t,u+vec2(-2.,0.)*px).rgb+texture2D(t,u+vec2(2.,0.)*px).rgb+texture2D(t,u+vec2(0.,2.)*px).rgb+texture2D(t,u+vec2(0.,-2.)*px).rgb+2.*(texture2D(t,u+px).rgb+texture2D(t,u-px).rgb+texture2D(t,u+vec2(px.x,-px.y)).rgb+texture2D(t,u+vec2(-px.x,px.y)).rgb);gl_FragColor=vec4(c/12.*k,1.);}', { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }); this.up.blending = THREE.AdditiveBlending; this.up.transparent = true;
    this.fin = m(`uniform sampler2D t,b;uniform float ex,bl,vg,sp,asp;uniform vec3 tint;uniform float time;
      float n(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){vec2 d=u-.5;float r=dot(d,d);vec3 c=texture2D(t,u).rgb;if(!(c.r+c.g+c.b<1e4))c=vec3(.0);c=max(c,0.);
        if(sp>.02){vec2 o=d*sp*.02*smoothstep(.03,.4,r);vec3 q=c;for(int i=1;i<5;i++)q+=texture2D(t,u-o*float(i)*.5).rgb;c=mix(c,q/5.,smoothstep(.02,.16,r));}
        c+=texture2D(b,u).rgb*bl;c*=ex*tint*(1.-vg*smoothstep(.12,.62,r));
        vec3 x=c*.72;c=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.1);
        c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));gl_FragColor=vec4(c+(n(gl_FragCoord.xy)-.5)/200.,1.);}`, { t: { value: null }, b: { value: null }, ex: { value: 1.2 }, bl: { value: 0.8 }, vg: { value: 0.45 }, sp: { value: 0 }, asp: { value: 1 }, tint: { value: new THREE.Color(1, 1, 1) }, time: { value: 0 } });
  }
  size(w, h, samples) {
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); if (this.w === w && this.h === h && this.samples === samples && this.rt) return; this.w = w; this.h = h; this.samples = samples; this.rt?.dispose(); this.L.forEach((t) => t.dispose()); const type = this.float ? THREE.HalfFloatType : THREE.UnsignedByteType, o = { type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false };
    this.rt = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples }); this.L = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.L.push(new THREE.WebGLRenderTarget(a, b, o)); }
  }
  pass(mat, to, clear) { this.quad.material = mat; this.gl.setRenderTarget(to); this.gl.autoClear = clear; this.gl.render(this.sc, this.cam); }
  render(scene, cam, bloom = true) {
    const gl = this.gl; gl.setRenderTarget(this.rt); gl.autoClear = true; gl.render(scene, cam); let src = this.rt; const n = bloom ? 6 : 4;
    for (let i = 0; i < n; i++) { const D = this.down.uniforms; D.t.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.first.value = i ? 0 : 1; this.pass(this.down, this.L[i], true); src = this.L[i]; }
    for (let i = n - 1; i > 0; i--) { const U = this.up.uniforms; U.t.value = this.L[i].texture; U.px.value.set(1 / this.L[i].width, 1 / this.L[i].height); U.k.value = 0.86; this.pass(this.up, this.L[i - 1], false); }
    this.fin.uniforms.t.value = this.rt.texture; this.fin.uniforms.b.value = this.L[0].texture; this.pass(this.fin, null, true); gl.autoClear = true;
  }
}
