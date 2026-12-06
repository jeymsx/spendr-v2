/**
 * The year story's field of heat, drawn by WebGL: five shapes, each a value
 * from 0 (ground) to 1 (hottest) at every point, mapped through a chapter's
 * eight-colour ramp. The shapes follow the Spotify Wrapped study's
 * backgrounds; the code is Spendr's own.
 *
 *   arcs    ripples born near the middle, travelling out to the top and bottom
 *   rings   a huge ring across the top and a disc rising from a bottom corner
 *   blobs   nested contours along the two diagonals, slowly warping
 *   fan     slanted petals rising across the bottom
 *   portal  a tall rounded frame round the words, a colour wave running round it
 *
 * Laid out on a 402-point-wide frame, as a phone is, whatever the canvas:
 * the height follows the canvas's shape. The field is drawn small and the
 * canvas is blurred and stretched in CSS (YearField.jsx), which is what makes
 * it read as heat rather than drawn lines, and costs a phone very little.
 *
 * GLSL ES 1.0, so WebGL 1 and 2 both run it.
 */

/** The shapes, as the shader numbers them. */
export const FIELD_KINDS = /** @type {const} */ ({ arcs: 0, rings: 1, blobs: 2, fan: 3, portal: 4, stage: 5 })

const VERTEX = `
attribute vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`

const FRAGMENT = `
precision highp float;
uniform vec2 R;
uniform float T;
uniform float KF;
uniform float KT;
uniform float M;
uniform vec3 G;
uniform vec3 RF[8];
uniform vec3 RT[8];
const float TAU = 6.2831853;

float arcs(vec2 P, float HP, float t) {
  float x = P.x / 402.0 - 0.5;
  float d = abs(P.y / HP - 0.5);
  float v = d + 0.67 * x * x;
  float band = 0.5 + 0.5 * cos(TAU * (v / 0.078 - t / 5.4));
  // Heat only towards the top and bottom: the sides beside the words stay ground.
  float heat = smoothstep(0.18, 0.5, v) * smoothstep(0.1, 0.27, d);
  float haze = smoothstep(0.43, 0.52, d) * 0.3;
  return clamp(max(heat * (0.3 + 0.7 * band), haze), 0.0, 1.0);
}

float ripple(float L, float t, float depth, float loop) {
  return 1.0 - depth + depth * (0.5 + 0.5 * cos(TAU * (L / 72.0 - t / loop)));
}

float ring(vec2 P, vec2 c, float r, float w, float t) {
  float L = length(P - c);
  float e = abs(L - r);
  float core = 0.86 * (1.0 - smoothstep(w * 0.5 - 10.0, w * 0.5 + 10.0, e));
  float tail = 0.14 * exp(-pow(e / w, 2.0));
  return (core + tail) * ripple(L, t, 0.16, 3.0);
}

float disc(vec2 P, vec2 c, float r, float amp, float t) {
  float L = length(P - c);
  float core = 0.86 * (1.0 - smoothstep(r - 140.0, r, L));
  float tail = 0.14 * exp(-pow(max(L - r, 0.0) / 110.0, 2.0));
  return amp * (core + tail) * ripple(L, t, 0.12, 3.0);
}

float rings(vec2 P, float HP, float t) {
  // High enough that the ring stays above the first line of words.
  float v = ring(P, vec2(40.0, -730.0), 850.0, 105.0, t);
  v = max(v, disc(P, vec2(480.0, HP + 116.0), 400.0, 1.0, t));
  v = max(v, disc(P, vec2(-10.0, HP - 70.0), 120.0, 0.2, t));
  v = max(v, disc(P, vec2(420.0, 40.0), 110.0, 0.2, t));
  return clamp(v, 0.0, 1.0);
}

// The last slide's rings: the ring higher and the disc lower than rings(),
// so the cards and their words have the middle to themselves.
float stage(vec2 P, float HP, float t) {
  float v = ring(P, vec2(40.0, -820.0), 850.0, 105.0, t);
  v = max(v, disc(P, vec2(500.0, HP + 230.0), 400.0, 1.0, t));
  v = max(v, disc(P, vec2(-10.0, HP - 40.0), 110.0, 0.2, t));
  return clamp(v, 0.0, 1.0);
}

float blob(vec2 P, vec2 c, vec2 r, float a, float amp) {
  vec2 d = P - c;
  float cs = cos(a), sn = sin(a);
  d = vec2(cs * d.x + sn * d.y, -sn * d.x + cs * d.y) / r;
  float k = max(0.0, 1.0 - length(d));
  return amp * k * k * k;
}

float blobs(vec2 P, float HP, float t) {
  float ph = TAU * t / 9.2;
  vec2 w = P + vec2(20.0 * sin(ph + P.y * 0.006), 16.0 * cos(ph + P.x * 0.007));
  vec2 wob = vec2(7.0 * sin(TAU * t / 4.6), 5.0 * cos(TAU * t / 4.6));
  float s = 0.0;
  s += blob(w + wob, vec2(20.0, 90.0), vec2(300.0, 140.0), 0.38, 1.0);
  s += blob(w - wob, vec2(250.0, 30.0), vec2(240.0, 120.0), -0.3, 0.8);
  s += blob(w + wob.yx, vec2(430.0, 220.0), vec2(220.0, 110.0), 0.46, 0.7);
  s += blob(w - wob.yx, vec2(-30.0, HP - 230.0), vec2(240.0, 120.0), -0.42, 0.7);
  s += blob(w + wob, vec2(190.0, HP - 50.0), vec2(340.0, 160.0), 0.3, 1.0);
  s += blob(w - wob, vec2(440.0, HP - 200.0), vec2(220.0, 120.0), -0.35, 0.8);
  s += blob(w + wob.yx, vec2(440.0, HP * 0.5), vec2(110.0, 200.0), 0.1, 0.35);
  float calm = smoothstep(0.12, 0.34, abs(P.y / HP - 0.5));
  return smoothstep(0.0, 1.0, clamp(sqrt(s), 0.0, 1.0)) * mix(0.1, 1.0, calm);
}

float fan(vec2 P, float HP, float t) {
  float yb = HP * (690.0 / 874.0) - 68.0 * (P.x / 402.0);
  float h = clamp((P.y - yb) / 175.0, 0.0, 1.0);
  float u = P.x + 0.5 * (HP - P.y);
  float st = 0.5 + 0.5 * cos(TAU * (u / 112.0 - t * 20.7 / 112.0));
  float v = pow(h, 0.8) * (0.16 + 0.84 * st) - 0.12 * (1.0 - st) * h;
  float top = (1.0 - smoothstep(0.0, HP * 0.16, P.y)) * 0.32;
  return clamp(max(v, top), 0.0, 1.0);
}

float portal(vec2 P, float HP, float t) {
  vec2 c = vec2(201.0, HP * 0.508);
  float r = 157.6;
  float hh = max(HP * 0.3475 - r, 0.0);
  vec2 q = P - c;
  q.y = max(abs(q.y) - hh, 0.0);
  float d = length(q) - r;
  float band = smoothstep(0.0, 10.0, d) * (1.0 - smoothstep(0.0, 150.0, d));
  float wave = 0.5 + 0.5 * cos(TAU * (0.9 * P.y / HP - t / 4.4));
  return clamp(band * (0.5 + 0.34 * wave + 0.16 * cos(d / 22.0)) * 1.1, 0.0, 1.0);
}

float field(float k, vec2 P, float HP, float t) {
  if (k < 0.5) return arcs(P, HP, t);
  if (k < 1.5) return rings(P, HP, t);
  if (k < 2.5) return blobs(P, HP, t);
  if (k < 3.5) return fan(P, HP, t);
  if (k < 4.5) return portal(P, HP, t);
  return stage(P, HP, t);
}

// Ground at 0, then the eight colours at fixed places along the way.
vec3 ramp(vec3 S[8], float x) {
  x = clamp(x, 0.0, 1.0);
  vec3 c = mix(G, S[0], clamp(x / 0.10, 0.0, 1.0));
  c = mix(c, S[1], clamp((x - 0.10) / 0.14, 0.0, 1.0));
  c = mix(c, S[2], clamp((x - 0.24) / 0.14, 0.0, 1.0));
  c = mix(c, S[3], clamp((x - 0.38) / 0.10, 0.0, 1.0));
  c = mix(c, S[4], clamp((x - 0.48) / 0.10, 0.0, 1.0));
  c = mix(c, S[5], clamp((x - 0.58) / 0.14, 0.0, 1.0));
  c = mix(c, S[6], clamp((x - 0.72) / 0.16, 0.0, 1.0));
  c = mix(c, S[7], clamp((x - 0.88) / 0.12, 0.0, 1.0));
  return c;
}

void main() {
  vec2 uv = gl_FragCoord.xy / R;
  float HP = 402.0 * R.y / R.x;
  vec2 P = vec2(uv.x * 402.0, (1.0 - uv.y) * HP);
  vec3 col = ramp(RT, field(KT, P, HP, T));
  // Between two slides both fields are drawn and blended, in linear light.
  if (M < 1.0) {
    vec3 from = ramp(RF, field(KF, P, HP, T));
    col = sqrt(mix(from * from, col * col, M));
  }
  gl_FragColor = vec4(col, 1.0);
}`

/** "#AABBCC" as three 0-1 numbers. @param {string} hex */
export const rgb01 = (hex) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)

/** A ramp of eight hex colours as the 24 numbers the shader takes. @param {string[]} ramp */
export const rampData = (ramp) => new Float32Array(ramp.flatMap(rgb01))

/**
 * @typedef {object} FieldLook
 * @property {number} kind          FIELD_KINDS
 * @property {Float32Array} ramp    rampData()
 */

/**
 * @typedef {object} FieldRenderer
 * @property {(w: number, h: number) => void} size
 * @property {(t: number, from: FieldLook, to: FieldLook, m: number) => void} draw  t in seconds; m 0 (from) to 1 (to)
 * @property {() => void} dispose
 */

/** @param {WebGLRenderingContext} gl @param {number} type @param {string} src */
function compile(gl, type, src) {
  const s = gl.createShader(type)
  if (!s) throw new Error('no shader')
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
  return s
}

/**
 * A field drawn into a canvas, or null where WebGL is missing or the shader
 * will not build: the caller then draws the still CSS glow instead.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {string} ground  the ground's hex
 * @param {{keep?: boolean}} [opts]  keep the drawing after it is shown, to copy it into a picture
 * @returns {FieldRenderer|null}
 */
export function createFieldRenderer(canvas, ground, opts = {}) {
  const attrs = { antialias: false, alpha: false, preserveDrawingBuffer: !!opts.keep }
  const gl = /** @type {WebGLRenderingContext|null} */ (canvas.getContext('webgl2', attrs) ?? canvas.getContext('webgl', attrs))
  if (!gl) return null
  /** @type {WebGLProgram|null} */
  let program = null
  try {
    program = gl.createProgram()
    if (!program) throw new Error('no program')
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX))
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT))
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'link')
  } catch (e) {
    console.warn('The year field fell back to CSS', e)
    return null
  }
  gl.useProgram(program)
  // One triangle bigger than the screen covers every pixel.
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const at = gl.getAttribLocation(program, 'p')
  gl.enableVertexAttribArray(at)
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0)
  const u = (/** @type {string} */ n) => gl.getUniformLocation(/** @type {WebGLProgram} */ (program), n)
  const U = { R: u('R'), T: u('T'), KF: u('KF'), KT: u('KT'), M: u('M'), G: u('G'), RF: u('RF'), RT: u('RT') }
  const [gr, gg, gb] = rgb01(ground)
  gl.uniform3f(U.G, gr, gg, gb)

  return {
    size(w, h) {
      canvas.width = Math.max(2, Math.round(w))
      canvas.height = Math.max(2, Math.round(h))
      gl.viewport(0, 0, canvas.width, canvas.height)
    },
    draw(t, from, to, m) {
      gl.uniform2f(U.R, canvas.width, canvas.height)
      gl.uniform1f(U.T, t)
      gl.uniform1f(U.KF, from.kind)
      gl.uniform1f(U.KT, to.kind)
      gl.uniform1f(U.M, m)
      gl.uniform3fv(U.RF, from.ramp)
      gl.uniform3fv(U.RT, to.ramp)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
    },
  }
}

/**
 * Film grain, as a tile: grey noise with a soft bell of values round the
 * middle, laid over the field with an overlay blend so it shows most on the
 * colour and barely on the ground. Made once and kept.
 *
 * @type {string|null}
 */
let grainUrl = null
export function grainTile() {
  if (grainUrl) return grainUrl
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  if (!g) return ''
  const img = g.createImageData(128, 128)
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + 13 * (Math.random() + Math.random() + Math.random() - 1.5)
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v
    img.data[i + 3] = 255
  }
  g.putImageData(img, 0, 0)
  grainUrl = c.toDataURL('image/png')
  return grainUrl
}

/**
 * One still frame of a field, for a picture to share: drawn small, as the
 * story does, for the caller to stretch. Null without WebGL.
 *
 * @param {keyof typeof FIELD_KINDS} kind
 * @param {string[]} ramp
 * @param {string} ground
 * @param {number} w @param {number} h  the size to draw at
 * @param {number} [t]  the moment, in seconds
 * @returns {HTMLCanvasElement|null}
 */
export function fieldStill(kind, ramp, ground, w, h, t = 3.2) {
  const canvas = document.createElement('canvas')
  try {
    const r = createFieldRenderer(canvas, ground, { keep: true })
    if (!r) return null
    r.size(w, h)
    const look = { kind: FIELD_KINDS[kind], ramp: rampData(ramp) }
    r.draw(t, look, look, 1)
    // Copied out, then the context let go at once: a browser keeps only a
    // handful of WebGL contexts, and the story's own field is one of them.
    const copy = document.createElement('canvas')
    copy.width = canvas.width
    copy.height = canvas.height
    const g = copy.getContext('2d')
    if (!g) return null
    g.drawImage(canvas, 0, 0)
    r.dispose()
    const gl = /** @type {WebGLRenderingContext|null} */ (canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return copy
  } catch (e) {
    console.warn('The year field still could not be drawn', e)
    return null
  } finally {
    // An iPhone holds a canvas's memory until it is sized to nothing.
    canvas.width = canvas.height = 0
  }
}
