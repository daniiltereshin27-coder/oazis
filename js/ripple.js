/*
 * Рябь на воде под курсором. Чистый WebGL1.
 *
 * new PoolRipple(canvas, { dayImage, nightImage, mask, stage, night, onReady, onFail })
 *   dayImage, nightImage — ImageBitmap или загруженные <img>; nightImage можно передать позже через setNightImage()
 *   mask                 — полигон воды [[x, y], …] в долях ширины/высоты фото (0…1, от левого верхнего угла)
 *   stage                — элемент, который ловит курсор (по умолчанию родитель canvas)
 *   baseFps              — частота кадров страницы до запуска ряби, для проверки слабых устройств
 *   onReady              — после успешного рендера и проверки частоты кадров
 *   onFail               — вызывается, если рябь выключилась; под canvas остаётся обычное фото
 */
(function () {
  'use strict';

  const CFG = {
    simSize: 256,        // ячеек по короткой стороне
    damping: 0.985,
    stepsPerSecond: 60,
    dropRadius: 20,      // px экрана
    dropStrength: 0.04,
    refraction: 0.03,
    slope: 0.2,          // крутизна волн для преломления: больше — сильнее искажение
    shineSlope: 0.7,     // то же для бликов на гребнях
    maxDpr: 1.5,
    fadeMs: 700,         // день ↔ ночь
    minFps: 40,
    fpsWindowMs: 2000,
  };

  const VERT = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() { vUv = aPos * .5 + .5; gl_Position = vec4(aPos, 0., 1.); }`;

  // Чтение и запись высоты. В запасном режиме две высоты упакованы в RGBA8 по 16 бит.
  const CODEC = `
    precision highp float;
    #ifdef PACKED
      vec2 enc16(float v) {
        float n = floor(clamp(v * .5 + .5, 0., 1.) * 65535. + .5);
        float hi = floor(n / 256.);
        return vec2(hi, n - hi * 256.) / 255.;
      }
      float dec16(vec2 c) {
        vec2 b = floor(c * 255. + .5);
        return (b.x * 256. + b.y - 32768.) / 32767.5;
      }
      vec4 encode(vec2 h) { return vec4(enc16(h.x), enc16(h.y)); }
      vec2 decode(vec4 t) { return vec2(dec16(t.rg), dec16(t.ba)); }
    #else
      vec4 encode(vec2 h) { return vec4(h, 0., 1.); }
      vec2 decode(vec4 t) { return t.xy; }
    #endif`;

  // Шаг волны: x — текущая высота, y — предыдущая. У бортика волна отражается.
  const STEP = CODEC + `
    varying vec2 vUv;
    uniform sampler2D uSim, uMask;
    uniform vec2 uCell, uPhotoScale, uPhotoOffset;
    uniform float uDamping;
    float water(vec2 uv) { return texture2D(uMask, uv * uPhotoScale + uPhotoOffset).r; }
    float side(vec2 uv, float own) { return mix(own, decode(texture2D(uSim, uv)).x, water(uv)); }
    void main() {
      vec2 h = decode(texture2D(uSim, vUv));
      float sum = side(vUv + vec2(uCell.x, 0.), h.x) + side(vUv - vec2(uCell.x, 0.), h.x)
                + side(vUv + vec2(0., uCell.y), h.x) + side(vUv - vec2(0., uCell.y), h.x);
      float next = (sum * .5 - h.y) * uDamping * step(.05, water(vUv));
      gl_FragColor = encode(vec2(next, h.x));
    }`;

  // Капля: плавный бугорок вдоль отрезка uFrom → uTo, поэтому быстрый след не рвётся.
  const DROP = CODEC + `
    varying vec2 vUv;
    uniform sampler2D uSim, uMask;
    uniform vec2 uFrom, uTo, uSize, uPhotoScale, uPhotoOffset;
    uniform float uRadius, uStrength;
    void main() {
      vec2 h = decode(texture2D(uSim, vUv));
      vec2 p = vUv * uSize, a = uFrom, ab = uTo - uFrom;
      float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-4), 0., 1.);
      float d = max(0., 1. - length(p - a - ab * t) / uRadius);
      d = .5 - cos(d * 3.14159265) * .5;
      h.x += d * uStrength * texture2D(uMask, vUv * uPhotoScale + uPhotoOffset).r;
      gl_FragColor = encode(h);
    }`;

  const RENDER = CODEC + `
    varying vec2 vUv;
    uniform sampler2D uSim, uMask, uDay, uNightTex;
    uniform vec2 uCell, uGrid, uPhotoScale, uPhotoOffset, uAspect;
    uniform float uDayScale, uNight, uRefraction, uSlope, uShineSlope;
    float cellH(vec2 uv) { return decode(texture2D(uSim, uv)).x; }
    float height(vec2 uv) {
      #ifdef LINEAR
        return cellH(uv);
      #else
        vec2 p = uv * uGrid - .5, f = fract(p), b = (floor(p) + .5) * uCell;
        return mix(mix(cellH(b), cellH(b + vec2(uCell.x, 0.)), f.x),
                   mix(cellH(b + vec2(0., uCell.y)), cellH(b + uCell), f.x), f.y);
      #endif
    }
    void main() {
      vec2 uv = vec2(vUv.x, 1. - vUv.y);             // начало координат — слева сверху
      vec2 photo = uv * uPhotoScale + uPhotoOffset;
      float m = texture2D(uMask, photo).r;
      vec3 n = vec3(0., 0., 1.);
      vec2 off = vec2(0.);
      if (m > .002) {
        vec2 grad = vec2(height(uv + vec2(uCell.x, 0.)) - height(uv - vec2(uCell.x, 0.)),
                         height(uv + vec2(0., uCell.y)) - height(uv - vec2(0., uCell.y))) * 128.;
        off = normalize(vec3(-grad * uSlope, 1.)).xy * uRefraction * uAspect;
        n = normalize(vec3(-grad * uShineSlope, 1.));
        off *= m * texture2D(uMask, photo + off).r;  // не затягиваем бортик в воду
      }
      vec2 dayUV = photo + off;
      dayUV.x = (dayUV.x - .76) * uDayScale + .76;
      vec3 day = texture2D(uDay, dayUV).rgb;
      vec3 night = texture2D(uNightTex, photo + off).rgb;
      vec3 color = mix(day, night, uNight);
      vec3 light = normalize(vec3(-.42, -.46, .78));
      float shine = pow(max(dot(n, light), 0.), 30.) * .35 * m;
      color += shine * mix(vec3(1.), vec3(.45, .95, 1.), uNight);
      gl_FragColor = vec4(color, 1.);
    }`;

  // Координаты маски и ночного кадра всегда относятся к полному фото 16:9.
  // Дневной кадр на узких телефонах обрезан относительно фокуса 76%.
  const aspect = 16 / 9;
  const dayScale = (img) => aspect * (img.naturalHeight || img.height) / (img.naturalWidth || img.width);

  function coverTransform(w, h, imgW, imgH, focusX) {
    // Аналог object-fit: cover + object-position: focusX 50%
    const s = Math.max(w / imgW, h / imgH);
    const sx = w / (imgW * s), sy = h / (imgH * s);
    return { sx, sy, ox: (1 - sx) * focusX, oy: (1 - sy) * 0.5 };
  }

  function readFocus(el) {
    const v = parseFloat(getComputedStyle(el).getPropertyValue('--focus-x'));
    return Number.isFinite(v) ? v / 100 : 0.5;
  }

  function insidePolygon(x, y, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  function tracePolygon(ctx, poly, map) {
    ctx.beginPath();
    poly.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](...map(x, y)));
    ctx.closePath();
  }

  class PoolRipple {
    constructor(canvas, options) {
      this.canvas = canvas;
      this.stage = options.stage || canvas.parentElement;
      this.mask = options.mask;
      this.dayScale = dayScale(options.dayImage);
      // Если сам браузер ограничивает частоту (экономия заряда), порог ниже: рябь тут ни при чём
      this.minFps = Math.min(CFG.minFps, (options.baseFps || 60) * 0.7);
      this.onReady = options.onReady;
      this.onFail = options.onFail || function () {};
      this.night = this.nightTarget = options.night ? 1 : 0;
      this.drops = [];
      this.visible = true;
      this.raf = 0;
      this.dead = false;

      const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false });
      if (!gl) throw new Error('WebGL недоступен');
      this.gl = gl;

      const quad = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

      this.format = this.pickFormat(options.forcePacked);
      const flags = (this.format.packed ? '#define PACKED\n' : '') + (this.format.linear ? '#define LINEAR\n' : '');
      this.pStep = this.program(flags + STEP);
      this.pDrop = this.program(flags + DROP);
      this.pRender = this.program(flags + RENDER);

      this.tMask = this.imageTexture(this.rasterMask());
      this.tDay = this.imageTexture(options.dayImage);
      this.tNight = this.tDay;
      this.hasNight = false;
      if (options.nightImage) this.setNightImage(options.nightImage);

      this.resize();
      this.listen();
      this.toggle();
      canvas.classList.add('is-live');
    }

    /* ---------- Публичные методы ---------- */

    setDayImage(img) {
      if (this.dead) return;
      this.gl.deleteTexture(this.tDay);
      this.dayScale = dayScale(img);
      this.tDay = this.imageTexture(img);
      if (!this.hasNight) this.tNight = this.tDay;
    }

    setNightImage(img) {
      if (this.dead) return;
      if (this.hasNight) this.gl.deleteTexture(this.tNight);
      this.tNight = this.imageTexture(img);
      if (!this.hasNight) {
        this.hasNight = true;
        if (this.nightTarget) this.fadeNight(1);
      }
    }

    setNight(on) {
      this.nightTarget = on ? 1 : 0;
      if (this.hasNight) this.fadeNight(this.nightTarget);
    }

    destroy(reason) {
      if (this.dead) return;
      this.dead = true;
      cancelAnimationFrame(this.raf);
      clearTimeout(this.idleTimer);
      this.abort.abort();
      this.resizeObserver.disconnect();
      this.viewObserver.disconnect();
      this.canvas.classList.remove('is-live');
      const lose = this.gl.getExtension('WEBGL_lose_context');
      setTimeout(() => lose && lose.loseContext(), 400);
      this.onFail(reason);
    }

    /* ---------- Подготовка WebGL ---------- */

    pickFormat(forcePacked) {
      const gl = this.gl;
      if (!forcePacked) {
        const half = gl.getExtension('OES_texture_half_float');
        gl.getExtension('EXT_color_buffer_half_float');
        if (half && this.canRenderTo(half.HALF_FLOAT_OES)) {
          return { type: half.HALF_FLOAT_OES, linear: !!gl.getExtension('OES_texture_half_float_linear') };
        }
        const full = gl.getExtension('OES_texture_float');
        gl.getExtension('WEBGL_color_buffer_float');
        if (full && this.canRenderTo(gl.FLOAT)) {
          return { type: gl.FLOAT, linear: !!gl.getExtension('OES_texture_float_linear') };
        }
      }
      return { type: gl.UNSIGNED_BYTE, linear: false, packed: true };
    }

    canRenderTo(type) {
      const gl = this.gl;
      const t = this.target(4, 4, type, gl.NEAREST);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE && gl.getError() === gl.NO_ERROR;
      gl.deleteFramebuffer(t.fbo);
      gl.deleteTexture(t.tex);
      return ok;
    }

    texture(filter) {
      const gl = this.gl, tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      return tex;
    }

    imageTexture(source) {
      const gl = this.gl;
      const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
      const w = source.naturalWidth || source.width;
      if (w > max) {
        const c = document.createElement('canvas');
        c.width = max;
        c.height = Math.round(((source.naturalHeight || source.height) * max) / w);
        c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
        source = c;
      }
      const tex = this.texture(gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
      return tex;
    }

    target(w, h, type, filter) {
      const gl = this.gl, tex = this.texture(filter);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, type, null);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      return { tex, fbo };
    }

    program(fragment) {
      const gl = this.gl, p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fragment]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.bindAttribLocation(p, 0, 'aPos');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const u = {}, count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) {
        const name = gl.getActiveUniform(p, i).name;
        u[name] = gl.getUniformLocation(p, name);
      }
      return { p, u };
    }

    rasterMask() {
      const w = 768, h = Math.round(w / aspect);
      const sharp = document.createElement('canvas');
      sharp.width = w; sharp.height = h;
      const ctx = sharp.getContext('2d');
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff';
      tracePolygon(ctx, this.mask, (x, y) => [x * w, y * h]);
      ctx.fill();
      // Размытие края: усредняем сдвинутые копии (ctx.filter есть не во всех браузерах)
      const soft = document.createElement('canvas');
      soft.width = w; soft.height = h;
      const out = soft.getContext('2d');
      let n = 0;
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
        out.globalAlpha = 1 / ++n;
        out.drawImage(sharp, x, y);
      }
      return soft;
    }

    resize() {
      const gl = this.gl, w = this.stage.clientWidth, h = this.stage.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, CFG.maxDpr);
      const cw = Math.round(w * dpr), ch = Math.round(h * dpr);
      if (cw === this.canvas.width && ch === this.canvas.height && this.sim) return;
      this.canvas.width = cw;
      this.canvas.height = ch;
      this.w = w; this.h = h;
      this.cover = coverTransform(w, h, aspect, 1, readFocus(this.stage));

      const k = CFG.simSize / Math.min(w, h);
      this.gw = Math.round(w * k);
      this.gh = Math.round(h * k);
      if (this.sim) this.sim.forEach((t) => { gl.deleteFramebuffer(t.fbo); gl.deleteTexture(t.tex); });
      const filter = this.format.linear ? gl.LINEAR : gl.NEAREST;
      this.sim = [0, 1].map(() => this.target(this.gw, this.gh, this.format.type, filter));
      const zero = this.format.packed ? 128 / 255 : 0; // середина 16-битного диапазона
      gl.clearColor(zero, 0, zero, 0);
      for (const t of this.sim) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
    }

    /* ---------- События ---------- */

    listen() {
      this.abort = new AbortController();
      const opts = { signal: this.abort.signal, passive: true };
      const stage = this.stage;
      const last = new Map();
      const overPhoto = (e) => e.target === stage || this.canvas.parentElement.contains(e.target);
      const point = (e) => {
        const r = stage.getBoundingClientRect();
        return [e.clientX - r.left, e.clientY - r.top];
      };

      stage.addEventListener('pointermove', (e) => {
        if (!overPhoto(e)) { last.delete(e.pointerId); return; }
        const to = point(e), from = last.get(e.pointerId) || to;
        last.set(e.pointerId, to);
        this.stroke(from, to);
      }, opts);
      stage.addEventListener('pointerdown', (e) => {
        if (!overPhoto(e)) return;
        const p = point(e);
        last.set(e.pointerId, p);
        this.addDrop(p, p, CFG.dropRadius * 1.8, CFG.dropStrength * 2.6);
      }, opts);
      for (const type of ['pointerleave', 'pointerup', 'pointercancel']) {
        stage.addEventListener(type, (e) => last.delete(e.pointerId), opts);
      }

      document.addEventListener('visibilitychange', () => this.toggle(), opts);
      this.canvas.addEventListener('webglcontextlost', () => this.destroy('context-lost'), { signal: this.abort.signal });

      this.viewObserver = new IntersectionObserver(([entry]) => {
        this.visible = entry.isIntersecting;
        this.toggle();
      });
      this.viewObserver.observe(stage);
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(stage);
    }

    stroke(from, to) {
      const dist = Math.hypot(to[0] - from[0], to[1] - from[1]);
      // Медленное движение добавляет меньше высоты, чтобы вода не «вскипала» под курсором
      this.addDrop(from, to, CFG.dropRadius, CFG.dropStrength * Math.min(0.6, 0.12 + dist / 30));
    }

    isWater(x, y) {
      const c = this.cover;
      return insidePolygon(x / this.w * c.sx + c.ox, y / this.h * c.sy + c.oy, this.mask);
    }

    addDrop(from, to, radius, strength) {
      if (this.drops.length < 16) this.drops.push({ from, to, radius, strength });
    }

    // Чтобы вода жила и без мыши: мягкая капля раз в 2.5–4 с
    scheduleIdleDrop() {
      this.idleTimer = setTimeout(() => {
        if (this.raf) {
          for (let i = 0; i < 40; i++) {
            const x = Math.random(), y = Math.random(), c = this.cover;
            if (!insidePolygon(x * c.sx + c.ox, y * c.sy + c.oy, this.mask)) continue;
            const p = [x * this.w, y * this.h];
            this.addDrop(p, p, CFG.dropRadius * 1.3, CFG.dropStrength * 0.7);
            break;
          }
        }
        this.scheduleIdleDrop();
      }, 2500 + Math.random() * 1500);
    }

    toggle() {
      if (this.visible && !document.hidden) this.start(); else this.stop();
    }

    start() {
      if (this.raf || this.dead) return;
      this.scheduleIdleDrop();
      this.prev = 0;
      this.debt = 0;
      this.raf = requestAnimationFrame((t) => this.frame(t));
    }

    stop() {
      clearTimeout(this.idleTimer);
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }

    /* ---------- Кадр ---------- */

    fadeNight(to) {
      this.fade = { from: this.night, to, start: performance.now() };
    }

    frame(now) {
      const dt = this.prev ? now - this.prev : 1000 / 60;
      this.prev = now;

      if (this.fade) {
        const t = Math.min(1, Math.max(0, (performance.now() - this.fade.start) / CFG.fadeMs));
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        this.night = this.fade.from + (this.fade.to - this.fade.from) * ease;
        if (t === 1) this.fade = null;
      }

      if (this.sim) {
        for (const d of this.drops) this.drawDrop(d);
        this.drops.length = 0;
        // Скорость волн не зависит от частоты экрана
        this.debt = Math.min(this.debt + (dt * CFG.stepsPerSecond) / 1000, 4);
        while (this.debt >= 0.99) { this.drawStep(); this.debt -= 1; }
        this.drawPhoto();
        if (!this.fpsDone) this.measureFps(dt);
        if (this.dead) return;
      }
      this.raf = requestAnimationFrame((t) => this.frame(t));
    }

    // Слабое устройство: меньше 40 кадров/с за первые 2 секунды — рябь выключается
    measureFps(dt) {
      if (dt > 400) return;
      const m = this.fps || (this.fps = { skip: 15, frames: 0, ms: 0 });
      if (m.skip-- > 0) return;
      m.frames++;
      m.ms += dt;
      if (m.ms < CFG.fpsWindowMs) return;
      this.fpsDone = true;
      if ((m.frames * 1000) / m.ms < this.minFps) return this.destroy('low-fps');
      if (this.gl.isContextLost() || this.gl.getError() !== this.gl.NO_ERROR) return this.destroy('render-error');
      this.onReady?.(this);
    }

    use(prog, textures) {
      const gl = this.gl, c = this.cover;
      gl.useProgram(prog.p);
      let unit = 0;
      for (const name in textures) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, textures[name]);
        gl.uniform1i(prog.u[name], unit++);
      }
      gl.uniform2f(prog.u.uPhotoScale, c.sx, c.sy);
      gl.uniform2f(prog.u.uPhotoOffset, c.ox, c.oy);
      if (prog.u.uCell) gl.uniform2f(prog.u.uCell, 1 / this.gw, 1 / this.gh);
      return prog.u;
    }

    drawToSim() {
      const gl = this.gl;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sim[1].fbo);
      gl.viewport(0, 0, this.gw, this.gh);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      this.sim.reverse();
    }

    drawDrop(d) {
      const gl = this.gl, u = this.use(this.pDrop, { uSim: this.sim[0].tex, uMask: this.tMask });
      gl.uniform2f(u.uFrom, d.from[0], d.from[1]);
      gl.uniform2f(u.uTo, d.to[0], d.to[1]);
      gl.uniform2f(u.uSize, this.w, this.h);
      gl.uniform1f(u.uRadius, d.radius);
      gl.uniform1f(u.uStrength, d.strength);
      this.drawToSim();
    }

    drawStep() {
      const u = this.use(this.pStep, { uSim: this.sim[0].tex, uMask: this.tMask });
      this.gl.uniform1f(u.uDamping, CFG.damping);
      this.drawToSim();
    }

    drawPhoto() {
      const gl = this.gl, c = this.cover;
      const u = this.use(this.pRender, { uSim: this.sim[0].tex, uMask: this.tMask, uDay: this.tDay, uNightTex: this.tNight });
      if (u.uGrid) gl.uniform2f(u.uGrid, this.gw, this.gh);
      gl.uniform2f(u.uAspect, 1, aspect);
      gl.uniform1f(u.uDayScale, this.dayScale);
      gl.uniform1f(u.uNight, this.night);
      gl.uniform1f(u.uRefraction, CFG.refraction);
      gl.uniform1f(u.uSlope, CFG.slope);
      gl.uniform1f(u.uShineSlope, CFG.shineSlope);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    /* ---------- Отладка маски: ?debug=mask ---------- */

    static showMask(stage, mask) {
      const layer = document.createElement('canvas');
      layer.className = 'hero__mask-debug';
      stage.prepend(layer);
      stage.querySelector('.hero__photo').after(layer);
      const draw = () => {
        const w = (layer.width = stage.clientWidth), h = (layer.height = stage.clientHeight);
        const c = coverTransform(w, h, aspect, 1, readFocus(stage));
        const map = (x, y) => [((x - c.ox) / c.sx) * w, ((y - c.oy) / c.sy) * h];
        const ctx = layer.getContext('2d');
        tracePolygon(ctx, mask, map);
        ctx.fillStyle = 'rgba(255, 0, 0, .4)';
        ctx.fill();
        ctx.strokeStyle = '#f00';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.font = '700 14px sans-serif';
        ctx.fillStyle = '#fff';
        mask.forEach(([x, y], i) => { const [px, py] = map(x, y); ctx.fillText(i + 1, px + 6, py - 6); });
        stage.onclick = (e) => {
          const r = stage.getBoundingClientRect();
          const x = ((e.clientX - r.left) / w) * c.sx + c.ox, y = ((e.clientY - r.top) / h) * c.sy + c.oy;
          console.log(`точка маски: [${x.toFixed(4)}, ${y.toFixed(4)}]`);
        };
      };
      draw();
      new ResizeObserver(draw).observe(stage);
    }
  }

  window.PoolRipple = PoolRipple;
})();
