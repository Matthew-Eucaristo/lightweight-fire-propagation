export type ModelType = 'dense' | 'uniform' | 'object' | 'satf';
export type WorldSize = 'small' | 'medium' | 'large';

export const MAT = {
  AIR: 0,
  SOIL: 1,
  GRASS: 2,
  WOOD: 3,
  LEAF: 4,
  STONE: 5,
} as const;

export interface MaterialDef {
  burnable: boolean;
  fuel: number;
  burnRate: number;
  ignition: number;
  heatOutput: number;
  moisture: number;
}

export const MATERIALS: Record<number, MaterialDef> = {
  [MAT.AIR]: { burnable: false, fuel: 0, burnRate: 0, ignition: Infinity, heatOutput: 0, moisture: 0 },
  [MAT.SOIL]: { burnable: false, fuel: 0, burnRate: 0, ignition: Infinity, heatOutput: 0, moisture: 0 },
  [MAT.GRASS]: { burnable: true, fuel: 0.75, burnRate: 0.13, ignition: 0.72, heatOutput: 2.7, moisture: 0.35 },
  [MAT.WOOD]: { burnable: true, fuel: 4.2, burnRate: 0.075, ignition: 1.55, heatOutput: 3.5, moisture: 0.28 },
  [MAT.LEAF]: { burnable: true, fuel: 1.15, burnRate: 0.17, ignition: 0.66, heatOutput: 2.9, moisture: 0.42 },
  [MAT.STONE]: { burnable: false, fuel: 0, burnRate: 0, ignition: Infinity, heatOutput: 0, moisture: 0 },
};

export interface WorldObject {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  material: number;
  fuel: number;
  voxels: number[];
}

export interface WorldConfig {
  size: WorldSize;
  seed: number;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a += 0x6D2B79F5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class VoxelWorld {
  readonly W: number;
  readonly H: number;
  readonly D: number;
  readonly N: number;
  readonly material: Uint8Array;
  readonly fuel0: Float32Array;
  readonly moisture0: Float32Array;
  readonly objectId: Int32Array;
  readonly heights: Uint8Array;
  readonly objects: WorldObject[] = [];
  readonly renderCells: number[] = [];

  constructor(config: WorldConfig) {
    const dims = {
      small: [64, 20, 64],
      medium: [80, 24, 80],
      large: [96, 28, 96],
    }[config.size];
    this.W = dims[0];
    this.H = dims[1];
    this.D = dims[2];
    this.N = this.W * this.H * this.D;
    this.material = new Uint8Array(this.N);
    this.fuel0 = new Float32Array(this.N);
    this.moisture0 = new Float32Array(this.N);
    this.objectId = new Int32Array(this.N).fill(-1);
    this.heights = new Uint8Array(this.W * this.D);
    this.generate(config.seed);
  }

  idx(x: number, y: number, z: number): number {
    return x + this.W * (z + this.D * y);
  }

  xyz(i: number): [number, number, number] {
    const y = Math.floor(i / (this.W * this.D));
    const rem = i - y * this.W * this.D;
    const z = Math.floor(rem / this.W);
    const x = rem - z * this.W;
    return [x, y, z];
  }

  inBounds(x: number, y: number, z: number): boolean {
    return x >= 0 && x < this.W && y >= 0 && y < this.H && z >= 0 && z < this.D;
  }

  private heightAt(x: number, z: number): number {
    const nx = x / this.W;
    const nz = z / this.D;
    const rolling = Math.sin(nx * Math.PI * 3.1) * 1.2 + Math.cos(nz * Math.PI * 2.7) * 1.1 + Math.sin((nx + nz) * Math.PI * 4.0) * 0.55;
    return Math.max(2, Math.min(this.H - 8, Math.floor(4 + rolling)));
  }

  private setCell(x: number, y: number, z: number, material: number, objectId = -1) {
    if (!this.inBounds(x, y, z)) return;
    const i = this.idx(x, y, z);
    this.material[i] = material;
    const def = MATERIALS[material];
    this.fuel0[i] = def.fuel;
    this.moisture0[i] = def.moisture;
    this.objectId[i] = objectId;
  }

  private addObjectVoxel(obj: WorldObject, x: number, y: number, z: number, material: number) {
    if (!this.inBounds(x, y, z)) return;
    const i = this.idx(x, y, z);
    this.setCell(x, y, z, material, obj.id);
    obj.voxels.push(i);
  }

  private generate(seed: number) {
    const rng = mulberry32(seed);
    for (let z = 0; z < this.D; z++) {
      for (let x = 0; x < this.W; x++) {
        const h = this.heightAt(x, z);
        this.heights[x + this.W * z] = h;
        for (let y = 0; y <= h; y++) {
          const mat = y === h ? MAT.GRASS : MAT.SOIL;
          this.setCell(x, y, z, mat);
          if (mat === MAT.GRASS) {
            const i = this.idx(x, y, z);
            this.moisture0[i] = 0.2 + rng() * 0.55;
            if (rng() < 0.045) this.fuel0[i] *= 0.55;
          }
        }
        if ((x + z) % 19 === 0 && rng() < 0.28) {
          this.setCell(x, h, z, MAT.STONE);
        }
      }
    }

    let nextObjectId = 0;
    const treeCount = this.W >= 96 ? 34 : this.W >= 80 ? 27 : 20;
    for (let t = 0; t < treeCount; t++) {
      const x = 5 + Math.floor(rng() * (this.W - 10));
      const z = 5 + Math.floor(rng() * (this.D - 10));
      const ground = this.heights[x + this.W * z];
      const trunkH = 3 + Math.floor(rng() * 4);
      if (ground + trunkH + 2 >= this.H) continue;
      const obj: WorldObject = {
        id: nextObjectId++, x, y: ground + trunkH, z,
        radius: 4.5, material: MAT.WOOD, fuel: 5 + rng() * 2, voxels: [],
      };
      for (let y = ground + 1; y <= ground + trunkH; y++) this.addObjectVoxel(obj, x, y, z, MAT.WOOD);
      const crownY = ground + trunkH;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          for (let dz = -2; dz <= 2; dz++) {
            const dist = Math.abs(dx) + Math.abs(dz) + Math.abs(dy) * 1.4;
            if (dist <= 2.8 && rng() > 0.13) this.addObjectVoxel(obj, x + dx, crownY + dy, z + dz, MAT.LEAF);
          }
        }
      }
      this.objects.push(obj);
    }

    const crateCount = this.W >= 96 ? 12 : 9;
    for (let c = 0; c < crateCount; c++) {
      const x = 7 + Math.floor(rng() * (this.W - 14));
      const z = 7 + Math.floor(rng() * (this.D - 14));
      const ground = this.heights[x + this.W * z];
      const obj: WorldObject = {
        id: nextObjectId++, x, y: ground + 1, z,
        radius: 3.2, material: MAT.WOOD, fuel: 3.5 + rng(), voxels: [],
      };
      for (let dx = 0; dx < 2; dx++) for (let dz = 0; dz < 2; dz++) for (let dy = 1; dy <= 2; dy++) {
        this.addObjectVoxel(obj, x + dx, ground + dy, z + dz, MAT.WOOD);
      }
      this.objects.push(obj);
    }

    for (let i = 0; i < this.N; i++) {
      const m = this.material[i];
      if (m === MAT.GRASS || m === MAT.WOOD || m === MAT.LEAF) this.renderCells.push(i);
    }
  }
}

export interface ControlSettings {
  windSpeed: number;
  windAngleDeg: number;
  moisture: number;
}

interface BurnoutEvent {
  time: number;
  cell: number;
}

class BurnoutHeap {
  private items: BurnoutEvent[] = [];

  get size() { return this.items.length; }

  peek(): BurnoutEvent | undefined { return this.items[0]; }

  push(event: BurnoutEvent) {
    this.items.push(event);
    let i = this.items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.items[parent].time <= this.items[i].time) break;
      [this.items[parent], this.items[i]] = [this.items[i], this.items[parent]];
      i = parent;
    }
  }

  pop(): BurnoutEvent | undefined {
    if (!this.items.length) return undefined;
    const first = this.items[0];
    const last = this.items.pop()!;
    if (this.items.length) {
      this.items[0] = last;
      let i = 0;
      for (;;) {
        const left = i * 2 + 1;
        const right = left + 1;
        let smallest = i;
        if (left < this.items.length && this.items[left].time < this.items[smallest].time) smallest = left;
        if (right < this.items.length && this.items[right].time < this.items[smallest].time) smallest = right;
        if (smallest === i) break;
        [this.items[smallest], this.items[i]] = [this.items[i], this.items[smallest]];
        i = smallest;
      }
    }
    return first;
  }
}

export interface StepStats {
  scanned: number;
  active: number;
  burning: number;
  memoryBytes: number;
}

export class FireSimulation {
  readonly world: VoxelWorld;
  model: ModelType;
  controls: ControlSettings;
  state: Uint8Array;
  heat: Float32Array;
  fuel: Float32Array;
  moisture: Float32Array;
  activeSet = new Set<number>();
  burnoutTime: Float32Array;
  burnoutQueue = new BurnoutHeap();
  burningCells: number[] = [];
  burningCellSet = new Set<number>();
  time = 0;

  uw: number;
  ud: number;
  uState: Uint8Array;
  uHeat: Float32Array;
  uFuel: Float32Array;
  uMoisture: Float32Array;

  objState: Uint8Array;
  objHeat: Float32Array;
  objFuel: Float32Array;
  objEdges: [number, number, number][] = [];

  constructor(world: VoxelWorld, model: ModelType, controls: ControlSettings) {
    this.world = world;
    this.model = model;
    this.controls = { ...controls };
    this.state = new Uint8Array(world.N);
    this.heat = new Float32Array(world.N);
    this.fuel = new Float32Array(world.fuel0);
    this.moisture = new Float32Array(world.N);
    this.burnoutTime = new Float32Array(world.N).fill(-1);
    for (let i = 0; i < world.N; i++) this.moisture[i] = world.moisture0[i] * (0.35 + controls.moisture * 1.3);

    this.uw = Math.ceil(world.W / 2);
    this.ud = Math.ceil(world.D / 2);
    const un = this.uw * this.ud;
    this.uState = new Uint8Array(un);
    this.uHeat = new Float32Array(un);
    this.uFuel = new Float32Array(un);
    this.uMoisture = new Float32Array(un);
    for (let z = 0; z < this.ud; z++) for (let x = 0; x < this.uw; x++) {
      const wx = Math.min(world.W - 1, x * 2);
      const wz = Math.min(world.D - 1, z * 2);
      const h = world.heights[wx + world.W * wz];
      const wi = world.idx(wx, h, wz);
      const ui = x + this.uw * z;
      this.uFuel[ui] = world.material[wi] === MAT.STONE ? 0 : 1.2;
      this.uMoisture[ui] = world.moisture0[wi] * (0.35 + controls.moisture * 1.3);
    }

    const on = world.objects.length;
    this.objState = new Uint8Array(on);
    this.objHeat = new Float32Array(on);
    this.objFuel = new Float32Array(on);
    for (const obj of world.objects) this.objFuel[obj.id] = obj.fuel;
    for (let a = 0; a < on; a++) {
      for (let b = a + 1; b < on; b++) {
        const oa = world.objects[a];
        const ob = world.objects[b];
        const dx = oa.x - ob.x;
        const dz = oa.z - ob.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < 11) this.objEdges.push([a, b, dist]);
      }
    }
  }

  private burnable(i: number): boolean {
    return MATERIALS[this.world.material[i]].burnable;
  }

  private ignitionThreshold(i: number): number {
    return MATERIALS[this.world.material[i]].ignition * (1 + this.moisture[i] * 2.4);
  }

  private wind3(): [number, number, number] {
    const a = this.controls.windAngleDeg * Math.PI / 180;
    return [Math.cos(a), 0.2, Math.sin(a)];
  }

  igniteCell(i: number): boolean {
    if (this.model === 'object') {
      const oid = this.world.objectId[i];
      if (oid >= 0) return this.igniteObject(oid);
      return this.igniteNearestObject(i);
    }
    if (this.model === 'uniform') {
      const [x, , z] = this.world.xyz(i);
      return this.igniteUniform(x, z);
    }
    if (!this.burnable(i) || this.state[i] !== 0) return false;
    this.state[i] = 1;
    this.heat[i] = Math.max(this.heat[i], 2.3);
    this.burningCellSet.add(i);
    if (!this.burningCells.includes(i)) this.burningCells.push(i);
    if (this.model === 'satf') {
      const def = MATERIALS[this.world.material[i]];
      const burnoutAt = this.time + this.fuel[i] / Math.max(0.0001, def.burnRate);
      this.burnoutTime[i] = burnoutAt;
      this.burnoutQueue.push({ time: burnoutAt, cell: i });
      this.activeSet.add(i);
      this.activateRadius(i, 2);
    }
    return true;
  }

  igniteAt(x: number, y: number, z: number): boolean {
    if (!this.world.inBounds(x, y, z)) return false;
    const direct = this.world.idx(x, y, z);
    if (this.igniteCell(direct)) return true;
    for (let r = 1; r <= 4; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r && Math.abs(dz) !== r) continue;
        const xx = x + dx, yy = y + dy, zz = z + dz;
        if (!this.world.inBounds(xx, yy, zz)) continue;
        const ii = this.world.idx(xx, yy, zz);
        if (this.burnable(ii) && this.igniteCell(ii)) return true;
      }
    }
    return false;
  }

  igniteCenter() {
    const x = Math.floor(this.world.W / 2);
    const z = Math.floor(this.world.D / 2);
    const h = this.world.heights[x + this.world.W * z];
    return this.igniteAt(x, h, z);
  }

  igniteRandom(seed = 1) {
    const rng = mulberry32(seed + Math.floor(this.time * 1000));
    if (this.model === 'object') return this.igniteObject(Math.floor(rng() * this.world.objects.length));
    for (let tries = 0; tries < 300; tries++) {
      const i = this.world.renderCells[Math.floor(rng() * this.world.renderCells.length)];
      if (this.igniteCell(i)) return true;
    }
    return this.igniteCenter();
  }

  igniteLine() {
    let count = 0;
    const z = Math.floor(this.world.D / 2);
    for (let x = Math.floor(this.world.W * 0.2); x < this.world.W * 0.8; x += 3) {
      const h = this.world.heights[x + this.world.W * z];
      if (this.igniteAt(x, h, z)) count++;
    }
    return count;
  }

  private igniteUniform(x: number, z: number): boolean {
    const ux = Math.max(0, Math.min(this.uw - 1, Math.floor(x / 2)));
    const uz = Math.max(0, Math.min(this.ud - 1, Math.floor(z / 2)));
    const ui = ux + this.uw * uz;
    if (this.uFuel[ui] <= 0 || this.uState[ui] !== 0) return false;
    this.uState[ui] = 1;
    this.uHeat[ui] = 2.4;
    return true;
  }

  private igniteObject(id: number): boolean {
    if (id < 0 || id >= this.world.objects.length || this.objState[id] !== 0) return false;
    this.objState[id] = 1;
    this.objHeat[id] = 2.4;
    return true;
  }

  private igniteNearestObject(i: number): boolean {
    const [x, y, z] = this.world.xyz(i);
    let best = -1;
    let bestD = Infinity;
    for (const obj of this.world.objects) {
      const dx = obj.x - x, dy = obj.y - y, dz = obj.z - z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < bestD) { bestD = d; best = obj.id; }
    }
    return this.igniteObject(best);
  }

  private activateRadius(center: number, radius: number) {
    const [cx, cy, cz] = this.world.xyz(center);
    for (let dy = -radius; dy <= radius; dy++) for (let dz = -radius; dz <= radius; dz++) for (let dx = -radius; dx <= radius; dx++) {
      const x = cx + dx, y = cy + dy, z = cz + dz;
      if (!this.world.inBounds(x, y, z)) continue;
      const ii = this.world.idx(x, y, z);
      if (this.burnable(ii) || this.state[ii] !== 0) this.activeSet.add(ii);
    }
  }

  private addHeat(i: number, amount: number, activate: boolean) {
    if (amount <= 0 || !Number.isFinite(amount)) return;
    this.heat[i] += amount;
    if (this.state[i] === 0 && this.burnable(i) && this.heat[i] >= this.ignitionThreshold(i)) {
      this.igniteCell(i);
    }
    if (activate && (this.burnable(i) || this.state[i] !== 0)) this.activeSet.add(i);
  }

  private spreadHeatFrom(i: number, dt: number, energy: number, activate: boolean) {
    const [cx, cy, cz] = this.world.xyz(i);
    const [wx, wy, wz] = this.wind3();
    const windLen = Math.sqrt(wx * wx + wy * wy + wz * wz);
    const nwx = wx / windLen, nwy = wy / windLen, nwz = wz / windLen;

    // Contact/convection transfer to adjacent burnable matter. Air itself is not
    // expensive authoritative state in SATF; empty-space transfer is represented
    // as direct radius-limited radiation/convection impulses to fuel.
    for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0 && dz === 0) continue;
      const x = cx + dx, y = cy + dy, z = cz + dz;
      if (!this.world.inBounds(x, y, z)) continue;
      const j = this.world.idx(x, y, z);
      if (!this.burnable(j)) continue;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const windDot = Math.max(0, (dx * nwx + dy * nwy + dz * nwz) / dist);
      const windBoost = 1 + this.controls.windSpeed * 0.2 * windDot;
      const verticalBoost = dy > 0 ? 1.55 : dy < 0 ? 0.58 : 1.0;
      const amount = energy * dt * (0.24 / dist) * windBoost * verticalBoost;
      this.addHeat(j, amount, activate);
    }

    // Approximate radiation/preheating through empty space. This keeps the model
    // physically plausible without turning the air volume into persistent state.
    for (let dy = -2; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq <= 2 || distSq > 8) continue;
      const x = cx + dx, y = cy + dy, z = cz + dz;
      if (!this.world.inBounds(x, y, z)) continue;
      const j = this.world.idx(x, y, z);
      if (!this.burnable(j) || this.state[j] !== 0) continue;
      const dist = Math.sqrt(distSq);
      const windDot = Math.max(0, (dx * nwx + dy * nwy + dz * nwz) / dist);
      const windBoost = 1 + this.controls.windSpeed * 0.12 * windDot;
      const amount = energy * dt * 0.045 * windBoost / distSq;
      this.addHeat(j, amount, activate);
    }
  }

  private processBurningVoxel(i: number, dt: number, activate: boolean): boolean {
    const m = this.world.material[i];
    const def = MATERIALS[m];
    this.heat[i] = Math.max(this.heat[i], 2.1);
    this.fuel[i] -= def.burnRate * dt;
    this.spreadHeatFrom(i, dt, def.heatOutput, activate);
    if (this.fuel[i] <= 0) {
      this.state[i] = 2;
      this.burningCellSet.delete(i);
      this.heat[i] = Math.max(this.heat[i], 0.9);
    }
    return true;
  }

  private processHeatedVoxel(i: number, dt: number, activate: boolean): boolean {
    const m = this.world.material[i];
    if (m === MAT.AIR) {
      this.heat[i] *= Math.pow(0.35, dt);
    } else {
      if (this.moisture[i] > 0 && this.heat[i] > 0.15) {
        this.moisture[i] = Math.max(0, this.moisture[i] - this.heat[i] * 0.018 * dt);
      }
      this.heat[i] *= Math.pow(m === MAT.SOIL || m === MAT.STONE ? 0.72 : 0.9, dt);
    }
    return this.heat[i] > 0.035 || this.state[i] === 1;
  }

  private processVoxel(i: number, dt: number, activate: boolean): boolean {
    if (this.state[i] === 1) return this.processBurningVoxel(i, dt, activate);
    return this.processHeatedVoxel(i, dt, activate);
  }

  private hasUnburnedFuelNeighbor(i: number): boolean {
    const [cx, cy, cz] = this.world.xyz(i);
    for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0 && dz === 0) continue;
      const x = cx + dx, y = cy + dy, z = cz + dz;
      if (!this.world.inBounds(x, y, z)) continue;
      const j = this.world.idx(x, y, z);
      if (this.burnable(j) && this.state[j] === 0) return true;
    }
    return false;
  }

  private processSatfVoxel(i: number, dt: number): boolean {
    if (this.state[i] === 1) {
      this.heat[i] = Math.max(this.heat[i], 2.1);
      const frontier = this.hasUnburnedFuelNeighbor(i);
      if (frontier) {
        const def = MATERIALS[this.world.material[i]];
        this.spreadHeatFrom(i, dt, def.heatOutput, true);
        return true;
      }
      // Interior burning fuel is represented by its scheduled burnout event.
      // It does not need per-tick stencil work while it cannot ignite anything new.
      return false;
    }
    return this.processHeatedVoxel(i, dt, true);
  }

  private stepDense(dt: number): StepStats {
    let burning = 0;
    this.burningCells.length = 0;
    for (let i = 0; i < this.world.N; i++) {
      this.processVoxel(i, dt, false);
      if (this.state[i] === 1) {
        burning++;
        this.burningCells.push(i);
      }
    }
    return { scanned: this.world.N, active: this.world.N, burning, memoryBytes: this.memoryEstimate(this.world.N) };
  }

  private stepSatf(dt: number): StepStats {
    let scanned = 0;
    let burning = 0;
    this.burningCells.length = 0;

    for (;;) {
      const next = this.burnoutQueue.peek();
      if (!next || next.time > this.time) break;
      this.burnoutQueue.pop();
      if (this.state[next.cell] === 1) {
        this.state[next.cell] = 2;
        this.burningCellSet.delete(next.cell);
        this.fuel[next.cell] = 0;
        this.heat[next.cell] = Math.max(this.heat[next.cell], 0.85);
        this.activeSet.add(next.cell);
      }
    }

    const activeNow = Array.from(this.activeSet);
    for (const i of activeNow) {
      scanned++;
      const alive = this.processSatfVoxel(i, dt);
      if (!alive && this.state[i] !== 1) this.activeSet.delete(i);
      if (!alive && this.state[i] === 1) this.activeSet.delete(i);
    }

    // Burning count is tracked incrementally; interior burning cells can be asleep
    // because their burnout is already scheduled in the event queue.
    burning = this.burningCellSet.size;

    return { scanned, active: this.activeSet.size, burning, memoryBytes: this.memoryEstimate(Math.max(1, this.activeSet.size + this.burnoutQueue.size)) };
  }

  private stepUniform(dt: number): StepStats {
    let burning = 0;
    const [wx, , wz] = this.wind3();
    for (let z = 0; z < this.ud; z++) for (let x = 0; x < this.uw; x++) {
      const i = x + this.uw * z;
      if (this.uState[i] === 1) {
        burning++;
        this.uHeat[i] = Math.max(this.uHeat[i], 2.0);
        this.uFuel[i] -= 0.1 * dt;
        const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
        for (const [dx,dz] of dirs) {
          const xx = x + dx, zz = z + dz;
          if (xx < 0 || xx >= this.uw || zz < 0 || zz >= this.ud) continue;
          const dot = Math.max(0, dx * wx + dz * wz);
          const j = xx + this.uw * zz;
          const amount = 2.1 * dt * 0.12 * (1 + this.controls.windSpeed * 0.24 * dot);
          this.uHeat[j] += amount;
          const threshold = 0.75 * (1 + this.uMoisture[j] * 2.4);
          if (this.uState[j] === 0 && this.uFuel[j] > 0 && this.uHeat[j] > threshold) {
            this.uState[j] = 1;
            this.uHeat[j] = Math.max(this.uHeat[j], 1.8);
          }
        }
        if (this.uFuel[i] <= 0) this.uState[i] = 2;
      } else {
        this.uHeat[i] *= Math.pow(0.82, dt);
      }
    }
    const un = this.uw * this.ud;
    return { scanned: un, active: un, burning, memoryBytes: this.memoryEstimate(un) };
  }

  private stepObject(dt: number): StepStats {
    let burning = 0;
    const [wx, , wz] = this.wind3();
    const heatAdd = new Float32Array(this.world.objects.length);
    for (const obj of this.world.objects) {
      const id = obj.id;
      if (this.objState[id] === 1) {
        burning++;
        this.objHeat[id] = Math.max(this.objHeat[id], 2.0);
        this.objFuel[id] -= 0.09 * dt;
        if (this.objFuel[id] <= 0) this.objState[id] = 2;
      } else {
        this.objHeat[id] *= Math.pow(0.84, dt);
      }
    }
    for (const [a, b, dist] of this.objEdges) {
      for (const [from, to] of [[a, b], [b, a]] as const) {
        if (this.objState[from] !== 1) continue;
        const oa = this.world.objects[from];
        const ob = this.world.objects[to];
        const dx = ob.x - oa.x;
        const dz = ob.z - oa.z;
        const len = Math.max(0.001, Math.sqrt(dx * dx + dz * dz));
        const windDot = Math.max(0, (dx / len) * wx + (dz / len) * wz);
        heatAdd[to] += 1.75 * dt * (1 / Math.max(1.5, dist)) * (1 + this.controls.windSpeed * 0.22 * windDot);
      }
    }
    for (let i = 0; i < heatAdd.length; i++) {
      this.objHeat[i] += heatAdd[i];
      const threshold = 1.05 * (1 + this.controls.moisture * 1.7);
      if (this.objState[i] === 0 && this.objHeat[i] > threshold) this.igniteObject(i);
    }
    return {
      scanned: this.world.objects.length,
      active: this.world.objects.length,
      burning,
      memoryBytes: this.memoryEstimate(this.world.objects.length * 18 + this.objEdges.length),
    };
  }

  step(dt: number): StepStats {
    this.time += dt;
    if (this.model === 'dense') return this.stepDense(dt);
    if (this.model === 'uniform') return this.stepUniform(dt);
    if (this.model === 'object') return this.stepObject(dt);
    return this.stepSatf(dt);
  }

  memoryEstimate(activeUnits: number): number {
    const n = this.world.N;
    if (this.model === 'dense') return n * 14;
    if (this.model === 'uniform') return n + this.uw * this.ud * 22;
    if (this.model === 'object') return n + this.world.objects.length * 96 + this.objEdges.length * 12;
    return n * 2 + activeUnits * 30 + this.burningCells.length * 10;
  }

  voxelVisualState(i: number): { state: number; heat: number } {
    if (this.model === 'object') {
      const oid = this.world.objectId[i];
      if (oid >= 0) return { state: this.objState[oid], heat: this.objHeat[oid] };
      return { state: 0, heat: 0 };
    }
    if (this.model === 'uniform') {
      const [x, , z] = this.world.xyz(i);
      const ui = Math.floor(x / 2) + this.uw * Math.floor(z / 2);
      return { state: this.uState[ui] ?? 0, heat: this.uHeat[ui] ?? 0 };
    }
    return { state: this.state[i], heat: this.heat[i] };
  }

  burningPositions(): [number, number, number][] {
    const out: [number, number, number][] = [];
    if (this.model === 'object') {
      for (const obj of this.world.objects) if (this.objState[obj.id] === 1) out.push([obj.x, obj.y, obj.z]);
      return out;
    }
    if (this.model === 'uniform') {
      for (let z = 0; z < this.ud; z++) for (let x = 0; x < this.uw; x++) {
        if (this.uState[x + this.uw * z] !== 1) continue;
        const wx = Math.min(this.world.W - 1, x * 2);
        const wz = Math.min(this.world.D - 1, z * 2);
        out.push([wx, this.world.heights[wx + this.world.W * wz] + 1, wz]);
      }
      return out;
    }
    const source = this.model === 'satf' ? Array.from(this.burningCellSet) : this.burningCells;
    for (const i of source) out.push(this.world.xyz(i));
    return out;
  }
}

export function createWorld(size: WorldSize, seed = 1337): VoxelWorld {
  return new VoxelWorld({ size, seed });
}

export function createSimulation(world: VoxelWorld, model: ModelType, controls: ControlSettings): FireSimulation {
  return new FireSimulation(world, model, controls);
}
