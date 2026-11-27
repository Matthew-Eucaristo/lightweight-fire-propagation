# Literature Matrix — Lightweight Real-Time Fire Propagation

Matrix ini merangkum paper, thesis, dan industry systems yang paling relevan. Angka performa **tidak directly comparable** karena hardware, scene, timestep, dan metric berbeda. Gunakan sebagai evidence arah desain, bukan leaderboard absolut.

## Matrix utama

| Source | Tahun / jenis | Metode inti | Evidence performa/realism | Limitasi | Relevansi untuk SATF |
|---|---:|---|---|---|---|
| Nielsen et al., *Physics-Based Combustion Simulation* | 2022, ACM TOG | Adaptive octree-like grid, collocated variables, multigrid, combustion species/soot/radiation | Realism sangat tinggi; production Bifrost/VFX | Full solver kompleks, bukan gameplay-first | Menunjukkan octree adaptif membantu memory/resolution, tetapi tidak cukup membuat sistem ringan |
| Wrede et al., *Fire-X* | 2025/2026, graphics paper | Hybrid SPH + Eulerian thermochemical grid, stoichiometry, extinguishing | Multi-species combustion + water suppression realistis | Masih physics-heavy | Bagus untuk model suppression/negative heat dan visual realism reference |
| Hädrich et al., *Fire in Paradise* | 2021, ACM TOG | Mesoscale wildfire, detailed vegetation modules, atmosphere coupling | Burning Yosemite ±68K trees/75K modules: 82 ms per integration; small scenes 2–16 ms | Vegetation/forest-specific; bukan arbitrary game objects | Membuktikan module/fuel representation kuat tetapi harus disederhanakan untuk game |
| Kokosza et al., *Scintilla* | 2024, graphics paper | Plant combustion, firebrands/embers, char insulation | Rainforest 12 GB/65 ms step; Mountain Forest 23 GB/201.3 ms step; Cultivated Forest 22 GB/220 ms step | Memory besar dan high-end GPU | Ember/firebrand dan char insulation penting, tetapi perlu sparse/budgeted version |
| Wrede et al., *Flamescapes* | 2026, ACM TOG | Hierarchical fuel graph, level-set fire front, radiation/convection, ember transport | Sim step examples 17–277 ms pada GPU high-end; rendering sering bottleneck | WUI/scientific visualization focus; masih berat untuk game mainstream | Paling dekat secara konsep: hierarchical fuel graph + front + embers. SATF harus lebih event-driven/game-light |
| *Heat-Transfer-Driven Voxel-Based Simulation of Urban Fire Propagation* | 2026, geospatial/urban simulation | Dense voxel heat transfer GPU, conduction/convection/radiation | Active burnable voxels 54,706→1,001,757 memakai mean runtime 10.79→145.18 s pada HPC; IoU 0.775 pada satu CSIRO validation case | Dense/structured grid; validasi terbatas satu reference scenario | Bukti voxel thermal plausible; SATF harus menghindari dense scan/allocation |
| *Modular and Customizable Voxel-Based Simulator for Wildfire Spread* | 2026, ISPRS voxel simulator | Voxel combustion states, 18-direction connectivity, Taichi | 582,400 voxels; 4,500 simulation seconds selesai 92.4 wall seconds termasuk compilation | Domain masih grid terstruktur | Baseline voxel ringan yang sangat berguna untuk comparison |
| Xia et al., *PyTorchFire* | 2025 | GPU/differentiable CA wildfire | 300 steps untuk map <1200 selesai <1 s di RTX 4090; map hingga 14000 <1 menit di advanced GPU | 2D/2.5D wildfire CA, bukan 3D object/material game mechanic | Baseline speed GPU CA dan differentiable/ML future work |
| *JaxWildfire* | 2025/2026 | JAX-vectorized wildfire CA | Diklaim 6–35× lebih cepat dari PyTorchFire, 18–51× dengan `for_i`; benchmark A100 200 steps | Angka throughput perlu dibaca hati-hati; tetap 2D CA | Menunjukkan vectorization/compiler backend dapat sangat cepat |
| *Neural-Parameterized CA* | 2026 | Neural/learned CA wildfire | CA dapat dikalibrasi/data-driven | Generalization/validation masih risiko | Future work untuk learned rate-of-spread, bukan core pertama |
| Vogiatzoglou et al., *ADfiRe* | 2026, wildfire forecasting | Reduced-order advection–diffusion–reaction, multi-fuel, slope/wind/Byram number | Error ROS/fireline intensity 5–13% pada 5 fires; runtime sub-2 menit single CPU | Forecasting wildfire, bukan arbitrary 3D game world | Bukti reduced-order physically informed model bisa cukup akurat tanpa full CFD |
| Mueller, *Developing a Fire Propagation System for a MMOG* | 2018, master thesis | Cell-based dan object-based propagation, Snowdrop, client-server | 10,000 `FireGridCell`: rata-rata 3.26 ms di i7-7700k; object-based spike saat streaming/mutex spatial grid | Model heat sederhana; object approach tidak usable untuk project itu | Sangat penting untuk constraints server authoritative/networked MMO |
| Kotsinas, *Dynamic Real-Time Fire Propagation for Networked Multiplayer Games* | 2022, master thesis | Frostbite level-set vs node graph dikendalikan vector field wind/slope/fuel | Abstrak resmi menyebut networked node graph, heat grid, vegetation interaction | PDF penuh sulit diakses; detail performa belum tertambang | Front/node graph + environmental vector field sangat relevan |
| Lundström, *Evaluation of a Fire Propagation System Based on Metaballs* | 2022, bachelor thesis | Metaballs vs grid propagation | 32 participants; tidak ada realism signifikan; metaballs >10× lebih lambat dari grid | Skala terbatas | Negative result penting: smooth visual representation tidak menjamin realism/cost benefit |
| Forest Fire Visualisation in VR dissertation | 2024, master dissertation | UE5 quadtree terrain + octree objects/foliage, split/merge LOD, material properties, wind | CPU: 648 cells/1.42 ms → 115,242 cells/17.26 ms; GPU particles bottleneck; tall flames Cascade sampai 1052 emitters sebelum <90 FPS | Naive sequential controller; integrasi data belum selesai; visualization-focused | Salah satu bukti terbaik untuk SATF: spatial tree membantu, tetapi inactive/burned culling dan active-only scheduling tetap wajib |
| Hlava, *Fire Spread Simulator* | 2024, bachelor thesis | Unity landscape fire spread, simple nondeterministic realistic rules | Fokus usability/education | Bukan high-performance arbitrary 3D propagation | Baseline simple CA/game tool |
| Andersson & Carlsson, Navier–Stokes screen-space fire | 2024, bachelor thesis | 2D Eulerian screen-space fire simulation Unity | Negative performance impact signifikan, tergantung resolution/iterations | Visual fluid effect, bukan propagation core | Mendukung pemisahan visual fluid effect dari propagation |
| Far Cry 2 fire writeup | 2008/2012, industry writeup | Grid propagation sederhana + gameplay design | Sangat sukses sebagai gameplay mechanic | Physics sangat simplistik | Bukti fire mechanic berguna meskipun simplified; baseline desain |
| THE FINALS proposal | 2024, industry architecture proposal | ObjectStorage, ObjectSimulation, ObjectGraph, ReplicationActor, Event System; burnables/heat sources/negative heat | Production-oriented object architecture | Voxel prototype terlalu mahal/kompleks; continuous heat transfer lemah | Baseline game production yang harus dibandingkan |
| Lewis Ward Unity Fire Propagation | dissertation/project | Outdoor terrain/object propagation scripts | Mudah diintegrasikan | Realism fisika terbatas | Implementasi gameplay ringan |
| *Voxels on Fire* | 2003, classic graphics | Volumetric propagation/distance transform | Sphere/table examples 24.6/14.2 fps pada hardware lama | Hardware tidak comparable; model lama | Fondasi voxel propagation |
| NanoVDB | 2021, data structure paper | GPU-friendly sparse hierarchical volume | CUDA speedups besar untuk rendering/collision; contoh LevelSet 2.427 ms, FogVolume 4.971 ms | Bukan fire propagation; mostly read-only/rendering workloads | Struktur data sparse volume layak untuk backend GPU/LOD |
| Taichi sparse structures | 2019, language/data structure | Sparse voxel grids, data-structure/computation decoupling | Competitive stencil/neighbor/particle performance | Bukan fire propagation system | Bagus untuk prototyping sparse tile backend |
| Active-DEVS fire spreading | 2000s–2020s | Event-driven active cells | Cost dibatasi pada active/state-changing cells | Lebih tua/formal, bukan modern game object-voxel hybrid | Prinsip event-driven active frontier yang menjadi core SATF |

## Perbandingan kuantitatif yang paling berguna

Angka-angka ini adalah evidence paling konkret, tetapi tetap tidak apples-to-apples:

| Evidence | Angka | Yang bisa disimpulkan | Yang tidak boleh disimpulkan |
|---|---:|---|---|
| VR thesis CPU scaling | 648 cells→1.42 ms; 115,242 cells→17.26 ms | Cost naik kuat dengan grid population; active/burned culling penting | SATF otomatis lebih cepat — belum diuji |
| VR thesis GPU bottleneck | 2,000 burning elements: propagation loop 2.2 ms, frame 26.6 ms, CPU menunggu GPU 13 ms | Visual fire/particles dapat lebih mahal daripada propagation | GPU selalu bottleneck di semua game |
| Mueller MMO cell system | 10,000 cells: 3.26 ms average | Server-side simplified cell propagation feasible | Modelnya physically realistic — tidak, masih simplifikasi |
| Metaballs thesis | >10× lebih lambat dari grid; realism tidak signifikan berbeda | Smooth visual field bukan solusi propagation ringan | Metaballs tidak berguna untuk visual sama sekali |
| Scintilla | 12–23 GB memory; 65–220 ms/step | High realism vegetation sangat mahal | Semua vegetation fire harus semahal itu |
| Flamescapes | 17–277 ms sim step pada contoh GPU high-end | Hierarchical fuel graph + detailed physics powerful tapi belum game-light | Tidak bisa dijadikan inspirasi game — justru sangat bisa jika disederhanakan |
| Modular voxel simulator | 582,400 voxels; 4,500 sim sec dalam 92.4 wall sec | Taichi/voxel CA bisa cepat untuk domain terbatas | Skala linear ke world besar gratis — tidak |
| PyTorchFire | 300 steps map <1200 dalam <1 s di RTX 4090 | GPU CA 2D sangat cepat | Bisa langsung menangani 3D object gameplay — tidak |
| ADfiRe | Error 5–13%, runtime sub-2 menit CPU | Reduced-order physics dapat cukup akurat untuk spread tertentu | Model forecasting langsung cocok untuk game — perlu adaptasi besar |

## Pola desain lintas literature

1. **Semakin physically complete, semakin mahal.** Full combustion/CFD bukan baseline yang masuk akal untuk gameplay mechanic umum.
2. **Sparse structure membantu, tetapi bukan solusi tunggal.** Octree/quadtree/VDB hanya menjawab memory/indexing/adaptivity.
3. **Active-only computation adalah kunci.** Api yang tidak berubah tidak boleh diproses mahal setiap tick.
4. **Object-aware gameplay state penting.** Game objects butuh material semantics, destruction, replication, dan gameplay queries.
5. **Continuous fuel/ruang kosong tetap penting.** Pure object graph gagal menangkap radiative preheating/terrain continuous spread.
6. **Ember/spot fire adalah mechanic bernilai tinggi.** Ia menciptakan discontinuous spread yang gameplay-relevant.
7. **Visual fire harus LOD dan terpisah.** Bukti thesis VR menunjukkan particles/rendering dapat menjadi bottleneck utama.
8. **Network replication harus event/state-based.** Continuous heat field streaming tidak scalable.

## Referensi lengkap

Lihat [research-synthesis.md](research-synthesis.md) untuk pembahasan dan link tiap source.
