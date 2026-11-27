import './styles.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  createSimulation,
  createWorld,
  FireSimulation,
  MAT,
  ModelType,
  StepStats,
  VoxelWorld,
  WorldSize,
} from './simulation';

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x08111f);
scene.fog = new THREE.FogExp2(0x08111f, 0.012);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 600);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.maxPolarAngle = Math.PI * 0.48;

const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1c1917, 1.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff7ed, 1.8);
sun.position.set(38, 58, 24);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);
const fireLight = new THREE.PointLight(0xff6b1a, 0, 42, 1.7);
scene.add(fireLight);

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id) as T | null;
  if (!node) throw new Error(`Missing element #${id}`);
  return node;
}

const ui = {
  model: el<HTMLSelectElement>('model'),
  worldSize: el<HTMLSelectElement>('worldSize'),
  windSpeed: el<HTMLInputElement>('windSpeed'),
  windAngle: el<HTMLInputElement>('windAngle'),
  moisture: el<HTMLInputElement>('moisture'),
  simRate: el<HTMLInputElement>('simRate'),
  windSpeedValue: el('windSpeedValue'),
  windAngleValue: el('windAngleValue'),
  moistureValue: el('moistureValue'),
  simRateValue: el('simRateValue'),
  igniteCenter: el<HTMLButtonElement>('igniteCenter'),
  igniteLine: el<HTMLButtonElement>('igniteLine'),
  igniteRandom: el<HTMLButtonElement>('igniteRandom'),
  pause: el<HTMLButtonElement>('pause'),
  stepOnce: el<HTMLButtonElement>('stepOnce'),
  reset: el<HTMLButtonElement>('reset'),
  showHeat: el<HTMLInputElement>('showHeat'),
  showFrontier: el<HTMLInputElement>('showFrontier'),
  autoRotate: el<HTMLInputElement>('autoRotate'),
  metricMs: el('metricMs'),
  metricP95: el('metricP95'),
  metricActive: el('metricActive'),
  metricBurning: el('metricBurning'),
  metricMemory: el('metricMemory'),
  metricFps: el('metricFps'),
  modelNote: el('modelNote'),
  runBenchmark: el<HTMLButtonElement>('runBenchmark'),
  benchmarkStatus: el('benchmarkStatus'),
  benchmarkResults: el('benchmarkResults'),
};

function currentControls() {
  return {
    windSpeed: Number(ui.windSpeed.value),
    windAngleDeg: Number(ui.windAngle.value),
    moisture: Number(ui.moisture.value),
  };
}

function controlLabels() {
  ui.windSpeedValue.textContent = Number(ui.windSpeed.value).toFixed(1);
  ui.windAngleValue.textContent = `${Math.round(Number(ui.windAngle.value))}°`;
  ui.moistureValue.textContent = Number(ui.moisture.value).toFixed(2);
  ui.simRateValue.textContent = `${ui.simRate.value} Hz`;
}

let world: VoxelWorld;
let sim: FireSimulation;
let voxelMesh: THREE.InstancedMesh;
let instanceToCell: number[] = [];
let flamePoints: THREE.Points;
let smokePoints: THREE.Points;
let frontierPoints: THREE.Points;
let groundPlane: THREE.Mesh;
let lastStats: StepStats = { scanned: 0, active: 0, burning: 0, memoryBytes: 0 };
let paused = false;
let accumulator = 0;
let lastFrameTime = performance.now();
let fpsFrames = 0;
let fpsTime = 0;
let currentFps = 0;
const stepTimes: number[] = [];
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

function makeRadialTexture(inner: string, outer: string): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.42, inner);
  grad.addColorStop(1, outer);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPointCloud(texture: THREE.Texture, color: number, size: number, opacity: number, maxPoints: number) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxPoints * 3), 3).setUsage(THREE.DynamicDrawUsage));
  geo.setDrawRange(0, 0);
  const mat = new THREE.PointsMaterial({
    color,
    size,
    map: texture,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return points;
}

function baseColor(material: number, out: THREE.Color) {
  if (material === MAT.GRASS) out.setHex(0x2f8f3a);
  else if (material === MAT.WOOD) out.setHex(0x7c4a21);
  else if (material === MAT.LEAF) out.setHex(0x1f7a38);
  else if (material === MAT.STONE) out.setHex(0x64748b);
  else if (material === MAT.SOIL) out.setHex(0x3f2c1d);
  else out.setHex(0x0f172a);
  return out;
}

const tmpColor = new THREE.Color();
const heatColor = new THREE.Color();
const burnedColor = new THREE.Color(0x111111);
const flameHot = new THREE.Color(0xffc247);
const flameMid = new THREE.Color(0xff5a1f);

function disposeObject(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(material)) material.forEach((m) => m.dispose());
    else if (material) material.dispose();
  });
}

function rebuildWorld() {
  const size = ui.worldSize.value as WorldSize;
  world = createWorld(size, 1337);
  sim = createSimulation(world, ui.model.value as ModelType, currentControls());
  buildWorldScene();
  sim.igniteCenter();
  lastStats = { scanned: 0, active: 0, burning: 0, memoryBytes: 0 };
  stepTimes.length = 0;
  resetMetricDisplay();
  updateModelNote();
}

function resetMetricDisplay() {
  ui.metricMs.textContent = '0.00';
  ui.metricP95.textContent = '0.00';
  ui.metricActive.textContent = '0';
  ui.metricBurning.textContent = '0';
  ui.metricMemory.textContent = '0 MB';
}

function rebuildSimulationOnly() {
  sim = createSimulation(world, ui.model.value as ModelType, currentControls());
  sim.igniteCenter();
  lastStats = { scanned: 0, active: 0, burning: 0, memoryBytes: 0 };
  stepTimes.length = 0;
  resetMetricDisplay();
  updateModelNote();
}

function buildWorldScene() {
  for (const obj of [...scene.children]) {
    if (obj === hemi || obj === sun || obj === fireLight) continue;
    scene.remove(obj);
    disposeObject(obj);
  }

  const halfW = world.W / 2;
  const halfD = world.D / 2;
  camera.position.set(halfW * 0.72, world.H + 25, halfD * 1.2);
  controls.target.set(0, 4, 0);
  controls.update();

  groundPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(world.W + 8, world.D + 8),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.95, metalness: 0 }),
  );
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.position.y = -0.55;
  groundPlane.receiveShadow = true;
  scene.add(groundPlane);

  const grid = new THREE.GridHelper(Math.max(world.W, world.D), 16, 0x334155, 0x1e293b);
  grid.position.y = -0.48;
  scene.add(grid);

  const cubeGeo = new THREE.BoxGeometry(0.92, 0.92, 0.92);
  const cubeMat = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.02 });
  voxelMesh = new THREE.InstancedMesh(cubeGeo, cubeMat, world.renderCells.length);
  voxelMesh.castShadow = true;
  voxelMesh.receiveShadow = true;
  voxelMesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  instanceToCell = [];

  const matrix = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3(1, 1, 1);
  const quat = new THREE.Quaternion();
  world.renderCells.forEach((cell, instanceId) => {
    const [x, y, z] = world.xyz(cell);
    pos.set(x - halfW + 0.5, y + 0.5, z - halfD + 0.5);
    const mat = world.material[cell];
    scale.set(1, mat === MAT.GRASS ? 0.72 : 1, 1);
    matrix.compose(pos, quat, scale);
    voxelMesh.setMatrixAt(instanceId, matrix);
    baseColor(mat, tmpColor);
    voxelMesh.setColorAt(instanceId, tmpColor);
    instanceToCell.push(cell);
  });
  voxelMesh.instanceMatrix.needsUpdate = true;
  if (voxelMesh.instanceColor) voxelMesh.instanceColor.needsUpdate = true;
  scene.add(voxelMesh);

  const flameTex = makeRadialTexture('rgba(255,220,90,1)', 'rgba(255,60,0,0)');
  const smokeTex = makeRadialTexture('rgba(120,130,145,.8)', 'rgba(60,65,75,0)');
  const frontierTex = makeRadialTexture('rgba(90,220,255,1)', 'rgba(20,120,255,0)');
  flamePoints = createPointCloud(flameTex, 0xff8a00, 1.45, 0.95, 4096);
  smokePoints = createPointCloud(smokeTex, 0x8a919e, 2.1, 0.3, 2048);
  frontierPoints = createPointCloud(frontierTex, 0x38bdf8, 0.55, 0.75, 2048);
  scene.add(flamePoints, smokePoints, frontierPoints);
}

function updateModelNote() {
  const notes: Record<ModelType, string> = {
    dense: 'Dense baseline scans and cools every voxel every tick. scanned ≈ total world volume.',
    uniform: 'Uniform baseline uses coarse 2D-ish cells: cheap but chunky and weak for vertical/object detail.',
    object: 'Object graph baseline updates object nodes/edges: cheap, but spread jumps object-to-object and lacks continuous heat space.',
    satf: 'SATF updates only active thermal frontier and ignition candidates. inactive world is not scanned.',
  };
  ui.modelNote.textContent = notes[ui.model.value as ModelType];
}

function updateVisuals(time: number) {
  const showHeat = ui.showHeat.checked;
  for (let instanceId = 0; instanceId < instanceToCell.length; instanceId++) {
    const cell = instanceToCell[instanceId];
    const material = world.material[cell];
    baseColor(material, tmpColor);
    const vs = sim.voxelVisualState(cell);
    if (vs.state === 2) {
      tmpColor.lerp(burnedColor, 0.84);
    } else if (vs.state === 1) {
      tmpColor.copy(flameMid).lerp(flameHot, 0.35 + 0.25 * Math.sin(time * 9 + cell % 13));
    } else if (showHeat && vs.heat > 0.04) {
      heatColor.setHex(0xff3d00);
      tmpColor.lerp(heatColor, Math.min(0.82, vs.heat / 1.8));
    }
    voxelMesh.setColorAt(instanceId, tmpColor);
  }
  if (voxelMesh.instanceColor) voxelMesh.instanceColor.needsUpdate = true;

  const burning = sim.burningPositions();
  const flameAttr = flamePoints.geometry.getAttribute('position') as THREE.BufferAttribute;
  const smokeAttr = smokePoints.geometry.getAttribute('position') as THREE.BufferAttribute;
  const maxFlames = flameAttr.count;
  const maxSmoke = smokeAttr.count;
  const flameCount = Math.min(maxFlames, burning.length);
  const smokeCount = Math.min(maxSmoke, Math.floor(burning.length * 0.6));
  for (let k = 0; k < flameCount; k++) {
    const [x, y, z] = burning[k];
    const jitter = Math.sin(time * 8 + k * 17.17) * 0.18;
    flameAttr.setXYZ(k, x - world.W / 2 + 0.5 + jitter, y + 1.0 + 0.25 * Math.sin(time * 11 + k), z - world.D / 2 + 0.5 + Math.cos(time * 7 + k) * 0.14);
  }
  for (let k = 0; k < smokeCount; k++) {
    const [x, y, z] = burning[(k * 2) % burning.length];
    const rise = 1.8 + ((time * 0.7 + k * 0.37) % 3.2);
    smokeAttr.setXYZ(k, x - world.W / 2 + 0.5 + Math.sin(time + k) * 0.5, y + rise, z - world.D / 2 + 0.5 + Math.cos(time * 0.8 + k) * 0.5);
  }
  flamePoints.geometry.setDrawRange(0, flameCount);
  smokePoints.geometry.setDrawRange(0, smokeCount);
  flameAttr.needsUpdate = true;
  smokeAttr.needsUpdate = true;

  const frontierAttr = frontierPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
  let frontierCount = 0;
  if (ui.showFrontier.checked && sim.model === 'satf') {
    for (const cell of sim.activeSet) {
      if (frontierCount >= frontierAttr.count) break;
      const [x, y, z] = world.xyz(cell);
      frontierAttr.setXYZ(frontierCount++, x - world.W / 2 + 0.5, y + 0.65, z - world.D / 2 + 0.5);
    }
  }
  frontierPoints.geometry.setDrawRange(0, frontierCount);
  frontierAttr.needsUpdate = true;

  if (burning.length > 0) {
    let sx = 0, sy = 0, sz = 0;
    for (const [x, y, z] of burning.slice(0, 100)) { sx += x; sy += y; sz += z; }
    const n = Math.min(100, burning.length);
    fireLight.position.set(sx / n - world.W / 2, sy / n + 3, sz / n - world.D / 2);
    fireLight.intensity = Math.min(95, 6 + burning.length * 0.15);
  } else {
    fireLight.intensity = 0;
  }
}

function percentile(values: number[], p: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

function mean(values: number[]): number {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
}

function updateMetrics(ms: number, stats: StepStats) {
  stepTimes.push(ms);
  if (stepTimes.length > 120) stepTimes.shift();
  ui.metricMs.textContent = mean(stepTimes).toFixed(2);
  ui.metricP95.textContent = percentile(stepTimes, 95).toFixed(2);
  ui.metricActive.textContent = `${stats.scanned.toLocaleString()} / ${stats.active.toLocaleString()}`;
  ui.metricBurning.textContent = stats.burning.toLocaleString();
  ui.metricMemory.textContent = `${(stats.memoryBytes / 1024 / 1024).toFixed(1)} MB`;
  ui.metricFps.textContent = currentFps.toFixed(0);
}

function manualStep() {
  const dt = 1 / Number(ui.simRate.value);
  const t0 = performance.now();
  const stats = sim.step(dt);
  const elapsed = performance.now() - t0;
  lastStats = stats;
  updateMetrics(elapsed, stats);
}

function animate(now: number) {
  requestAnimationFrame(animate);
  const frameDt = Math.min(0.1, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  fpsFrames++;
  fpsTime += frameDt;
  if (fpsTime >= 0.5) {
    currentFps = fpsFrames / fpsTime;
    fpsFrames = 0;
    fpsTime = 0;
  }

  controls.autoRotate = ui.autoRotate.checked;
  controls.autoRotateSpeed = 0.8;
  controls.update();

  if (!paused) {
    accumulator += frameDt;
    const stepDt = 1 / Number(ui.simRate.value);
    let iterations = 0;
    while (accumulator >= stepDt && iterations < 2) {
      const t0 = performance.now();
      const stats = sim.step(stepDt);
      const elapsed = performance.now() - t0;
      lastStats = stats;
      updateMetrics(elapsed, stats);
      accumulator -= stepDt;
      iterations++;
    }
    if (accumulator > stepDt * 3) accumulator = 0;
  }

  updateVisuals(now / 1000);
  renderer.render(scene, camera);
}

function pointerToCell(event: PointerEvent): number | null {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObject(voxelMesh);
  if (hits.length && hits[0].instanceId !== undefined) return instanceToCell[hits[0].instanceId];
  const groundHits = raycaster.intersectObject(groundPlane);
  if (groundHits.length) {
    const p = groundHits[0].point;
    const x = Math.floor(p.x + world.W / 2);
    const z = Math.floor(p.z + world.D / 2);
    if (x >= 0 && x < world.W && z >= 0 && z < world.D) {
      const y = world.heights[x + world.W * z];
      return world.idx(x, y, z);
    }
  }
  return null;
}

function bindUi() {
  for (const input of [ui.windSpeed, ui.windAngle, ui.moisture, ui.simRate]) {
    input.addEventListener('input', () => {
      controlLabels();
      sim.controls = currentControls();
    });
  }
  ui.model.addEventListener('change', rebuildSimulationOnly);
  ui.worldSize.addEventListener('change', rebuildWorld);
  ui.igniteCenter.addEventListener('click', () => sim.igniteCenter());
  ui.igniteLine.addEventListener('click', () => sim.igniteLine());
  ui.igniteRandom.addEventListener('click', () => sim.igniteRandom(Math.floor(Math.random() * 100000)));
  ui.pause.addEventListener('click', () => {
    paused = !paused;
    ui.pause.textContent = paused ? 'Resume' : 'Pause';
  });
  ui.stepOnce.addEventListener('click', manualStep);
  ui.reset.addEventListener('click', rebuildSimulationOnly);
  renderer.domElement.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const cell = pointerToCell(event);
    if (cell !== null) {
      const [x, y, z] = world.xyz(cell);
      sim.igniteAt(x, y, z);
    }
  });
  ui.runBenchmark.addEventListener('click', () => void runBenchmark());
}

interface BenchResult {
  model: ModelType;
  label: string;
  meanMs: number;
  p95Ms: number;
  activeMean: number;
  burningEnd: number;
  memoryBytes: number;
}

async function runBenchmark() {
  ui.runBenchmark.disabled = true;
  ui.benchmarkResults.innerHTML = '';
  const models: [ModelType, string][] = [
    ['dense', 'Dense voxel'],
    ['uniform', 'Uniform grid'],
    ['object', 'Object graph'],
    ['satf', 'SATF'],
  ];
  const results: BenchResult[] = [];
  const steps = 150;
  const dt = 1 / 15;
  for (const [model, label] of models) {
    ui.benchmarkStatus.textContent = `Running ${label}…`;
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const benchWorld = createWorld(ui.worldSize.value as WorldSize, 1337);
    const benchSim = createSimulation(benchWorld, model, currentControls());
    benchSim.igniteCenter();
    const times: number[] = [];
    let activeSum = 0;
    let finalStats: StepStats = { scanned: 0, active: 0, burning: 0, memoryBytes: 0 };
    for (let s = 0; s < steps; s++) {
      const t0 = performance.now();
      finalStats = benchSim.step(dt);
      times.push(performance.now() - t0);
      activeSum += finalStats.scanned;
    }
    results.push({
      model,
      label,
      meanMs: mean(times),
      p95Ms: percentile(times, 95),
      activeMean: activeSum / steps,
      burningEnd: finalStats.burning,
      memoryBytes: finalStats.memoryBytes,
    });
  }

  const maxMs = Math.max(...results.map((r) => r.meanMs), 0.001);
  ui.benchmarkResults.innerHTML = results.map((r) => {
    const width = Math.max(2, (r.meanMs / maxMs) * 100);
    const memory = (r.memoryBytes / 1024 / 1024).toFixed(1);
    return `<div class="bench-row">
      <div class="name">${r.label}</div>
      <div class="bar-wrap"><div class="bar" style="width:${width}%"></div></div>
      <div class="value">${r.meanMs.toFixed(2)} ms</div>
    </div>
    <div class="bench-details">p95 ${r.p95Ms.toFixed(2)} ms · avg scanned ${Math.round(r.activeMean).toLocaleString()} · burning end ${r.burningEnd.toLocaleString()} · model memory ${memory} MB</div>`;
  }).join('');

  const dense = results.find((r) => r.model === 'dense');
  const satf = results.find((r) => r.model === 'satf');
  if (dense && satf && satf.meanMs > 0) {
    const ratio = dense.meanMs / satf.meanMs;
    ui.benchmarkStatus.textContent = ratio >= 1
      ? `Selesai. SATF ${ratio.toFixed(1)}× lebih cepat dari Dense pada run ini.`
      : `Selesai. SATF ${(1 / ratio).toFixed(1)}× lebih lambat dari Dense pada run ini.`;
  } else {
    ui.benchmarkStatus.textContent = 'Selesai.';
  }
  ui.runBenchmark.disabled = false;
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

controlLabels();
bindUi();
rebuildWorld();
requestAnimationFrame(animate);
