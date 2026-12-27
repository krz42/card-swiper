// The table: poured paint in flat steps, in the colours of the level, drawn by one small WebGL shader.
// Without WebGL the canvas stays empty and the plain colour of the page shows instead.

type Rgb = [number, number, number];

const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;

/** Night, body and flash of the paint. Levels go round `levels`; each boss has its own. */
const PALETTES: { levels: string[][]; [boss: string]: string[] | string[][] } = {
  levels: [
    ['#1a082b', '#8f0f63', '#07808f'],
    ['#0b0f33', '#3b20a0', '#e0287a'],
    ['#210a12', '#9c2420', '#ef9a18'],
    ['#061d28', '#0b6d72', '#c21f6c'],
    ['#160a33', '#6420a8', '#12b5b8'],
    ['#240a1c', '#b01c55', '#f0702a'],
  ],
  mirra: ['#0c0f36', '#c42468', '#12a3b4'],
  blink: ['#04202a', '#0a6f7c', '#ffd21f'],
  ticktock: ['#26060c', '#a5141f', '#ff7a22'],
  dizzy: ['#1b0b38', '#7a22b8', '#ffd21f'],
  fibber: ['#260722', '#a01368', '#ff5a3c'],
  echo: ['#08102e', '#2436a8', '#18b8c4'],
  over: ['#0d0711', '#2c1236', '#6b1748'],
};

export function paletteFor(level: number, boss: string | null, over: boolean): Rgb[] {
  const p = over ? PALETTES.over : boss ? PALETTES[boss] : PALETTES.levels[Math.max(0, level - 1) % PALETTES.levels.length];
  return (p as string[]).map(rgb);
}

const FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float time, lean, danger, kick, spin;
uniform vec3 deep, mid, bright;
void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * size) / min(size.x, size.y);
  float r = length(p);
  float a = atan(p.y, p.x) + spin * (1.6 - 1.1 * r) + time * 0.05;
  vec2 q = r * vec2(cos(a), sin(a)) * 3.2;
  vec2 w = q;
  for (int i = 0; i < 5; i++) {
    float k = float(i);
    w += vec2(sin(w.y * 1.15 + time * 0.23 + k * 1.7), cos(w.x * 1.05 - time * 0.19 + k * 2.3)) * 0.62;
  }
  float paint = 0.5 + 0.5 * sin(w.x * 0.9 + w.y * 0.7 + length(w - q) * 1.4);
  // Flat steps instead of a soft gradient: a print, not a photo.
  paint = floor(paint * 7.0) / 7.0;
  vec3 c = mix(deep, mid, smoothstep(0.15, 0.6, paint));
  c = mix(c, bright, smoothstep(0.62, 0.95, paint) * (0.85 + 0.3 * kick));
  c *= 1.15 - 0.5 * smoothstep(0.2, 1.2, r);
  float side = clamp(p.x * sign(lean) * 1.6, 0.0, 1.0) * abs(lean);
  c = mix(c, lean > 0.0 ? RIGHT : LEFT, side * 0.6);
  c = mix(c, vec3(0.75, 0.05, 0.12), danger * smoothstep(0.35, 1.1, r) * 0.6);
  gl_FragColor = vec4(c, 1.0);
}`
  .replace('RIGHT', 'rightColour')
  .replace('LEFT', 'leftColour')
  .replace('uniform vec3 deep', 'uniform vec3 rightColour, leftColour, deep');

export interface Backdrop {
  /** −1 (left) to 1 (right): the side the dragged card leans to. */
  lean: number;
  /** 0–1: how close the heart is to bursting. */
  danger: number;
  /** Set to 1 for a flash; it fades by itself. */
  kick: number;
  /** True while yes is on the left. */
  mirrored: boolean;
  palette: Rgb[];
  stop(): void;
}

export function startBackdrop(canvas: HTMLCanvasElement, calm: boolean): Backdrop {
  const b: Backdrop = { lean: 0, danger: 0, kick: 0, mirrored: false, palette: paletteFor(1, null, false), stop() {} };
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return b;

  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, 'attribute vec2 at; void main() { gl_Position = vec4(at, 0.0, 1.0); }'],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('backdrop:', gl.getProgramInfoLog(program));
    canvas.style.display = 'none';
    return b;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, 'at');
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'at'), 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const u = Object.fromEntries(
    ['size', 'time', 'lean', 'danger', 'kick', 'spin', 'deep', 'mid', 'bright', 'rightColour', 'leftColour'].map((n) => [n, at(n)]),
  );
  const YES = rgb('#12b886');
  const NO = rgb('#ff2e5b');
  const now = b.palette.map((c) => [...c] as Rgb);
  let lean = 0;
  let danger = 0;
  let time = 40;
  let spin = 0.6;
  let last = 0;
  let frame = 0;

  const draw = (t: number) => {
    frame = requestAnimationFrame(draw);
    // The paint is slow: every second frame on a 60 Hz screen is enough and saves the battery.
    if (t - last < 28) return;
    const dt = Math.min(0.1, (t - last) / 1000);
    last = t;
    // Big shapes need no sharp pixels.
    const w = Math.max(1, Math.round(canvas.clientWidth * 0.6));
    const h = Math.max(1, Math.round(canvas.clientHeight * 0.6));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    const ease = 1 - Math.exp(-dt * 3);
    now.forEach((c, i) => c.forEach((v, j) => (c[j] = v + (b.palette[i][j] - v) * ease)));
    lean += (b.lean - lean) * (1 - Math.exp(-dt * 18));
    danger += (b.danger - danger) * (1 - Math.exp(-dt * 6));
    b.kick *= Math.exp(-dt * 4);
    time += calm ? 0 : dt * (1 + danger * 1.5 + b.kick * 5);
    spin += ((calm ? 0.6 : 0.6 + b.kick * 0.25) - spin) * ease;
    gl.uniform2f(u.size, w, h);
    gl.uniform1f(u.time, time);
    gl.uniform1f(u.lean, lean);
    gl.uniform1f(u.danger, danger);
    gl.uniform1f(u.kick, calm ? 0 : b.kick);
    gl.uniform1f(u.spin, spin);
    gl.uniform3fv(u.deep, now[0]);
    gl.uniform3fv(u.mid, now[1]);
    gl.uniform3fv(u.bright, now[2]);
    gl.uniform3fv(u.rightColour, b.mirrored ? NO : YES);
    gl.uniform3fv(u.leftColour, b.mirrored ? YES : NO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  frame = requestAnimationFrame(draw);
  b.stop = () => cancelAnimationFrame(frame);
  return b;
}
