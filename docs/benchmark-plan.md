# Benchmark Plan — Lightweight Fire Propagation

Dokumen ini mendefinisikan benchmark yang dibutuhkan agar paper punya measured results, bukan hanya literature synthesis.

## Tujuan evaluasi

Membuktikan atau menolak hipotesis utama:

> SATF membuat fire propagation cost lebih tergantung pada active front + events daripada total world volume, dengan plausibility yang lebih baik daripada object-only/grid-only system dan cost jauh lebih rendah daripada dense voxel/full physics.

## Baseline

### B1 — Dense voxel thermal CA

Representasi:
- dense 3D grid;
- setiap voxel menyimpan temperature, state, material id, fuel, moisture;
- update stencil 6/18/26 neighbors per tick.

Fungsi sebagai:
- upper baseline physically explicit;
- worst-case memory/bandwidth;
- referensi pola spread continuous.

### B2 — Object-only graph propagation

Representasi:
- game objects sebagai nodes;
- contact/proximity edges;
- heat battery per object;
- state machine unburned/burning/burned.

Fungsi sebagai:
- lower-cost production-game baseline;
- network/replication-friendly baseline.

Kelemahan yang diharapkan:
- continuous terrain/fuels kurang natural;
- heat lewat ruang kosong lemah;
- hasil spread bisa terlihat node-to-node/artifact.

### B3 — Uniform game grid

Representasi:
- uniform coarse cells seperti Far Cry/Mueller-like;
- heat value + fuel/flammability per cell;
- simple neighbor propagation.

Fungsi sebagai:
- middle baseline ala game production;
- cheap dan mudah dipahami.

### B4 — SATF prototype

Representasi:
- sparse hierarchical tile/object hybrid;
- active frontier compaction;
- event priority queue;
- reduced-order thermal transport;
- ember events;
- LOD/refinement.

Fungsi sebagai:
- kontribusi utama.

### Optional B5 — GPU CA terrain

Representasi:
- 2D/2.5D GPU cellular automata untuk open terrain.

Fungsi sebagai:
- speed reference untuk wildfire terrain;
- bukan solusi arbitrary object/3D.

## Skenario benchmark

### S1 — Voxel forest/open terrain

Tujuan: continuous fuel spread, wind, slope, ember.

Setup:
- terrain grid besar;
- grass/shrub/tree material types;
- moisture patches;
- slope map;
- wind vector;
- ignition di satu titik atau fire line.

Metrics:
- ms/tick;
- memory;
- active cells processed;
- spread area vs time;
- directional bias vs wind;
- ember spot-fire count.

### S2 — Object arena ala Roblox

Tujuan: gameplay object propagation dan suppression.

Setup:
- crates, walls, furniture, fuel barrels;
- object contact graph;
- torch/explosion ignition;
- water/negative heat suppression;
- object destruction states.

Metrics:
- CPU ms/tick vs object count;
- memory;
- object ignition timing consistency;
- replication bytes;
- frame spikes saat streaming/load/unload.

### S3 — Indoor/urban mixed scene

Tujuan: arbitrary 3D propagation melewati object + ruang kosong.

Setup:
- room dengan furniture, wooden beams, paper/cloth materials;
- vertical heat accumulation sederhana;
- door/window openings;
- suppression zone.

Metrics:
- plausibility of ignition order;
- radiation preheating distance;
- vertical bias;
- ms/tick dan memory.

### S4 — Large mostly-idle world stress test

Tujuan: membuktikan active-front scaling.

Setup:
- world sangat besar;
- hanya 0.1–2% area burning;
- variasikan total world size sambil fire size tetap.

Metrics utama:
- dense voxel seharusnya cost naik dengan volume;
- SATF idealnya cost hampir flat + overhead kecil hierarchy;
- memory allocated.

Ini adalah benchmark paling penting untuk klaim novelty.

### S5 — Streaming/spike test

Tujuan: menguji masalah thesis MMO object system.

Setup:
- object/cells dimuat dan di-unload bertahap;
- fire active pada boundary region;
- ukur p95/p99 tick time.

Metrics:
- average ms/tick;
- p95/p99;
- max frame spike;
- allocation count.

## Ablation study

SATF harus dibandingkan terhadap versi dirinya sendiri tanpa fitur tertentu:

| Ablation | Tujuan |
|---|---|
| no event queue | menguji kontribusi event-driven scheduling |
| no sparse tiles / dense backing | menguji kontribusi sparse activation |
| no LOD | menguji spatial/temporal LOD |
| no radiation | menguji pentingnya preheating |
| no embers | menguji discontinuous/spot fire |
| no object heat battery | menguji hybrid object–voxel benefit |
| no burned-cell consolidation | menguji memory/cost leak dari inactive cells |

## Metrics

### Performance metrics

- mean ms/tick;
- p95/p99 ms/tick;
- maximum spike;
- memory bytes allocated;
- active units updated per tick;
- events processed per tick;
- replication bytes/sec;
- compile/startup cost jika memakai JIT/backend GPU.

### Plausibility metrics

- rate of spread directionality terhadap wind/slope;
- ignition delay berdasarkan moisture/material;
- burnout duration berdasarkan fuel load/thickness;
- suppression response time;
- radiation preheat ordering;
- vertical heat bias;
- visual spread continuity/artifact score.

### Scalability metrics

- cost vs total world volume;
- cost vs active fire size;
- cost vs object count;
- memory vs world volume;
- memory vs active fire size;
- network bytes vs fire size/object count.

## Output benchmark

Semua run menghasilkan JSON/CSV:

```json
{
  "model": "satf",
  "scenario": "forest",
  "seed": 123,
  "steps": 600,
  "world_cells": 1000000,
  "active_units_mean": 4210,
  "tick_ms_mean": 1.23,
  "tick_ms_p95": 2.41,
  "memory_bytes": 12345678,
  "replication_bytes_per_sec": 1200,
  "burned_area": 4321
}
```

Visual output:
- time-lapse spread maps;
- heatmap debug;
- active-front overlay;
- chart cost scaling;
- chart memory scaling;
- chart replication bytes.

## Implementasi yang direkomendasikan

### Core

Rust direkomendasikan untuk prototype awal karena:

- native performance;
- memory safety;
- mudah membuat CLI benchmark;
- dapat compile ke WASM untuk browser demo;
- portable lintas OS.

Alternatif: C++20 jika target utama Unreal/native engine integration.

### Struktur awal

```text
crates/
  satf-core/
    src/
      fuel.rs
      material.rs
      tiles.rs
      thermal.rs
      events.rs
      frontier.rs
      embers.rs
      lod.rs
      replication.rs
  satf-bench/
    src/
      main.rs
      scenarios.rs
      baselines.rs
      metrics.rs
```

### Visual demo

Browser demo bisa memakai Three.js/React Three Fiber atau plain WebGPU/WebGL. Demo visual bukan source of truth performance; ia hanya menunjukkan propagation pattern.

## Tahapan kerja

### Phase 1 — Minimal correctness prototype

- dense voxel baseline;
- object-only baseline;
- simple SATF active list;
- one voxel forest scenario;
- deterministic seed;
- CSV metrics.

### Phase 2 — Hybrid architecture

- sparse tile allocation;
- object fuel graph;
- event priority queue;
- ignition/burnout states;
- wind-direction convection.

### Phase 3 — Realism features

- moisture/drying;
- approximate radiation;
- ember events;
- suppression/negative heat;
- material parameter presets.

### Phase 4 — Scalability and ablations

- large idle world;
- streaming/spike test;
- LOD;
- ablations;
- network byte accounting.

### Phase 5 — Paper figures

- architecture diagram;
- cost scaling charts;
- spread time-lapse;
- ablation chart;
- comparison table final;
- qualitative demo screenshots/video.

## Success criteria awal

SATF dianggap layak lanjut ke paper jika:

1. cost pada large idle world jelas lebih rendah daripada dense voxel;
2. memory tidak tumbuh secepat dense voxel;
3. spread pattern lebih plausible daripada object-only;
4. replication state lebih compact daripada continuous field;
5. tidak ada frame spike besar saat tile/object streaming;
6. visual output cukup meyakinkan setelah dipasangkan procedural flames.

Target angka pasti harus ditentukan setelah prototype pertama; jangan mengklaim 10–100× sebelum measured.

## Risiko benchmark

- Dense baseline terlalu naive sehingga comparison tidak fair.
- Object baseline terlalu sederhana sehingga plausibility comparison tidak fair.
- SATF prototype terlalu dioptimasi hanya untuk scenario tertentu.
- GPU benchmark tidak comparable dengan CPU/roblox-like constraints.
- Visual quality dinilai subjektif tanpa user study.

Mitigasi:
- implementasi baseline cukup optimized;
- dokumentasikan konfigurasi;
- sediakan ablations;
- pisahkan measured performance dari qualitative assessment.
