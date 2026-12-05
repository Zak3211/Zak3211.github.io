import type { DemoModule } from './types';
import { button, choice, slider } from '../ui/controls';

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform vec2 uCenter;
uniform float uScale;
uniform int uMode;      // 0 mandelbrot, 1 julia
uniform vec2 uC;
uniform float uIter;
uniform float uHue;

vec3 pal(float t) {
  return 0.5 + 0.5 * cos(6.28318 * (vec3(0.0, 0.15, 0.30) + t + uHue));
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y * uScale + uCenter;
  vec2 z = uMode == 1 ? p : vec2(0.0);
  vec2 c = uMode == 1 ? uC : p;
  float n = 0.0;
  float m2 = 0.0;
  for (int i = 0; i < 2000; i++) {
    if (float(i) >= uIter) break;
    z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
    m2 = dot(z, z);
    if (m2 > 256.0) break;
    n += 1.0;
  }
  if (n >= uIter) { gl_FragColor = vec4(0.03, 0.03, 0.05, 1.0); return; }
  float sn = n - log2(log2(m2)) + 4.0;          // smooth iteration count
  vec3 col = pal(sn * 0.025);
  col *= 0.08 + 0.92 * smoothstep(2.0, 34.0, sn); // fade the outside into the background
  gl_FragColor = vec4(col, 1.0);
}`;

type Mode = 'mandelbrot' | 'julia';

const DEFAULTS = { mode: 'mandelbrot' as Mode, x: -0.6, y: 0, s: 2.6, jr: -0.8, ji: 0.156, it: 300, hue: 0.55 };

const fractals: DemoModule = {
  title: 'Fractals',
  hint: 'scroll to zoom · drag to pan · in Julia mode, hold shift and move to change c',

  mount(host, opts) {
    const lab = opts.mode === 'lab';
    const st = opts.state;
    const num = (k: string, d: number) => (st?.has(k) ? +st.get(k)! || d : d);
    const s = {
      mode: (st?.get('m') === 'julia' ? 'julia' : lab ? DEFAULTS.mode : 'julia') as Mode,
      x: num('x', DEFAULTS.x), y: num('y', DEFAULTS.y), scale: num('s', DEFAULTS.s),
      jr: num('jr', DEFAULTS.jr), ji: num('ji', DEFAULTS.ji),
      iter: num('it', lab ? DEFAULTS.it : 160), hue: num('h', DEFAULTS.hue),
    };
    if (!lab) { s.x = 0; s.y = 0; s.scale = 3.0; }

    const canvas = document.createElement('canvas');
    canvas.className = 'demo-canvas';
    host.append(canvas);
    const gl = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: false });
    if (!gl) { host.textContent = 'This demo needs WebGL.'; return { pause() {}, resume() {}, destroy() {} }; }

    const sh = (type: number, src: string) => {
      const o = gl.createShader(type)!; gl.shaderSource(o, src); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) ?? 'shader');
      return o;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (n: string) => gl.getUniformLocation(prog, n);
    const U = { res: u('uRes'), center: u('uCenter'), scale: u('uScale'), mode: u('uMode'), c: u('uC'), iter: u('uIter'), hue: u('uHue') };

    // ---- render loop: preview animates c; lab redraws only when something changed ----
    let dirty = true, running = false, raf = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, lab ? 2 : 1.5);
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      dirty = true;
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const frame = (t: number) => {
      if (!running) return;
      if (!lab) {
        const a = t / 6000;
        s.jr = 0.7885 * Math.cos(a); s.ji = 0.7885 * Math.sin(a);
        dirty = true;
      }
      if (dirty) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(U.res, canvas.width, canvas.height);
        gl.uniform2f(U.center, s.x, s.y);
        gl.uniform1f(U.scale, s.scale);
        gl.uniform1i(U.mode, s.mode === 'julia' ? 1 : 0);
        gl.uniform2f(U.c, s.jr, s.ji);
        gl.uniform1f(U.iter, s.iter);
        gl.uniform1f(U.hue, s.hue);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        dirty = false;
      }
      raf = requestAnimationFrame(frame);
    };

    // ---- shareable state ----
    let stateTimer = 0;
    const emit = () => {
      dirty = true;
      if (!opts.onState) return;
      clearTimeout(stateTimer);
      stateTimer = window.setTimeout(() => {
        const p = new URLSearchParams({
          m: s.mode, x: s.x.toPrecision(8), y: s.y.toPrecision(8), s: s.scale.toPrecision(4),
          it: String(Math.round(s.iter)), h: s.hue.toFixed(2),
        });
        if (s.mode === 'julia') { p.set('jr', s.jr.toFixed(4)); p.set('ji', s.ji.toFixed(4)); }
        opts.onState!(p);
      }, 200);
    };

    const cleanups: (() => void)[] = [];
    if (lab) {
      const toPlane = (px: number, py: number) => {
        const r = canvas.getBoundingClientRect();
        return {
          x: ((px - r.left) - r.width / 2) / r.height * s.scale + s.x,
          y: -((py - r.top) - r.height / 2) / r.height * s.scale + s.y,
        };
      };
      let drag: { px: number; py: number; x: number; y: number } | null = null;
      const onDown = (e: PointerEvent) => { canvas.setPointerCapture(e.pointerId); drag = { px: e.clientX, py: e.clientY, x: s.x, y: s.y }; };
      const onMove = (e: PointerEvent) => {
        if (drag) {
          const h = canvas.getBoundingClientRect().height;
          s.x = drag.x - (e.clientX - drag.px) / h * s.scale;
          s.y = drag.y + (e.clientY - drag.py) / h * s.scale;
          emit();
        } else if (e.shiftKey && s.mode === 'julia') {
          const r = canvas.getBoundingClientRect();
          s.jr = ((e.clientX - r.left) / r.width) * 3 - 2;
          s.ji = ((e.clientY - r.top) / r.height) * -2.4 + 1.2;
          emit();
        }
      };
      const onUp = () => { drag = null; };
      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        const before = toPlane(e.clientX, e.clientY);
        const f = Math.exp(e.deltaY * 0.0015);
        s.scale = Math.min(6, Math.max(2e-5, s.scale * f));
        s.x = before.x + (s.x - before.x) * f;
        s.y = before.y + (s.y - before.y) * f;
        emit();
      };
      canvas.addEventListener('pointerdown', onDown);
      canvas.addEventListener('pointermove', onMove);
      canvas.addEventListener('pointerup', onUp);
      canvas.addEventListener('wheel', onWheel, { passive: false });
      cleanups.push(() => clearTimeout(stateTimer));

      // controls
      const c = opts.controls!;
      const modeCtl = choice(c, 'Set', [{ value: 'mandelbrot', label: 'Mandelbrot' }, { value: 'julia', label: 'Julia' }], s.mode, (m) => {
        s.mode = m; Object.assign(s, m === 'julia' ? { x: 0, y: 0, scale: 3 } : { x: DEFAULTS.x, y: 0, scale: DEFAULTS.s }); emit();
      });
      const iterCtl = slider(c, 'Detail', { min: 50, max: 2000, step: 10, value: s.iter }, (v) => { s.iter = v; emit(); });
      const hueCtl = slider(c, 'Colour', { min: 0, max: 1, step: 0.01, value: s.hue }, (v) => { s.hue = v; emit(); });
      button(c, 'Reset view', () => {
        Object.assign(s, { x: s.mode === 'julia' ? 0 : DEFAULTS.x, y: 0, scale: s.mode === 'julia' ? 3 : DEFAULTS.s, iter: DEFAULTS.it, hue: DEFAULTS.hue });
        iterCtl.set(s.iter); hueCtl.set(s.hue); modeCtl.set(s.mode); emit();
      });
    }

    return {
      pause() { running = false; cancelAnimationFrame(raf); },
      resume() { if (running) return; running = true; dirty = true; raf = requestAnimationFrame(frame); },
      destroy() {
        running = false; cancelAnimationFrame(raf); ro.disconnect(); cleanups.forEach((f) => f());
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        canvas.remove();
      },
    };
  },
};

export default fractals;
