import fragment from './mars.frag?raw';
import weatherUrl from '../assets/clouds.webp';
import mapUrl from '../assets/mars.webp';

const vertex = `#version 300 es
out vec2 xy;
void main() {
  xy = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(xy, 0., 1.);
}`;

// Only shade the disc. The sky and the tap effects have independent refresh rates.
export function mountPlanet(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    depth: false,
    premultipliedAlpha: false,
    powerPreference: 'low-power',
  });
  if (!gl) return;
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  const turn = gl.getUniformLocation(program, 'turn');
  const progress = gl.getUniformLocation(program, 'progress');
  const edge = gl.getUniformLocation(program, 'edge');
  const terrain = gl.createTexture();
  const weather = gl.createTexture();
  // Use a clear sky until the optional cloud map loads. Terrain, water and
  // vegetation still follow the save even on a slow or failed download.
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, weather);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, null);
  gl.uniform1i(gl.getUniformLocation(program, 'weather'), 1);
  const clouds = new Image();
  clouds.onload = () => {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, weather);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, clouds);
    gl.generateMipmap(gl.TEXTURE_2D);
    lastPct = -1;
    restart();
  };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let timer = 0,
    frame = 0,
    ready = false,
    paused = false,
    pct = 0,
    phase = 0,
    last = 0,
    lastPct = -1;
  function draw(now: number) {
    if (!gl || document.hidden || !ready) return;
    if (paused && lastPct >= 0) return;
    if (!reduce.matches) phase += Math.min(100, now - last) / 440000;
    last = now;
    if (pct >= 4 && !clouds.src) clouds.src = weatherUrl;
    if (!reduce.matches || pct !== lastPct) {
      gl.uniform1f(turn, phase);
      gl.uniform1f(progress, pct / 100);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (lastPct < 0) canvas.style.opacity = '1';
      lastPct = pct;
    }
    if (!reduce.matches && !paused) {
      timer = window.setTimeout(() => {
        frame = requestAnimationFrame(draw);
      }, 48);
    }
  }
  function restart() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    if (!document.hidden && ready && (!paused || lastPct < 0)) frame = requestAnimationFrame(draw);
  }
  const observer = new ResizeObserver(([entry]) => {
    const size = Math.max(
      1,
      Math.min(960, Math.round(entry.contentRect.width * Math.min(2, devicePixelRatio))),
    );
    canvas.width = canvas.height = size;
    gl.viewport(0, 0, size, size);
    gl.uniform1f(edge, 2.4 / size);
    lastPct = -1;
    restart();
  });
  observer.observe(canvas);
  document.addEventListener('visibilitychange', restart);
  reduce.addEventListener('change', restart);
  const image = new Image();
  image.onload = () => {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, terrain);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    ready = true;
    restart();
  };
  image.src = mapUrl;
  const lost = () => {
    ready = false;
    canvas.style.opacity = '0';
    restart();
  };
  canvas.addEventListener('webglcontextlost', lost);
  function dispose() {
    ready = false;
    restart();
    observer.disconnect();
    document.removeEventListener('visibilitychange', restart);
    reduce.removeEventListener('change', restart);
    clouds.onload = image.onload = null;
    canvas.removeEventListener('webglcontextlost', lost);
    gl?.deleteTexture(terrain);
    gl?.deleteTexture(weather);
    gl?.deleteProgram(program);
  }
  // Paused and reduced-motion views need no polling. Wake up on a changed
  // input or a texture load, and leave the ordinary rotation clock alone.
  function update(value: number, pause: boolean) {
    const changed = paused !== pause;
    paused = pause;
    pct = value;
    if (changed || (reduce.matches && value !== lastPct)) restart();
  }
  return { update, dispose };
}
