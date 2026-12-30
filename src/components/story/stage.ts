import type * as T3 from "three";

// The 3D part of the scrolling pages: a coin with the site's mark struck into
// it, the desk it starts on, and the coins that fall at the end. Everything is
// drawn in code, so there are no model files to download.

// Where the coin is. x and y run -1..1 across the screen, s is its size
// against the screen height, r* are turns in radians.
export type Pose = {
  x: number; y: number; s: number; rx: number; ry: number; rz: number;
  desk: number; // the desk behind it, 0..1
  heat: number; // false-colour heat view, 0..1
  glow: number; // warm key light, 0..1
  stack: number; // how many coins, 1..3
  rain: number; // falling coins, 0..1
  spin: number; // idle turning, 0..1
};
export const REST: Pose = { x: 0, y: 0, s: 0, rx: 0, ry: 0, rz: 0, desk: 0, heat: 0, glow: 1, stack: 1, rain: 0, spin: 0 };

const FOV = 28;
const DIST = 12;
const SIZE = 2 * DIST * Math.tan((FOV * Math.PI) / 360); // height of the view at z = 0

const canvas2d = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
};
// Same picture on every visit.
const seeded = (n: number) => () => ((n = (n * 16807) % 2147483647) & 0xfffff) / 0xfffff;

export async function createStage(T: typeof T3, el: HTMLCanvasElement, o: { mark: string; line: number[]; small: boolean }) {
  const gl = new T.WebGLRenderer({ canvas: el, alpha: true, antialias: true, powerPreference: "high-performance" });
  gl.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  gl.toneMapping = T.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.05;
  // Phones get a painted shadow under the coin: a second pass of the whole scene
  // costs too much there. So does Safari, where cast shadows turn everything dark.
  const painted = o.small || (/applewebkit/i.test(navigator.userAgent) && !/chrome|chromium|android/i.test(navigator.userAgent));
  gl.shadowMap.enabled = !painted;
  gl.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(FOV, 1, 0.1, 60);
  cam.position.z = DIST;

  // Something for the metal to reflect: a dark room with two warm windows.
  const [ec, e] = canvas2d(512, 256);
  e.fillStyle = "#1a1210"; e.fillRect(0, 0, 512, 256);
  const soft = (x: number, y: number, r: number, c: string) => { const g = e.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c); g.addColorStop(1, "transparent"); e.fillStyle = g; e.fillRect(0, 0, 512, 256); };
  soft(130, 60, 120, "#ffe2bd"); soft(360, 80, 90, "#ff9d55"); soft(256, 240, 170, "#5a3018"); soft(470, 130, 70, "#fff4e2"); soft(20, 150, 60, "#c8642a");
  const envMap = new T.CanvasTexture(ec);
  envMap.mapping = T.EquirectangularReflectionMapping;
  envMap.colorSpace = T.SRGBColorSpace;
  const pm = new T.PMREMGenerator(gl);
  scene.environment = pm.fromEquirectangular(envMap).texture;
  scene.environmentIntensity = 0.75;

  const key = new T.DirectionalLight("#ffdcb4", 3.2);
  key.position.set(-4.5, 5.5, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 5, bottom: -5, near: 1, far: 20 });
  key.shadow.radius = 5;
  key.shadow.bias = -0.0008;
  const rim = new T.DirectionalLight("#ff7a2e", 2.2);
  rim.position.set(5, -3, -2);
  scene.add(key, rim, new T.AmbientLight("#ffe6cc", 0.35));

  // --- the coin
  const N = o.small ? 512 : 1024;
  const [fc, f] = canvas2d(N, N); // heights: white is high
  const [cc, c] = canvas2d(N, N); // colour and wear
  const rnd = seeded(7);
  f.fillStyle = "#4a4a4a"; f.fillRect(0, 0, N, N);
  c.fillStyle = "#c9793f"; c.fillRect(0, 0, N, N);
  const grain = f.createImageData(N, N);
  for (let i = 0; i < N * N; i++) { const v = 68 + rnd() * 16; grain.data.set([v, v, v, 255], i * 4); }
  f.putImageData(grain, 0, 0);
  const ring = (r: number, w: number, s: string) => { f.strokeStyle = s; f.lineWidth = w * N; f.beginPath(); f.arc(N / 2, N / 2, r * N, 0, 7); f.stroke(); };
  ring(0.425, 0.006, "#d8d8d8");
  for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2; f.fillStyle = "#d0d0d0"; f.beginPath(); f.arc(N / 2 + Math.cos(a) * 0.392 * N, N / 2 + Math.sin(a) * 0.392 * N, N * 0.0062, 0, 7); f.fill(); }
  for (let i = 0; i < 900; i++) { const x = rnd() * N, y = rnd() * N; c.fillStyle = `rgba(${rnd() > 0.5 ? "70,30,12" : "255,205,150"},${0.03 + rnd() * 0.07})`; c.beginPath(); c.arc(x, y, rnd() * N * 0.02, 0, 7); c.fill(); }
  const img = new Image();
  img.src = o.mark;
  await img.decode().catch(() => {});
  if (img.width) {
    const w = N * 0.5, h = (w * img.height) / img.width;
    const [mc, m] = canvas2d(N, N);
    m.drawImage(img, (N - w) / 2, (N - h) / 2, w, h);
    m.globalCompositeOperation = "source-in";
    m.fillStyle = "#fff"; m.fillRect(0, 0, N, N);
    // Softened with a shadow cast from off the canvas: Safari has no canvas filters.
    f.save(); f.shadowColor = "#fff"; f.shadowBlur = 3; f.shadowOffsetX = N * 2; f.drawImage(mc, -N * 2, 0); f.restore();
    c.globalAlpha = 0.28; c.drawImage(mc, 0, 0); c.globalAlpha = 1;
  }
  const bump = new T.CanvasTexture(fc);
  const map = new T.CanvasTexture(cc);
  map.colorSpace = T.SRGBColorSpace;
  bump.anisotropy = map.anisotropy = 8;
  const metal = new T.MeshStandardMaterial({ color: "#d98a4c", metalness: 0.82, roughness: 0.42 });
  const face = new T.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 9, metalness: 0.72, roughness: 0.46 });
  // Shared by every material: how far into the heat view we are.
  const heat = { value: 0 };
  for (const m of [metal, face]) {
    m.onBeforeCompile = (s) => {
      s.uniforms.uHeat = heat;
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", `#include <common>
uniform float uHeat;
vec3 heatRamp(float t){ vec3 a=vec3(.05,.03,.25),b=vec3(.55,.05,.55),c=vec3(1.,.35,.08),d=vec3(1.,.95,.55); return t<.33?mix(a,b,t*3.):t<.66?mix(b,c,(t-.33)*3.):mix(c,d,(t-.66)*3.); }`)
        .replace("#include <dithering_fragment>", `#include <dithering_fragment>
float hl = clamp(dot(gl_FragColor.rgb, vec3(.35,.5,.15))*1.25, 0., 1.);
gl_FragColor.rgb = mix(gl_FragColor.rgb, heatRamp(hl), uHeat*gl_FragColor.a);`);
    };
  }
  const H = 0.13; // half thickness
  const V = (x: number, y: number) => new T.Vector2(x, y);
  const profile = [V(0.86, H - 0.045), V(0.875, H - 0.01), V(0.9, H), V(0.965, H), V(0.99, H - 0.012), V(1, H - 0.04), V(1, 0), V(1, -H + 0.04), V(0.99, -H + 0.012), V(0.965, -H), V(0.9, -H), V(0.875, -H + 0.01), V(0.86, -H + 0.045)];
  const seg = o.small ? 240 : 480;
  const edge = new T.LatheGeometry(profile.reverse(), seg);
  const pos = edge.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (Math.hypot(x, z) > 0.995) { const k = 1 + (Math.floor(i / profile.length) % 4 < 2 ? 0 : -0.012); pos.setX(i, x * k); pos.setZ(i, z * k); void y; }
  }
  edge.rotateX(Math.PI / 2);
  edge.computeVertexNormals();
  const disc = new T.CircleGeometry(0.865, 96);
  const build = () => {
    const g = new T.Group();
    const a = new T.Mesh(edge, metal);
    const top = new T.Mesh(disc, face);
    top.position.z = H - 0.045;
    const back = new T.Mesh(disc, face);
    back.position.z = -H + 0.045;
    back.rotation.y = Math.PI;
    g.add(a, top, back);
    g.traverse((x) => { x.castShadow = true; x.receiveShadow = true; });
    return g;
  };
  const coin = new T.Group();
  const coins = [build(), build(), build()];
  coin.add(...coins);
  scene.add(coin);

  // --- the desk, seen from above: wood, a cutting mat with the real spend line, a pencil and a pen
  const desk = new T.Group();
  const fades: T3.Material[] = [];
  const fade = <M extends T3.Material>(m: M) => { m.transparent = true; fades.push(m); return m; };
  const [wc, w] = canvas2d(1536, 1024);
  w.fillStyle = "#a9825a"; w.fillRect(0, 0, 1536, 1024);
  for (let i = 0; i < 1400; i++) { const y = rnd() * 1024, x = rnd() * 1536, l = 200 + rnd() * 900; w.strokeStyle = rnd() > 0.5 ? `rgba(84,52,28,${0.03 + rnd() * 0.08})` : `rgba(232,196,150,${0.03 + rnd() * 0.07})`; w.lineWidth = 0.6 + rnd() * 2.6; w.beginPath(); w.moveTo(x, y); w.bezierCurveTo(x + l / 3, y + rnd() * 9 - 4, x + l / 1.5, y + rnd() * 9 - 4, x + l, y + rnd() * 6 - 3); w.stroke(); }
  const wood = new T.CanvasTexture(wc); wood.colorSpace = T.SRGBColorSpace;
  const top = new T.Mesh(new T.PlaneGeometry(19, 12), fade(new T.MeshStandardMaterial({ map: wood, roughness: 0.85 })));
  top.position.z = -0.24;
  const [gc, g] = canvas2d(2048, 1400);
  g.fillStyle = "#2f5a42"; g.beginPath(); g.roundRect(0, 0, 2048, 1400, 46); g.fill();
  const [gx, gy, st] = [84, 70, 94];
  g.strokeStyle = "rgba(235,232,205,.62)"; g.fillStyle = "rgba(235,232,205,.75)"; g.font = "500 24px sans-serif"; g.textAlign = "center";
  for (let i = 0; i <= 20; i++) { g.lineWidth = i % 5 ? 1.6 : 3.4; g.beginPath(); g.moveTo(gx + i * st, gy); g.lineTo(gx + i * st, 1330 - 20); g.stroke(); g.fillText(String(i * 10), gx + i * st, 1330 + 14); }
  for (let i = 0; i <= 13; i++) { g.lineWidth = i % 5 ? 1.6 : 3.4; const y = 1310 - i * st; g.beginPath(); g.moveTo(gx, y); g.lineTo(gx + 20 * st, y); g.stroke(); g.fillText(String(i * 10), 40, y + 8); }
  const line = o.line.length > 3 ? o.line : [3, 4, 3.6, 5, 4.8, 6, 5.7, 7, 6.6, 8, 8.4, 9.4];
  const hi = Math.max(...line) || 1;
  g.strokeStyle = "#ffb27a"; g.lineWidth = 9; g.lineJoin = g.lineCap = "round"; g.beginPath();
  line.forEach((v, i) => { const x = gx + (i / (line.length - 1)) * 20 * st, y = 1310 - (v / hi) * 1060; if (i) g.lineTo(x, y); else g.moveTo(x, y); });
  g.stroke();
  const grid = new T.CanvasTexture(gc); grid.colorSpace = T.SRGBColorSpace; grid.anisotropy = 8;
  const mat = new T.Mesh(new T.PlaneGeometry(8.4, 5.74), fade(new T.MeshStandardMaterial({ map: grid, roughness: 0.92 })));
  mat.position.set(1.25, 0.35, -0.2); mat.rotation.z = 0.07;
  const rod = (colour: string, tip: string, r: number, len: number, x: number, y: number, a: number) => {
    const p = new T.Group();
    const body = new T.Mesh(new T.CylinderGeometry(r, r, len, r < 0.07 ? 6 : 24), fade(new T.MeshStandardMaterial({ color: colour, roughness: 0.42 })));
    const cone = new T.Mesh(new T.CylinderGeometry(r * 0.16, r, r * 5, 24), fade(new T.MeshStandardMaterial({ color: "#d9b184", roughness: 0.8 })));
    cone.position.y = len / 2 + r * 2.5;
    const nib = new T.Mesh(new T.ConeGeometry(r * 0.3, r * 1.5, 16), fade(new T.MeshStandardMaterial({ color: tip, roughness: 0.4 })));
    nib.position.y = len / 2 + r * 5;
    p.add(body, cone, nib);
    p.position.set(x, y, -0.1); p.rotation.z = a;
    return p;
  };
  desk.add(top, mat, rod("#24211f", "#111", 0.068, 2.5, -4.25, -0.95, -0.95), rod("#f1e4cf", "#5b4a3b", 0.09, 2.3, 2.25, 2.15, -2.55));
  // A steel ruler
  const [rc, r] = canvas2d(1024, 96);
  r.fillStyle = "#c9c3b8"; r.fillRect(0, 0, 1024, 96); r.fillStyle = "#3a322b"; r.font = "500 20px sans-serif";
  for (let i = 0; i < 100; i++) { r.fillRect(16 + i * 10, 0, 1.6, i % 10 ? (i % 5 ? 18 : 28) : 42); if (i % 10 === 0) r.fillText(String(i / 10), 20 + i * 10, 62); }
  const rule = new T.CanvasTexture(rc); rule.colorSpace = T.SRGBColorSpace;
  const ruler = new T.Mesh(new T.BoxGeometry(4.4, 0.42, 0.04), fade(new T.MeshStandardMaterial({ map: rule, metalness: 0.5, roughness: 0.4 })));
  ruler.position.set(4.75, -2.35, -0.16); ruler.rotation.z = -0.72;
  desk.add(ruler);
  desk.traverse((x) => { x.receiveShadow = true; x.castShadow = x !== top && x !== mat; });
  scene.add(desk);

  // Window light falling across the desk.
  const [lc, l] = canvas2d(640, 400);
  l.fillStyle = "rgba(24,14,6,.62)"; l.fillRect(-40, -40, 720, 480);
  l.globalCompositeOperation = "destination-out"; l.fillStyle = "#000";
  l.shadowColor = "#000"; l.shadowBlur = 32; l.shadowOffsetX = 3000;
  l.setTransform(1, 0.22, -0.55, 1, 150 - 3000, -70);
  for (const [x, y, a, b] of [[60, 20, 190, 190], [270, 20, 190, 190], [60, 230, 190, 190], [270, 230, 190, 190], [500, 60, 90, 330]]) l.fillRect(x, y, a, b);
  const pane = new T.CanvasTexture(lc);
  const shade = new T.Mesh(new T.PlaneGeometry(19, 12), new T.MeshBasicMaterial({ map: pane, transparent: true, depthWrite: false, toneMapped: false }));
  shade.position.z = -0.03;
  fades.push(shade.material);
  desk.add(shade);

  // The painted shadow, down and to the right of the window light.
  let under: T3.Mesh<T3.PlaneGeometry, T3.MeshBasicMaterial> | null = null;
  if (painted) {
    const [uc, u] = canvas2d(128, 128);
    const g2 = u.createRadialGradient(64, 64, 30, 64, 64, 64);
    g2.addColorStop(0, "rgba(16,8,3,.8)"); g2.addColorStop(0.55, "rgba(16,8,3,.42)"); g2.addColorStop(1, "rgba(16,8,3,0)");
    u.fillStyle = g2; u.fillRect(0, 0, 128, 128);
    under = new T.Mesh(new T.PlaneGeometry(3, 3), new T.MeshBasicMaterial({ map: new T.CanvasTexture(uc), transparent: true, depthWrite: false, toneMapped: false }));
    scene.add(under);
  }

  // --- falling coins
  const COUNT = o.small ? 70 : 170;
  const chip = new T.CylinderGeometry(0.16, 0.16, 0.045, 28);
  const rainMat = new T.MeshStandardMaterial({ color: "#cf7f42", metalness: 0.8, roughness: 0.4, transparent: true });
  const rain = new T.InstancedMesh(chip, rainMat, COUNT);
  rain.frustumCulled = false;
  const drops = Array.from({ length: COUNT }, () => { const x = rnd(), z = rnd(); return { x: (x - 0.5) * 13, y: rnd(), z: -4 + z * 7, v: 0.05 + rnd() * 0.07, a: rnd() * 6, b: 0.4 + rnd() * 1.4, k: 0.6 + rnd() * 0.8 }; });
  scene.add(rain);

  const dummy = new T.Object3D();
  let aspect = 1;
  let drawn = true, was = "", fit = "";
  const size = () => {
    const wpx = el.clientWidth, hpx = el.clientHeight;
    // Setting the size wipes the picture, so only when it really changed.
    const next = `${wpx}x${hpx}x${gl.getPixelRatio()}`;
    if (!wpx || !hpx || next === fit) return;
    fit = next;
    gl.setSize(wpx, hpx, false);
    was = "";
    aspect = wpx / hpx;
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    // The desk always covers the screen; on phones it is pushed so the mat shows.
    const cover = Math.max(1, (aspect * SIZE) / 16.5);
    desk.scale.set(cover, cover, 1);
    desk.position.x = aspect < 1 ? -1.1 : 0;
  };
  size();

  return {
    size,
    soften() { const r = gl.getPixelRatio(); if (r > 1) { gl.setPixelRatio(Math.max(1, r * 0.8)); size(); } },
    draw(p: Pose, time: number, px: number, py: number) {
      const on = p.s > 0.002 || p.desk > 0.002 || p.rain > 0.002;
      if (!on) { if (drawn) gl.clear(); drawn = false; return; }
      drawn = true;
      // Nothing moved since the last picture: keep it.
      const now = p.rain > 0.002 || p.spin > 0.002 ? "" : [p.x, p.y, p.s, p.rx, p.ry, p.rz, p.desk, p.heat, p.glow, p.stack, px, py].map((v) => v.toFixed(3)).join();
      if (now && now === was) return;
      was = now;
      const s = p.s * SIZE;
      coin.visible = p.s > 0.002;
      coin.position.set((p.x * SIZE * aspect) / 2, (p.y * SIZE) / 2, p.desk > 0.5 ? 0 : 0.0001);
      coin.scale.setScalar(Math.max(s, 0.0001));
      const idle = p.spin * Math.sin(time * 0.0007) * 0.16;
      coin.rotation.set(p.rx + py * 0.18 * (1 - p.desk), p.ry + idle + px * 0.22 * (1 - p.desk), p.rz);
      coins.forEach((x, i) => {
        const k = Math.max(0, Math.min(1, p.stack - i));
        x.visible = i === 0 || k > 0.01;
        // The stack grows on the back of the first coin, with a small drop.
        x.position.z = -i * (H * 2 + 0.02) - (1 - k) * 1.4 * (i ? 1 : 0) + ((p.stack - 1) * (H * 2)) / 2;
        x.scale.setScalar(i ? 0.7 + 0.3 * k : 1);
        x.rotation.z = i * 0.5;
      });
      desk.visible = p.desk > 0.002;
      if (under) { under.visible = desk.visible; under.material.opacity = p.desk; under.position.set(coin.position.x + s * 0.24, coin.position.y - s * 0.3, -0.15); under.scale.setScalar(Math.max(s, 0.0001)); }
      for (const m of fades) m.opacity = p.desk;
      heat.value = p.heat;
      key.intensity = 0.7 + 2.7 * p.glow;
      rain.visible = p.rain > 0.002;
      if (rain.visible) {
        rainMat.opacity = p.rain;
        drops.forEach((d, i) => {
          const y = ((((d.y - time * 0.001 * d.v) % 1) + 1) % 1) * 9 - 4.5;
          dummy.position.set(d.x, y, d.z);
          dummy.rotation.set(d.a + time * 0.001 * d.b, d.a * 2 + time * 0.0006 * d.b, 0);
          dummy.scale.setScalar(d.k);
          dummy.updateMatrix();
          rain.setMatrixAt(i, dummy.matrix);
        });
        rain.instanceMatrix.needsUpdate = true;
      }
      gl.render(scene, cam);
    },
    // Prepare every material before the page opens, so nothing stalls mid-scroll.
    warm() { rain.visible = desk.visible = coin.visible = true; gl.compile(scene, cam); gl.render(scene, cam); gl.clear(); },
    dispose() {
      scene.traverse((x) => { const m = x as T3.Mesh; m.geometry?.dispose(); });
      for (const m of [metal, face, rainMat, ...fades]) m.dispose();
      for (const x of [bump, map, wood, grid, rule, pane, envMap]) x.dispose();
      under?.material.map?.dispose(); under?.material.dispose();
      pm.dispose();
      gl.dispose();
    },
  };
}
export type Stage = Awaited<ReturnType<typeof createStage>>;
