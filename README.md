# Lightweight Fire Propagation Research

Riset dan benchmark artifacts untuk membangun **fire propagation system 3D real-time yang ringan tetapi physically plausible** untuk game — dari voxel world seperti Minecraft/Roblox sampai realistic 3D game world.

> Status saat ini: **literature synthesis + proposed architecture**. Implementasi benchmark belum dimulai; tahap berikutnya adalah prototype dense-voxel vs object-only vs SATF.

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

## Visualisasi utama

### 1. Qualitative trade-off map

![Qualitative trade-off map](docs/assets/qualitative_tradeoff_map.svg)

Peta ini merangkum trade-off realism vs runtime/memory cost dari literature. Posisi bersifat qualitative synthesis, bukan direct benchmark. SATF adalah target arsitektur yang diusulkan, belum measured result.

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

## Rencana implementasi berikutnya

1. Buat portable core benchmark harness.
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

- Belum ada measured result untuk SATF; semua chart SATF saat ini bersifat proposed target/conceptual.
- Angka performa dari literature tidak directly comparable karena hardware, timestep, scene, dan metric berbeda.
- Full PDF beberapa thesis institusional sulit diakses; keterbatasan akses dicatat eksplisit di research synthesis.
- Repository ini belum memilih license final.
