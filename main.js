import * as THREE from 'three';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isDark = () => root.dataset.theme === 'dark';

/* =====================================================================
   THEME (light / dark)
   ===================================================================== */
const themeBtn = $('#theme');
function applyTheme(t) {
  root.dataset.theme = t;
  themeBtn.setAttribute('aria-pressed', t === 'dark');
  themeBtn.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  window.dispatchEvent(new CustomEvent('themechange', { detail: t }));
}
applyTheme(root.dataset.theme);

themeBtn.addEventListener('click', () => {
  const next = isDark() ? 'light' : 'dark';
  try { localStorage.setItem('prvn-theme', next); } catch (e) {}
  const r = themeBtn.getBoundingClientRect();
  root.style.setProperty('--vx', `${r.left + r.width / 2}px`);
  root.style.setProperty('--vy', `${r.top + r.height / 2}px`);
  if (document.startViewTransition && !reduced) document.startViewTransition(() => applyTheme(next));
  else applyTheme(next);
});
// follow the system setting until the visitor picks one themselves
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
  let saved = null;
  try { saved = localStorage.getItem('prvn-theme'); } catch (err) {}
  if (!saved) applyTheme(e.matches ? 'dark' : 'light');
});

/* =====================================================================
   SMOOTH SCROLL + ANCHORS
   ===================================================================== */
let lenis = null;
if (window.Lenis && !reduced) lenis = new window.Lenis({ lerp: 0.1 });
const nav = $('#nav');
const burger = $('#burger');

$$('a[href^="#"]').forEach((a) =>
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const t = $(id);
    if (!t) return;
    e.preventDefault();
    nav.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    if (lenis) lenis.scrollTo(t, { offset: id === '#top' ? 0 : -70, duration: 1.4 });
    else t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  })
);

burger.addEventListener('click', () => {
  const open = nav.classList.toggle('is-open');
  burger.setAttribute('aria-expanded', open);
  burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
});

/* =====================================================================
   REVEAL ON SCROLL
   ===================================================================== */
$$('[data-reveal]').forEach((el) => {
  const sibs = $$('[data-reveal]', el.parentElement).filter((s) => s.parentElement === el.parentElement);
  el.style.setProperty('--d', `${Math.min(sibs.indexOf(el), 5) * 0.09}s`);
});
const revealIO = new IntersectionObserver(
  (entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-in');
    revealIO.unobserve(e.target);
  }),
  { rootMargin: '0px 0px -10% 0px', threshold: 0.05 }
);
$$('[data-reveal]').forEach((el) => revealIO.observe(el));

/* =====================================================================
   COUNTERS
   ===================================================================== */
function runCounter(el) {
  const target = parseFloat(el.dataset.count);
  const dec = Number(el.dataset.decimals || 0);
  const suffix = el.dataset.suffix || '';
  if (reduced) { el.textContent = target.toFixed(dec) + suffix; return; }
  const start = performance.now();
  const dur = 1800;
  const tick = (now) => {
    const t = clamp((now - start) / dur);
    const v = target * (1 - Math.pow(1 - t, 3));
    el.textContent = v.toFixed(dec) + suffix;
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
const countIO = new IntersectionObserver(
  (entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    runCounter(e.target);
    countIO.unobserve(e.target);
  }),
  { threshold: 0.6 }
);
$$('[data-count]').forEach((el) => {
  el.textContent = (0).toFixed(Number(el.dataset.decimals || 0)) + (el.dataset.suffix || '');
  countIO.observe(el);
});

/* =====================================================================
   CARD SPOTLIGHT + MAGNETIC BUTTONS
   ===================================================================== */
$$('.card').forEach((c) =>
  c.addEventListener('pointermove', (e) => {
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', `${e.clientX - r.left}px`);
    c.style.setProperty('--my', `${e.clientY - r.top}px`);
  })
);
if (matchMedia('(hover: hover)').matches && !reduced) {
  $$('.btn--mag').forEach((b) => {
    b.addEventListener('pointermove', (e) => {
      const r = b.getBoundingClientRect();
      b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.28}px)`;
    });
    b.addEventListener('pointerleave', () => (b.style.transform = ''));
  });
}

/* =====================================================================
   CONTACT FORM (front-end demo: connect to your CRM / email service)
   ===================================================================== */
{
  const form = $('#form');
  const note = $('#form-note');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let ok = true;
    $$('.field', form).forEach((f) => f.classList.remove('is-bad'));
    const need = (id, test) => {
      const input = $(id, form);
      if (!test(input.value.trim())) { input.closest('.field').classList.add('is-bad'); ok = false; }
    };
    need('#f-name', (v) => v.length > 1);
    need('#f-mail', (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
    need('#f-msg', (v) => v.length > 5);
    note.classList.toggle('is-ok', ok);
    if (!ok) { note.textContent = 'Please complete the highlighted fields.'; return; }
    note.textContent = `Thanks, ${$('#f-name', form).value.trim().split(' ')[0]}. (Demo form: connect it to your email service or CRM to receive messages.)`;
    form.reset();
  });
}

/* =====================================================================
   HERO: WebGL aurora + data globe
   ===================================================================== */
const hero = $('#hero');
const canvas = $('#gl');
let gl = null;

try {
  gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
} catch (e) {
  hero.style.background = 'radial-gradient(ellipse at 70% 30%, rgba(108,40,216,.25), transparent 60%)';
}

const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
addEventListener('pointermove', (e) => {
  mouse.x = (e.clientX / innerWidth) * 2 - 1;
  mouse.y = -((e.clientY / innerHeight) * 2 - 1);
}, { passive: true });

let heroVisible = true;
let drawHero = () => {};
let darkMix = isDark() ? 1 : 0;

if (gl) {
  gl.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
  camera.position.z = 6;

  /* ---- aurora background ---- */
  const bgMat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uDark: { value: darkMix }, uMouse: { value: new THREE.Vector2() }, uAsp: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime, uDark, uAsp; uniform vec2 uMouse;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.0; for(int i=0;i<5;i++){ s += a*noise(p); p = p*2.03 + 7.1; a *= 0.5; } return s; }
      void main(){
        vec2 p = (vUv - 0.5) * vec2(uAsp, 1.0);
        float t = uTime;
        vec3 base   = mix(vec3(0.965, 0.965, 0.988), vec3(0.027, 0.035, 0.078), uDark);
        vec3 violet = mix(vec3(0.66, 0.54, 0.99), vec3(0.42, 0.16, 0.86), uDark);
        vec3 cyan   = mix(vec3(0.55, 0.88, 0.95), vec3(0.06, 0.62, 0.80), uDark);
        vec3 pink   = mix(vec3(0.96, 0.70, 0.90), vec3(0.62, 0.12, 0.55), uDark);
        vec3 col = base;
        float n1 = fbm(p * 1.4 + vec2(t * 0.045, t * 0.02));
        float n2 = fbm(p * 1.9 - vec2(t * 0.035, -t * 0.03) + 4.0);
        float b1 = exp(-length(p - vec2(0.42 * uAsp, 0.18)) * 1.5) * (0.45 + 1.0 * n1);
        float b2 = exp(-length(p - vec2(-0.38 * uAsp, -0.28)) * 1.7) * (0.35 + 1.0 * n2);
        float b3 = exp(-length(p - vec2(0.05 * uAsp, 0.42)) * 2.2) * (0.3 + 0.9 * n1);
        col = mix(col, violet, clamp(b1, 0.0, 1.0) * mix(0.55, 0.62, uDark));
        col = mix(col, cyan,   clamp(b2, 0.0, 1.0) * mix(0.34, 0.30, uDark));
        col = mix(col, pink,   clamp(b3, 0.0, 1.0) * mix(0.18, 0.20, uDark));
        // cursor glow
        float m = exp(-length(p - uMouse * vec2(0.5 * uAsp, 0.5)) * 3.2);
        col = mix(col, violet, m * mix(0.16, 0.22, uDark));
        // faint tech grid, strongest at centre
        vec2 gp = abs(fract(p * 11.0) - 0.5);
        float line = smoothstep(0.478, 0.5, max(gp.x, gp.y));
        float mask = smoothstep(1.0, 0.05, length(p));
        col += line * mask * mix(-0.05, 0.065, uDark);
        // drifting scan band
        float scan = smoothstep(0.02, 0.0, abs(fract(vUv.y * 0.6 - t * 0.04) - 0.5) - 0.48) * 0.04;
        col += scan * uDark;
        col += (hash(vUv * 1000.0 + t) - 0.5) * 0.02;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
  bg.frustumCulled = false;
  bg.renderOrder = -10;
  scene.add(bg);

  /* ---- data globe ---- */
  const R = 1.7;
  const rig = new THREE.Group();    // positioned + scaled
  const globe = new THREE.Group();  // spins
  rig.add(globe);
  scene.add(rig);

  // land-like point clusters (cheap trig noise decides where dots live)
  const pts = [];
  const N = 5200;
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const rad = Math.sqrt(1 - y * y);
    const th = golden * i;
    const x = Math.cos(th) * rad, z = Math.sin(th) * rad;
    const land = Math.sin(x * 2.6 + 1.2) * Math.sin(y * 3.1 + 0.4) + Math.sin(z * 3.7 + 2.0) * Math.cos(x * 2.1) + 0.6 * Math.sin((x + y + z) * 5.0);
    if (land > 0.25) pts.push(new THREE.Vector3(x, y, z));
  }
  const pos = new Float32Array(pts.length * 3);
  pts.forEach((p, i) => pos.set([p.x * R, p.y * R, p.z * R], i * 3));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const ptMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    blending: darkMix > 0.5 ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uDark: { value: darkMix }, uSize: { value: 5.2 * Math.min(devicePixelRatio, 1.75) }, uTime: { value: 0 }, uFade: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float uSize, uTime; varying float vFace; varying float vY; varying float vTw;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vFace = normalize(normalMatrix * position).z;
        vY = position.y;
        vTw = 0.6 + 0.4 * sin(uTime * 1.6 + position.x * 9.0 + position.z * 7.0);
        gl_PointSize = uSize * (4.2 / -mv.z) * (0.7 + 0.3 * vTw);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      precision highp float; uniform float uDark, uFade; varying float vFace; varying float vY; varying float vTw;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.15, d);
        vec3 v = mix(vec3(0.42, 0.16, 0.85), vec3(0.65, 0.55, 1.0), uDark);
        vec3 c = mix(vec3(0.03, 0.55, 0.72), vec3(0.13, 0.83, 0.93), uDark);
        vec3 col = mix(v, c, smoothstep(-0.6, 0.9, vY));
        float face = mix(0.18, 1.0, smoothstep(-0.35, 0.6, vFace));
        gl_FragColor = vec4(col, a * face * uFade * (0.55 + 0.45 * vTw));
      }`,
  });
  globe.add(new THREE.Points(geo, ptMat));

  // faint inner sphere so the globe reads as a solid body
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(R * 0.985, 48, 32),
    new THREE.MeshBasicMaterial({ color: 0x6c28d8, transparent: true, opacity: 0.07, depthWrite: false })
  );
  globe.add(core);

  // arcs between random cities, with a pulse travelling along each
  const arcMat = new THREE.LineBasicMaterial({ color: 0x6c28d8, transparent: true, opacity: 0.55 });
  const pulses = [];
  const pick = () => pts[Math.floor(Math.random() * pts.length)].clone();
  const arcPoints = (a, b, seg = 64) => {
    const out = [];
    const ang = a.angleTo(b);
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      const v = new THREE.Vector3().copy(a).lerp(b, t).normalize();
      out.push(v.multiplyScalar(R * (1 + Math.sin(Math.PI * t) * 0.12 * Math.min(ang, 2.2))));
    }
    return out;
  };
  for (let i = 0; i < 9; i++) {
    const a = pick(), b = pick();
    if (a.angleTo(b) < 0.7) { i--; continue; }
    const curve = arcPoints(a, b);
    globe.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve), arcMat));
    pulses.push({ curve, t: Math.random(), speed: 0.12 + Math.random() * 0.15 });
  }
  const pulseGeo = new THREE.BufferGeometry();
  pulseGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pulses.length * 3), 3));
  const pulseMat = new THREE.PointsMaterial({ color: 0x22d3ee, size: 0.09, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  globe.add(new THREE.Points(pulseGeo, pulseMat));

  // orbit rings
  const ringMat = new THREE.LineBasicMaterial({ color: 0x8b5cf6, transparent: true, opacity: 0.35 });
  const rings = [2.15, 2.5].map((r, i) => {
    const g = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 129 }, (_, k) => new THREE.Vector3(Math.cos((k / 128) * Math.PI * 2) * r, 0, Math.sin((k / 128) * Math.PI * 2) * r)));
    const l = new THREE.Line(g, ringMat);
    l.rotation.x = 1.2 - i * 0.5; l.rotation.z = 0.3 + i * 0.6;
    rig.add(l);
    return l;
  });
  // satellites on the rings
  const sat = new THREE.Points(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.PointsMaterial({ color: 0xffffff, size: 0.12, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  rig.add(sat);

  /* theme-aware colours */
  const paintTheme = () => {
    const d = isDark();
    ptMat.blending = d ? THREE.AdditiveBlending : THREE.NormalBlending;
    ptMat.needsUpdate = true;
    arcMat.color.set(d ? 0xa78bfa : 0x6c28d8);
    arcMat.opacity = d ? 0.6 : 0.5;
    ringMat.color.set(d ? 0x8b5cf6 : 0x6c28d8);
    pulseMat.color.set(d ? 0x22d3ee : 0x0891b2);
    pulseMat.blending = d ? THREE.AdditiveBlending : THREE.NormalBlending;
    pulseMat.needsUpdate = true;
    sat.material.color.set(d ? 0xffffff : 0x6c28d8);
    core.material.color.set(d ? 0x8b5cf6 : 0x6c28d8);
    core.material.opacity = d ? 0.09 : 0.05;
  };
  paintTheme();
  addEventListener('themechange', () => { paintTheme(); drawHero(performance.now()); });

  /* layout: globe sits in the right half on desktop, centred and faint on phones */
  const resize = () => {
    const w = hero.clientWidth, h = hero.clientHeight;
    gl.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    bgMat.uniforms.uAsp.value = w / h;
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    const halfW = halfH * camera.aspect;
    const wide = w > 1020;
    const s = wide ? Math.min((halfH * 0.74) / (R * 1.5), (halfW * 0.46) / (R * 1.5)) : Math.min((halfW * 0.8) / (R * 1.5), (halfH * 0.42) / (R * 1.5));
    rig.scale.setScalar(s);
    rig.position.set(wide ? halfW * 0.5 : 0, wide ? 0 : -halfH * 0.28, 0);
    ptMat.uniforms.uFade.value = wide ? 1 : 0.5;
    ringMat.opacity = wide ? 0.35 : 0.18;
    drawHero(performance.now());
  };

  const t0 = performance.now();
  const v3 = new THREE.Vector3();
  drawHero = (now) => {
    const time = reduced ? 0 : (now - t0) / 1000;
    const target = isDark() ? 1 : 0;
    darkMix += (target - darkMix) * 0.08;
    if (Math.abs(target - darkMix) < 0.002) darkMix = target;
    bgMat.uniforms.uDark.value = darkMix; ptMat.uniforms.uDark.value = darkMix;
    bgMat.uniforms.uTime.value = time; ptMat.uniforms.uTime.value = time;
    mouse.sx += (mouse.x - mouse.sx) * 0.05; mouse.sy += (mouse.y - mouse.sy) * 0.05;
    bgMat.uniforms.uMouse.value.set(mouse.sx, mouse.sy);
    globe.rotation.y = time * 0.12 + mouse.sx * 0.5;
    rig.rotation.x = 0.35 - mouse.sy * 0.25;
    rings.forEach((r, i) => (r.rotation.y = time * (0.08 + i * 0.05)));
    // satellites ride the rings
    const sp = sat.geometry.attributes.position;
    rings.forEach((r, i) => {
      const a = time * (0.5 + i * 0.3) + i * 2;
      v3.set(Math.cos(a) * [2.15, 2.5][i], 0, Math.sin(a) * [2.15, 2.5][i]).applyEuler(r.rotation);
      sp.setXYZ(i, v3.x, v3.y, v3.z);
    });
    sp.needsUpdate = true;
    // pulses
    const pp = pulseGeo.attributes.position;
    pulses.forEach((p, i) => {
      p.t = (p.t + (reduced ? 0 : 0.0166 * p.speed)) % 1;
      const k = p.curve[Math.floor(p.t * (p.curve.length - 1))];
      pp.setXYZ(i, k.x, k.y, k.z);
    });
    pp.needsUpdate = true;
    gl.render(scene, camera);
  };

  new ResizeObserver(resize).observe(hero);
  resize();
  new IntersectionObserver((e) => (heroVisible = e[0].isIntersecting)).observe(hero);
}

/* =====================================================================
   PER-FRAME: lenis, hero render, scroll UI
   ===================================================================== */
const progressBar = $('.progress');
const steps = $('#steps');
const stepEls = $$('.step');
const links = $$('.nav__links a');
const sections = links.map((a) => $(a.getAttribute('href')));
let lastY = scrollY;

function ui() {
  const vh = innerHeight;
  const y = scrollY;
  const max = document.documentElement.scrollHeight - vh;
  progressBar.style.setProperty('--p', (max > 0 ? y / max : 0).toFixed(4));

  nav.classList.toggle('is-stuck', y > 24);
  if (!nav.classList.contains('is-open')) {
    if (y > lastY + 4 && y > 400) nav.classList.add('is-away');
    else if (y < lastY - 4) nav.classList.remove('is-away');
  }
  lastY = y;

  // active nav link = section crossing the middle of the viewport
  let current = -1;
  sections.forEach((s, i) => {
    if (!s) return;
    const r = s.getBoundingClientRect();
    if (r.top < vh * 0.5 && r.bottom > vh * 0.5) current = i;
  });
  links.forEach((a, i) => a.classList.toggle('is-on', i === current));

  // process timeline fill
  const sr = steps.getBoundingClientRect();
  steps.style.setProperty('--p', clamp((vh * 0.62 - sr.top) / sr.height).toFixed(3));
  stepEls.forEach((el) => el.classList.toggle('is-active', el.getBoundingClientRect().top < vh * 0.62));
}

function frame(now) {
  if (lenis) lenis.raf(now);
  if (gl && heroVisible && !document.hidden) drawHero(now);
  ui();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// reveal the hero once fonts and first frame are ready
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(() => root.classList.add('is-ready')));
