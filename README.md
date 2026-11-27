# Lightweight Fire Propagation Research

Riset dan benchmark artifacts untuk membangun **fire propagation system 3D real-time yang ringan tetapi physically plausible** untuk game — dari voxel world seperti Minecraft/Roblox sampai realistic 3D game world.

> Status saat ini: **literature synthesis + proposed architecture + interactive browser prototype**. Demo SATF vs baseline sudah bisa dijalankan; benchmark native/paper-grade masih tahap berikutnya.

## Kesimpulan utama

Kandidat arsitektur terbaik dari riset ini adalah **Sparse Active Thermal Front (SATF)**:

- sparse hierarchical object–voxel hybrid;
- update hanya pada active thermal frontier, bukan seluruh world;
- ignition/burnout memakai event priority queue;
- conduction, directional convection, approximate radiation, dan ember events;
- spatial/temporal/material LOD;
- authoritative gameplay propagation dipisah dari visual flame/smoke rendering;
- network replication hanya state transitions/event compact, bukan continuous temperature field.

Prinsip first-principles utamanya:

> **Inactive world should cost nearly nothing. Fire propagation cost should scale with active front + events, not total world volume.**

![SATF architecture](docs/assets/satf_architecture.svg)


## Interactive demo

Demo browser bisa dijalankan lokal:

```bash
npm install
npm run dev
```

Demo mencakup kontrol model, world size, wind speed/angle, moisture, sim rate, ignition center/line/random/manual click, pause/step/reset, heat coloring, active-frontier debug, live metrics, dan automated comparison benchmark.

[![Benchmark SATF vs baselines](docs/assets/demo-benchmark.webp)](docs/demo.md)

[![Zoomed fire visualization](docs/assets/demo-fire-zoom.webp)](docs/demo.md)

[Watch recording](docs/assets/demo-fire-test.mp4) · [Dokumentasi demo lengkap](docs/demo.md)

### Browser benchmark evidence terbaru

Medium world 80×24×80 = 153,600 voxels, fixed seed, center ignition, 150 steps/model:

| Model | Mean ms/tick | Avg scanned units | Burning end | Model memory estimate |
|---|---:|---:|---:|---:|
| Dense voxel | 5.57 ms | 153,600 | 553 | 2.1 MB |
| Uniform grid | 0.10 ms | 1,600 | 2 | 0.2 MB |
| Object graph | 0.04 ms | 36 | 3 | 0.2 MB |
| **SATF** | **0.12 ms** | **178** | **571** | **0.3 MB** |

Dalam run browser ini SATF **45.6× lebih cepat dari Dense** dengan burning-end count setara/lebih besar. Uniform/Object lebih murah tetapi fidelity spread tidak setara. Angka adalah prototype evidence, bukan final paper-grade benchmark.

## Visualisasi utama

### 1. Qualitative trade-off map

![Qualitative trade-off map](docs/assets/qualitative_tradeoff_map.svg)

Peta ini merangkum trade-off realism vs runtime/memory cost dari literature. Posisi bersifat qualitative synthesis, bukan direct benchmark. SATF adalah target arsitektur yang diusulkan; measured browser prototype tersedia di bagian interactive demo, tetapi posisi realism di map ini masih qualitative.

### 2. CPU scaling dari thesis VR 2024

![CPU scaling](docs/assets/cpu_scaling_vr_thesis.svg)

Data thesis UE5 menunjukkan grid propagation cost naik hampir linear dengan jumlah grid/burning elements. Pada skenario besar, CPU propagation mulai melampaui budget nyaman 10 ms untuk 90 FPS VR.

### 3. Rendering bottleneck

![Rendering emitter budget](docs/assets/rendering_emitter_budget_vr_thesis.svg)

Dalam thesis yang sama, bottleneck praktis justru GPU particle rendering. Ini bukti penting bahwa core propagation dan visual fire harus dipisah: simulation bisa ringan, tetapi visual effects mahal jika tidak memakai LOD/quality scaling.

### 4. Conceptual cost model

![Cost scaling concept](docs/assets/cost_scaling_concept.svg)

Model konseptual: dense voxel scan tumbuh dengan world volume, sedangkan SATF menargetkan cost berdasarkan active front + event. Ini hipotesis desain yang akan diuji lewat benchmark, bukan hasil eksperimen final.

## Comparison ringkas

| Pendekatan | Kelebihan | Kelemahan | Relevansi untuk SATF |
|---|---|---|---|
| Full CFD combustion | Realism tertinggi | Terlalu berat untuk gameplay | Jadi upper-bound realism, bukan implementasi target |
| Hybrid graphics wildfire | Vegetation/ember/detail kuat | GPU/memory besar | Ambil fuel graph + ember ideas |
| Dense voxel thermal CA | Material/heat explicit | Memory/bandwidth linear ke domain | Baseline performa utama |
| 2D GPU wildfire CA | Sangat cepat | Bukan full 3D object gameplay | Baseline terrain/open-world |
| Object graph game system | Murah dan network-friendly | Heat transfer ruang kosong lemah | Baseline gameplay/production |
| Level-set/node graph | Front compact | Tidak cukup untuk combustion/material | Komponen front/event representation |
| Octree/quadtree sparse structure | Memory/spatial indexing efisien | Tidak otomatis membuat physics ringan | Indexing + LOD, bukan solver utama |
| **SATF** | Active-front scaling + object/voxel hybrid | Belum diimplementasi/divalidasi | Kontribusi utama riset ini |

## Dokumen

- [Research synthesis lengkap](docs/research-synthesis.md) — literature review, first principles, SATF architecture, novelty, paper roadmap.
- [Literature matrix](docs/literature-matrix.md) — comparison paper/thesis/industry system per metode, evidence, limitation.
- [Benchmark plan](docs/benchmark-plan.md) — baseline, scenario, metrics, implementation roadmap.
- [Interactive demo](docs/demo.md) — cara menjalankan, kontrol, benchmark evidence, caveats.

## Rencana implementasi berikutnya

1. Buat portable core benchmark harness native/WebWorker.
2. Implementasi 3 baseline:
   - dense voxel thermal CA;
   - object-only graph propagation;
   - uniform game grid.
3. Implementasi SATF prototype:
   - sparse tile activation;
   - event queue ignition/burnout;
   - object heat battery + voxel refinement;
   - ember event channel.
4. Ukur:
   - ms/tick CPU/GPU;
   - memory;
   - active updates;
   - replication bytes;
   - ignition timing dan spread plausibility.
5. Tulis paper two-column berbahasa Indonesia dengan result charts.

## Catatan batasan

- Browser prototype sudah memberi measured evidence awal, tetapi belum paper-grade; chart konseptual tetap dilabeli terpisah dari measured benchmark.
- Angka performa dari literature tidak directly comparable karena hardware, timestep, scene, dan metric berbeda.
- Full PDF beberapa thesis institusional sulit diakses; keterbatasan akses dicatat eksplisit di research synthesis.
- Repository ini belum memilih license final.
