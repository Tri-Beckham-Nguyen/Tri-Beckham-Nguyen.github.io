/* Flame in the cut-open burner, hot gas behind it and the jet, for the turbofan's working view. Illustration, and the page says so: no number comes from here.
   Places are read off the drawn section (metres, x along the shaft, front is +x): flame tube, gas path past the turbines, nozzle exit.
   Light is only added, never alpha: the canvas is premultiplied, so a glow shows over the page's dark ground too. */
const NOISE = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return .55*n3(p)+.28*n3(p*2.1+3.)+.17*n3(p*4.3+7.);}
vec3 hot(float t){return mix(mix(vec3(.55,.05,.0),vec3(1.,.36,.05),smoothstep(0.,.45,t)),vec3(1.,.86,.62),smoothstep(.45,1.,t));}`;
export function makeBurn(THREE, group) {
  const U = { T: { value: 0 }, heat: { value: 0 }, press: { value: 0 }, on: { value: 0 } }, all = [];
  const mat = (vertexShader, fragmentShader, more = {}) => new THREE.ShaderMaterial({ uniforms: U, vertexShader, fragmentShader: NOISE + fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, ...more });
  const add = (g, m, order) => { const x = new THREE.Mesh(g, m); x.renderOrder = order; x.frustumCulled = false; group.add(x); all.push(x); return x; };
  const grid = (nu, nv, at) => { const pos = [], uv = [], ix = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { pos.push(...at(i / nu, j / nv)); uv.push(i / nu, j / nv); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g; };
  const mix = (a, b, t) => a + (b - a) * t, VS = 'varying vec2 u; varying vec3 q; void main(){ u = uv; q = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
  /* the flame: thin leaves through the shaft line, fanned a little way back into the kept half, top and bottom */
  const SHEETS = 6, flame = mat(VS, `varying vec2 u; varying vec3 q; uniform float T, heat, press, on;
void main(){ float x = u.x, y = u.y * 2. - 1., len = mix(.5, 1., heat); float a = fbm(vec3(x * 5. - T * 5., y * 2.2, atan(q.z, q.y) * 9. + T)), b = fbm(vec3(x * 11. - T * 9., y * 5., T * 1.7));
  float wide = mix(.35, .95, smoothstep(0., .3, x)) * mix(.75, 1., heat), body = smoothstep(wide, wide * .15, abs(y + (a - .5) * .7)) * smoothstep(0., .05, x), tail = 1. - smoothstep(len * .55, len * 1.12, x + (a - .5) * .5);
  float f = body * mix(.35, 1., tail) * (.55 + .9 * b); float root = smoothstep(.22, .02, x) * smoothstep(.6, .0, abs(y)); vec3 c = hot(clamp(f * mix(.75, 1.15, heat), 0., 1.)) * f + vec3(.12, .3, 1.) * root * .8;
  gl_FragColor = vec4(c * on * mix(.6, 1., heat) * ${(3.8 / SHEETS).toFixed(3)}, 1.); }`);
  for (const s of [1, -1]) for (let k = 0; k < SHEETS; k++) { const w = 0.006 + k * 0.075, cy = s * Math.cos(w), cz = -Math.sin(w); add(grid(24, 8, (i, j) => { const x = -2.19 - 0.225 * i, r = mix(mix(0.291, 0.272, i), mix(0.361, 0.322, i), j); return [x, r * cy, r * cz]; }), flame, 900); }
  /* hot gas past the turbines: one surface half way up the passage, in the kept half only */
  const way = [[-2.42, 0.295], [-2.61, 0.295], [-2.75, 0.315], [-3.0, 0.375], [-3.34, 0.43], [-3.6, 0.45], [-4.02, 0.4]], rAt = (x) => { for (let i = 1; i < way.length; i++) if (x >= way[i][0]) { const [a, b] = [way[i - 1], way[i]]; return mix(a[1], b[1], (x - a[0]) / (b[0] - a[0])); } return way[way.length - 1][1]; };
  add(grid(48, 40, (i, j) => { const x = mix(-2.42, -4.02, i), r = rAt(x), w = Math.PI * j; return [x, r * Math.cos(w), -r * Math.sin(w) - 0.002]; }), mat(VS, `varying vec2 u; varying vec3 q; uniform float T, heat, on;
void main(){ float a = fbm(vec3(q.x * 3. + T * 6., u.y * 26., T * .6)); float t = mix(.62, .22, u.x) * mix(.6, 1., heat); gl_FragColor = vec4(hot(t) * (.35 + .9 * a) * mix(.42, .03, smoothstep(0., .8, u.x)) * mix(.35, 1., heat) * on, 1.); }`), 901);
  /* the jet: a short pale haze that leaves as a ring between the nozzle lip and the cone, in the kept half only. Lip (x -4.00, radius 0.44) and cone (0.33 at -3.70 to 0.033 at -4.30) are read off the model.
     No flame here: this engine has no afterburner */
  const X0 = -4.0, LEN = 1.3, box = new THREE.BoxGeometry(LEN, 1.2, 0.6); box.translate(X0 - LEN / 2, 0, -0.302);
  add(box, mat('varying vec3 q; varying vec3 e; void main(){ q = position; e = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `varying vec3 q; varying vec3 e; uniform float T, heat, press, on;
float cone(float x){ return max(0., .33 - .495 * (x + ${(-3.7 - X0).toFixed(2)} ) ); }
void main(){ vec3 d = normalize(q - e), lo = vec3(${(X0 - LEN).toFixed(3)}, -.6, -.602), hi = vec3(${X0.toFixed(3)}, .6, -.002), a = (lo - e) / d, b = (hi - e) / d, g = max(a, b); float edge = smoothstep(.012, .045, length(q.yz) - cone(${X0.toFixed(3)} - q.x)); if (edge <= 0.) discard; /* at the cone's wall a step could land behind the wall and add haze the wall hides: seen as a dotted ring */ float t0 = length(q - e), t1 = min(min(g.x, g.y), g.z); if (t1 <= t0) discard;
  const int N = 20; float st = (t1 - t0) / float(N), t = t0 + st * h3(vec3(gl_FragCoord.xy, 1.)), sum = 0., len = mix(.5, 1.05, press);
  for (int i = 0; i < N; i++, t += st) { vec3 p = e + d * t; float x = ${X0.toFixed(3)} - p.x, r = length(p.yz), c = cone(x); if (r < c) break;
    float k = x / len, inner = mix(c + .015, .0, smoothstep(.55, 1., k)), outer = .425 + .05 * k;
    sum += smoothstep(inner - .03, inner + .05, r) * smoothstep(outer + .05, outer - .09, r) * pow(max(0., 1. - k), 1.6) * (.92 + .16 * n3(vec3(p.x * 2. + T * 3., p.yz * 2.))) * st; }
  gl_FragColor = vec4(vec3(.66, .74, .84) * sum * edge * on * mix(.28, .6, heat), 1.); }`, { side: THREE.FrontSide }), 902);
  /* light inside the flame tube and on the first turbine blades: it reaches 0.17 m, short of the compressor and the shaft. And the soft halo a camera would see */
  const lamps = [1, -1].map((s) => { const l = new THREE.PointLight(0xff7a2a, 0, 0.17, 1.2); l.position.set(-2.345, s * 0.31, 0.02); group.add(l); return l; });
  const halo = mat('varying vec2 u; uniform float heat; void main(){ u = uv * 2. - 1.; vec4 c = modelViewMatrix * vec4(position, 1.); c.xy += u * .16; gl_Position = projectionMatrix * c; }', 'varying vec2 u; uniform float heat, on, T; void main(){ float r = length(u), f = pow(max(0., 1. - r), 2.6); gl_FragColor = vec4(vec3(1., .42, .1) * f * on * mix(.2, .5, heat) * (.94 + .12 * n3(vec3(T * 6., 0., 0.))), 1.); }', { depthTest: false });
  for (const s of [1, -1]) { const g = new THREE.PlaneGeometry(1, 1); for (let i = 0; i < 4; i++) g.attributes.position.setXYZ(i, -2.29, s * 0.315, 0); add(g, halo, 903); }
  return { all, set(on, heat, press, T) { U.on.value = on; U.heat.value = heat; U.press.value = press; U.T.value = T; const v = on > 0.002; for (const m of all) m.visible = v; const fl = 0.92 + 0.08 * Math.sin(T * 21) * Math.sin(T * 13.7); for (const l of lamps) l.intensity = on * (0.25 + 1.5 * heat) * fl; } };
}
