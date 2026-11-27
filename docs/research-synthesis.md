# Riset Mendalam: Lightweight Real-Time 3D Fire Propagation untuk Game

**Tanggal:** 27 November 2026  
**Status:** literature synthesis + kandidat arsitektur novel  
**Fokus:** algoritma inti, bukan implementasi final

---

## 1. Ringkasan eksekutif

Fire propagation yang realistis dan ringan untuk game adalah masalah berbeda dari simulasi kebakaran ilmiah atau visual effects. Game tidak butuh menyelesaikan full turbulent combustion/CFD setiap frame; game butuh model yang:

1. **menentukan apa yang terbakar, kapan, dan ke arah mana** secara plausible;
2. **mendukung interaksi gameplay** seperti memadamkan api, memotong jalur api, membakar object, dan memicu chain reaction;
3. **tetap deterministic/replicable** untuk multiplayer atau replay;
4. **murah di CPU/GPU/memory/network**, bahkan saat dunia besar dan sebagian besar tidak terbakar;
5. **dapat diskalakan** dari Roblox/Minecraft-like voxel world sampai realistic AAA-like world.

Temuan utama riset ini: ada gap riset yang nyata antara dua keluarga solusi.

- **Paper grafis modern** seperti *Flamescapes*, *Scintilla*, *Fire in Paradise*, *Fire-X*, dan adaptive octree combustion menghasilkan realism tinggi, tetapi umumnya memakai CFD/fluid grid besar, multi-GB memory, GPU high-end, atau timestep mahal. Mereka kuat untuk visual/scientific fidelity, bukan untuk menjadi gameplay mechanic yang selalu aktif.
- **Sistem game production/thesis** seperti Far Cry 2, THE FINALS proposal, Lewis Ward Unity system, dan thesis MMO propagation sangat ringan/artist-controllable, tetapi biasanya object-grid/node-graph sederhana. Mereka kehilangan heat transfer lewat ruang kosong, continuous fuel, terrain, radiative preheating, ember spotting, dan physical consistency antar material.

**Kandidat kontribusi novel terkuat** adalah arsitektur hybrid bernama sementara **Sparse Active Thermal Front (SATF)**:

> combustion/thermal gameplay state disimpan dalam sparse hierarchical voxel/object representation, tetapi update mahal hanya dilakukan pada active front/thermal boundary menggunakan event-driven scheduling; object semantics dan material fuel model tetap dipertahankan; long-range spread ditangani sparse ember particles; visual flame/smoke dipisahkan dari authoritative propagation.

Intinya bukan “octree saja” dan bukan “voxel saja”. Octree/hierarchical tile hanya indexing + level-of-detail. Novelty berada pada kombinasi:

1. **sparse active-front computation**, bukan dense world update;
2. **dual object–voxel representation** untuk continuous material dan discrete game objects;
3. **event-driven ignition/burnout state machine** untuk mengurangi periodic updates;
4. **multi-resolution thermal transport** dengan local conduction, directional convection, approximate radiation;
5. **gameplay-authoritative coarse model + visual detail procedural**;
6. **compact replication** berbasis state transition/event, bukan continuous physics streaming.

---

## 1.1 Visualisasi ringkas

### Qualitative trade-off map

![Qualitative trade-off map](assets/qualitative_tradeoff_map.svg)

### CPU scaling evidence dari thesis VR 2024

![CPU scaling](assets/cpu_scaling_vr_thesis.svg)

### GPU/rendering bottleneck evidence

![Rendering emitter budget](assets/rendering_emitter_budget_vr_thesis.svg)

### First-principles conceptual cost model

![Cost scaling concept](assets/cost_scaling_concept.svg)

Catatan: dua chart pertama berbasis angka yang dilaporkan thesis. Trade-off map adalah qualitative synthesis. Cost model adalah conceptual hypothesis, bukan measured result.

---

## 2. Metode riset

Corpus yang dibaca/ditambang meliputi paper grafis, paper simulasi wildfire, thesis game development, dan sistem industri. Prioritas diberikan ke publikasi/thesis terbaru 2021–2026, dengan beberapa referensi klasik karena masih menjadi fondasi.

Catatan penting: beberapa thesis institusional terbaru diblokir anti-bot atau akses PDF penuh tidak tersedia, sehingga abstrak/halaman metadata tetap dicatat tetapi tidak dipakai sebagai bukti performa.

---

## 3. Taksonomi metode fire propagation

### 3.1 Full CFD / physics-based combustion

Contoh: FDS/WFDS/FIRETEC, Nielsen et al. 2022 *Physics-Based Combustion Simulation*, Fire-X 2025/2026.

Kelebihan:
- realism tertinggi untuk gas-phase combustion, soot, smoke, radiative heating, extinction, dan flow;
- dapat divalidasi terhadap eksperimen fisik;
- cocok untuk visual effects atau scientific simulation.

Kelemahan:
- sangat mahal untuk game real-time;
- memerlukan velocity/pressure solve, chemistry/species transport, radiation, turbulence, atau multigrid;
- sulit deterministic/replicated pada banyak platform;
- visual fidelity tinggi tidak selalu berarti gameplay propagation berguna.

Bukti penting:
- Nielsen et al. 2022 menggunakan adaptive octree-like grids, collocated variables, semi-Lagrangian integration, multigrid, species/soot/water condensation. Ini state-of-the-art untuk combustion graphics dan production VFX, tetapi tetap solver fisika kompleks, bukan gameplay-first lightweight system.  
  https://dl.acm.org/doi/full/10.1145/3526213
- Fire-X memakai hybrid SPH + Eulerian thermochemical grid dengan multi-species stoichiometry dan liquid/gas/solid extinguishing. Realisme extinction kuat, tetapi bukan target ringan untuk Roblox/mobile.  
  https://helgewrede.github.io/firex/data/FireXExtinguishingFireWithStoichiometricHeatRelease.pdf

### 3.2 Hybrid graphics wildfire / vegetation combustion

Contoh: *Fire in Paradise* 2021, *Scintilla* 2024, *Flamescapes* 2026.

Kelebihan:
- lebih ringan daripada full CFD murni;
- vegetation/fuel representation sangat detail;
- heat release, mass loss, char insulation, ember generation, dan terrain/wind interaction dimodelkan;
- bisa interactive pada GPU/workstation tertentu.

Kelemahan:
- masih memory/compute heavy untuk game biasa;
- fokus vegetasi/WUI, bukan arbitrary indoor/object/urban game mechanics;
- sering butuh GPU high-end dan data ecosystem kompleks.

Bukti penting:
- *Fire in Paradise* memakai branch modules sebagai representasi vegetasi. Burning Yosemite sekitar 68K trees/75K modules membutuhkan 82 ms per forward integration; scene kecil bisa 2–16 ms, tetapi scene forest besar puluhan ms dan belum termasuk rendering game penuh.  
  https://computationalsciences.org/publications/haedrich-2021-wildfires/haedrich-2021-wildfires.pdf
- *Scintilla* memakai module-level plant combustion, firebrands/embers, char insulation, dan fire spread. Contoh memory/step-time: Rainforest 12 GB, 65 ms/step; Mountain Forest 23 GB, 201.3 ms/step; Cultivated Forest 22 GB, 220 ms/step.  
  https://wp.faculty.wmi.amu.edu.pl/Kokosza.etal-2024-Scintilla.pdf
- *Flamescapes* memakai hierarchical fuel graph, level-set fire front, combustion module, radiative/convective heat transfer, ember transport. Sangat relevan secara konsep, tetapi contoh grid besar masih 17–277 ms sim step di GPU high-end; rendering sering menjadi bottleneck ribuan ms.  
  https://helgewrede.github.io/flamescapes/

Kesimpulan untuk riset kita: hierarchical fuel graph + level-set/fire-front adalah arah kuat, tetapi perlu diubah menjadi sparse/event-driven/gameplay-authoritative agar benar-benar ringan.

### 3.3 Voxel thermal propagation / cellular automata 3D

Contoh: modular voxel wildfire simulator 2026, heat-transfer-driven voxel urban simulation 2026, Voxels on Fire 2003.

Kelebihan:
- natural untuk Minecraft/Roblox-like atau destructible voxel world;
- heat propagation dapat memakai stencil lokal;
- GPU parallelism mudah;
- material properties per voxel dapat explicit.

Kelemahan:
- dense voxel memory brutal untuk world besar;
- 3D neighbor update menghasilkan bandwidth besar;
- propagasi lewat udara/object non-voxel tidak natural;
- jika semua voxel di-scan tiap step, cost tetap tumbuh linear dengan domain, bukan dengan fire front.

Bukti penting:
- Modular voxel simulator 2026: domain 130×128×35 = 582,400 voxels, 4,500 detik simulasi selesai 92.4 detik wall-clock termasuk 5.4 detik compilation. Ini mengesankan, tetapi domain masih relatif kecil dan seluruh voxel grid terstruktur.  
  https://isprs-annals.copernicus.org/articles/X-3-W3-2025/127/2026/isprs-annals-X-3-W3-2025-127-2026.pdf
- Heat-transfer-driven voxel simulation 2026 memakai row-major linear indexing `I = i + Nx(j + Ny k)` dan stencil neighbor lookup O(1). Pada HPC, active burnable voxels 54,706/145,177/255,088/569,636/1,001,757 memakai mean runtime sekitar 10.79/20.02/32.61/80.18/145.18 detik. Validasi satu scenario CSIRO C064 memberi IoU 0.775, error downwind/lateral width <3.3%, tetapi burned area error −18.17%.  
  https://mdpi-res.com/d_attachment/ijgi/ijgi-15-00423/article_deploy/ijgi-15-00423-v2.pdf
- *Voxels on Fire* 2003 adalah fondasi volumetric propagation memakai distance field dan sweeping activation; contoh sphere/table mencapai 24.6/14.2 fps pada hardware lama, tetapi hardware/software modern membuat angka ini tidak bisa dibandingkan langsung.

Kesimpulan: voxel penting, tetapi dense voxel bukan jawaban. Yang menarik adalah memakai linear indexing/cache-friendly tiles **hanya pada active sparse tiles**.

### 3.4 2D/2.5D cellular automata wildfire acceleration

Contoh: PyTorchFire 2025, JaxWildfire 2025/2026, neural-parameterized CA 2026.

Kelebihan:
- sangat cepat di GPU;
- cocok untuk terrain-scale wildfire spread;
- mudah divisualisasikan dan differentiable/ML-friendly;
- bagus sebagai baseline rate-of-spread.

Kelemahan:
- mayoritas 2D/2.5D, bukan full 3D object/urban propagation;
- state CA sering probabilistic/empiris, tidak cukup untuk material combustion/heat storage;
- tidak langsung menangani object destruction, indoor fire, vertical heat layering, atau gameplay interactions.

Bukti penting:
- PyTorchFire: 300 step untuk map di bawah 1200 selesai <1 detik di RTX 4090; map hingga 1500 <1 detik di A800; map hingga 14000 masih <1 menit di advanced GPU.  
  https://arxiv.org/abs/2502.18738
- JaxWildfire: diklaim 6–35× lebih cepat dari PyTorchFire dan 18–51× dengan `for_i`; benchmark memakai 200 timestep di A100. Angka throughput harus dibaca hati-hati karena axis/log scaling pada paper.  
  https://arxiv.org/html/2512.06102
- Neural-parameterized CA menunjukkan CA dapat dipelajari/dikalibrasi, tetapi tetap tidak menyelesaikan kebutuhan gameplay object/material/3D heat transfer.  
  https://arxiv.org/abs/2606.11676

Kesimpulan: CA GPU harus menjadi baseline performa, tetapi bukan arsitektur final jika targetnya full 3D game fire mechanic.

### 3.5 Game grid/object propagation systems

Contoh: Far Cry 2 fire, thesis MMO fire propagation, THE FINALS proposal, Unity Fire Propagation System.

Kelebihan:
- sangat ringan;
- artist/designer controllable;
- mudah direplikasi/networked;
- fire sebagai gameplay mechanic lebih menonjol daripada visual realism.

Kelemahan:
- physics plausibility terbatas;
- object graph/sector boundaries bisa artifact;
- transfer lewat udara/ruang kosong sering hilang;
- sulit continuous fuel seperti grass/wood beam/terrain;
- object-based mutex/spatial-grid contention bisa muncul saat banyak object streaming.

Bukti penting:
- Mueller MMO thesis: cell-based server update 10,000 `FireGridCell` membutuhkan rata-rata 3.26 ms di i7-7700k/16GB, sekitar 3.26% budget 100 ms pada 10 fps server tick. Object-based approach mengalami spike berat saat sector load/unload karena banyak `FireComponent` dan contention pada `SpatialGrid`; resolusi spatial grid yang lebih rendah membuat propagation terlalu tidak akurat.  
  PDF: https://hdms.bsz-bw.de/frontdoor/deliver/index/docId/6419/file/master_thesis_32725_mmueller_nolinkColor.pdf
- Far Cry 2 memakai grid-based fire spread yang sangat disederhanakan, tetapi sukses secara gameplay dan legendaris sebagai contoh fire mechanic open-world.  
  https://jflevesque.com/2012/12/06/far-cry-how-the-fire-burns-and-spreads/
- THE FINALS proposal memakai object storage, object simulation, object graph, replication actor, event system; object types `Burnables` dan `Heat Sources`, termasuk “negative heat” untuk extinguishing. Ini arsitektur production-game sangat relevan. Namun penulisnya juga menunjukkan voxel prototype yang terlalu mahal/kompleks, sehingga object-based dipilih.  
  https://sahildhanju.com/posts/my-gdc-2024-proposal/
- Unity Fire Propagation System Lewis Ward memakai object/cell/heat propagation yang berguna sebagai contoh implementasi gameplay, tetapi tidak menarget realism fisik tinggi.  
  https://www.lewis-ward.com/unity-fire-propagation-system.html

Kesimpulan: object system adalah baseline gameplay-ringan, tetapi perlu hybrid continuous-space thermal transport agar realistis.

### 3.6 Front tracking / level set / distance transform

Contoh: Voxels on Fire, WRF-SFIRE/Rothermel, Flamescapes, beberapa wildfire spread models.

Kelebihan:
- fire front adalah surface/boundary, jauh lebih kecil daripada volume;
- sangat cocok untuk sparse update;
- rate-of-spread dapat dimodelkan directional;
- deterministic dan network-friendly.

Kelemahan:
- level-set saja tidak menjawab material ignition/burnout/fuel depletion;
- reinitialization/front coupling bisa tricky;
- indoor/object propagation arbitrary memerlukan tambahan geometry/material representation.

Kesimpulan: front tracking harus menjadi komponen SATF, bukan keseluruhan solusi.

### 3.7 Sparse volumetric data structures: octree, tile trees, OpenVDB/NanoVDB/GVDB/Taichi

Octree tidak otomatis membuat simulasi ringan. Nilai octree/hierarchy adalah **locality + sparsity + adaptive resolution**, bukan realism.

Bukti penting:
- OpenVDB/VDB memang dirancang untuk sparse time-varying volumetric data, compact memory, fast access, dynamic topology.
- NanoVDB membawa hierarchical sparse volume ke GPU/portable APIs. Benchmark NVIDIA: NanoVDB CUDA vs CPU/OpenVDB memberi speed-up besar untuk rendering/collision, contoh LevelSet 2.427 ms vs 11.554 ms NanoVDB CPU vs 148.182 ms OpenVDB TBB; FogVolume 4.971 ms vs 243.985 ms OpenVDB TBB; collision 10.131 ms vs 120.324 ms. Angka ini bukan fire propagation, tetapi membuktikan hierarchical sparse volume layak untuk GPU real-time workloads.  
  https://dl.acm.org/doi/fullHtml/10.1145/3450623.3464653  
  https://developer.nvidia.com/blog/accelerating-openvdb-on-gpus-with-nanovdb/
- GVDB menunjukkan GPU sparse hierarchy dapat memberi large performance improvement atas CPU OpenVDB, lagi-lagi bukti struktur data penting.
- Taichi menunjukkan decoupling computation vs spatially sparse data structure; programmer menulis seperti dense voxel, compiler mengoptimalkan sparse tiles. Ini filosofi bagus untuk prototyping benchmark.  
  https://yuanming.taichi.graphics/publication/2019-taichi/taichi-lang.pdf
- Adaptive octree/tile tree di smoke/combustion graphics memberi memory saving dan adaptivity, tetapi solver full Navier–Stokes tetap mahal. Octree menyelesaikan memory/layout, bukan biaya physics.

Kesimpulan: hierarchical sparse structure adalah enabling technology, tetapi novelty lightweight fire harus datang dari **what is simulated and when**, bukan hanya **where data is stored**.

### 3.8 Event-driven / active-cell simulation

Contoh: Active-DEVS fire spreading, persistent active cells GPGPU CA.

Kelebihan:
- hanya cells yang berubah/berpotensi berubah dihitung;
- cost tergantung front/aktivitas, bukan total world;
- sangat cocok untuk game world besar yang mayoritas quiescent.

Bukti konsep:
- Active-DEVS fire spreading membatasi computation ke active elements/state transitions; execution time menjadi lebih tergantung ukuran fire front daripada domain.
- GPGPU persistent active cells menunjukkan arah modern: maintain compact active list agar GPU tidak scan dense grid.

Kesimpulan: ini adalah komponen paling penting yang sering hilang dari paper grafis modern. Untuk game, **inactive world harus gratis atau hampir gratis**.

### 3.9 Reduced-order physically informed models

Contoh terbaru: ADfiRe 2026.

Bukti penting:
- ADfiRe memakai advection–diffusion–reaction thermal model, empirical/CFD-informed parameterization, multiple fuels, terrain slope, wind-driven flame deflection via modified Byram number. Divalidasi pada lima wildland fires dengan error ROS/fireline intensity 5–13% dan runtime sub-2 menit pada single CPU untuk forecasting.  
  https://arxiv.org/abs/2611.18012

Ini bukan game engine 3D propagation, tetapi sangat penting secara first principles: **realism tinggi tidak selalu butuh full CFD jika reduced-order model menangkap heat front, reaction, wind/slope coupling, dan fuel heterogeneity**. Untuk game, targetnya bukan forecasting akurat, tetapi physically plausible reduced-order model yang interactive.

### 3.10 Thesis terbaru yang paling relevan dengan ide octree/game fire

Bagian ini penting karena user secara eksplisit menanyakan skripsi/thesis terbaru. Corpus menunjukkan thesis game-fire modern cenderung memilih struktur data spasial + simplification, bukan full physics.

#### Kotsinas 2022 — level set vs node graph di Frostbite

*Dynamic Real-Time Fire Propagation for Networked Multiplayer Games* mengimplementasikan dua pendekatan dalam Frostbite:

1. **level set** dengan normal advection operator dan vector-field operator;
2. **node graph** semi-connected bi-directed, dengan vector field diproyeksikan ke edges/nodes.

Vector field merepresentasikan wind, slope, dan fuel. Node graph dikembangkan lebih jauh dengan networked capability, heat grid untuk sampling heat di arbitrary position, dan basic vegetation interaction. Sayangnya PDF penuh sulit diakses karena proteksi DiVA/anti-bot, jadi saat ini hanya abstrak yang dapat dipakai sebagai bukti.  
https://www.uppsatser.se/uppsats/32aa00c7bb/

Relevansi: ini mungkin thesis yang paling dekat dengan cerita “octree digabung metode lain”, meskipun pasangan resminya adalah vector field + level-set/node graph, bukan octree murni. Ia memperkuat arah bahwa fire propagation game terbaik bukan dense physics, melainkan front/graph propagation dikendalikan field lingkungan.

#### Forest Fire Visualisation in VR 2024 — quadtree terrain + octree object/foliage

Dissertation Unreal Engine 5 ini sangat relevan karena memakai:

- terrain/grid disimpan dalam **quadtree**;
- object/foliage disimpan dalam **octree**;
- grid elements dapat split/merge berdasarkan intensity fire dan distance observer;
- material memberi properti flammable/inflammable;
- wind vector mengarahkan spread;
- culling/regeneration saat area tidak dilihat user;
- deferred removal untuk mengurangi lag spike saat tree dimodifikasi.

Hasil CPU dari dissertation:
- 648 total cells / 426 burning: 1.42 ms;
- 11,221 / 1,625 burning: 3.45 ms;
- 28,026 / 4,702 burning: 7.83 ms;
- 45,746 / 6,966 burning: 10.53 ms;
- 115,242 / 10,387 burning: 17.26 ms.

Interpretasi: biaya CPU naik hampir linear terhadap jumlah grid/burning elements. Pada 90 FPS VR, budget CPU sekitar 10 ms; sistem mulai melewati budget nyaman sekitar 45K total/7K burning cells. Ini mendukung hipotesis bahwa active-front scaling memang penting, tetapi juga menunjukkan naive grid-object loop masih terlalu mahal pada skala besar.

Hasil GPU/rendering:
- saat sekitar 2,000 elements on fire, `GridController` loop hanya 2.2 ms, tetapi frame menjadi 26.6 ms karena CPU menunggu GPU 13 ms;
- bottleneck utama adalah GPU rendering particles, bukan CPU propagation;
- particle quality sangat menentukan jumlah fire emitters sebelum turun dari 90 FPS: default Niagara/Cascade hanya 24/31 emitters; tanpa lights 88/103; smoke+flames 103/112; tall flames only 436/1052.

Relevansi besar: **core propagation dapat ringan, tetapi visual fire adalah bottleneck nyata**. Karena itu pemisahan authoritative propagation vs visual representation bukan sekadar optimization, melainkan requirement arsitektur.  
Project page: https://buu342.me/projects/unreal/forestfire.html  
PDF: https://buu342.me/projects/unreal/downloads/Dissertation.pdf

#### Lundström 2022 — metaballs vs grid

Bachelor thesis Blekinge Institute of Technology membandingkan metaballs dengan grid method. Hasilnya negatif tetapi sangat berguna:

- user study 32 participants tidak menemukan perbedaan realism signifikan;
- metaballs rata-rata lebih dari 10× lebih lambat daripada grid dalam scenario yang diuji.

Relevansi: bentuk visual smooth tidak otomatis berarti propagation lebih realistis. Untuk paper kita, ini justru mendukung visual procedural terpisah dari propagation core.  
https://www.diva-portal.org/smash/get/diva2:1692315/FULLTEXT02

#### Hlava 2024 — Unity fire spread simulator

Bachelor thesis Charles University membuat tool fire spread landscape di Unity dengan simple non-deterministic but realistic rules pada simplified procedurally generated world. Fokusnya usability/educational/visual prediction, bukan high-performance 3D object propagation.  
PDF: https://dspace.cuni.cz/bitstream/handle/20.500.11956/192070/130389015.pdf?isAllowed=y&sequence=1

#### Andersson & Carlsson 2024 — Navier–Stokes screen-space fire di Unity

Thesis University of Skövde ini mengevaluasi performa 2D Eulerian screen-space fire simulation di Unity. Kesimpulannya ada negative performance impact signifikan yang sangat tergantung resolution dan iteration count, tetapi dapat layak dalam beberapa konteks. Relevansi: fluid visual fire mungkin cukup untuk visual effect, tetapi tidak menjadi fondasi propagation gameplay 3D.  
http://his.diva-portal.org/smash/record.jsf?pid=diva2%3A1875372

### 3.11 Lesson gabungan dari thesis/thesis-like systems

1. Grid/front/object methods jauh lebih layak untuk gameplay daripada visual/fluid methods.
2. Octree/quadtree berguna untuk spatial partitioning dan observer-dependent adaptation, tetapi tidak mengurangi cost jika semua active cells tetap diproses naive setiap tick.
3. Burned/inactive cells harus dibuang/di-sleep secepat mungkin; thesis VR menunjukkan redundant burnt cells signifikan membebani memory/CPU.
4. Tree modification dapat membuat lag spike, sehingga incremental/deferred structural update wajib.
5. GPU particle/fire rendering bisa menjadi bottleneck lebih dulu daripada propagation CPU; paper harus memisahkan simulation benchmark dan rendering benchmark.

---

## 4. Perbandingan ringkas

| Keluarga metode | Realism propagation | Biaya komputasi | Cocok game 3D umum? | Masalah utama |
|---|---:|---:|---:|---|
| Full CFD combustion | Sangat tinggi | Sangat tinggi | Tidak langsung | pressure/species/radiation solver terlalu mahal |
| Hybrid graphics vegetation/WUI | Tinggi | Sedang–tinggi | Terbatas | memory besar, ecosystem-specific, GPU high-end |
| Dense voxel thermal/CA 3D | Menengah–tinggi | Tinggi pada world besar | Hanya voxel world kecil | memory/bandwidth linear ke domain |
| 2D/2.5D CA wildfire | Menengah | Sangat rendah di GPU | Tidak cukup | bukan full 3D/object/material gameplay |
| Game grid/object system | Rendah–menengah | Sangat rendah | Ya | heat transfer lewat ruang kosong/continuous fuel lemah |
| Level-set/front tracking | Menengah | Rendah–menengah | Sebagai komponen | tidak cukup untuk combustion/material state |
| Sparse hierarchical voxel | Bergantung model | Rendah–menengah | Ya, jika active-only | overhead struktur data/adaptivity |
| Event-driven active cells | Bergantung model | Sangat rendah saat idle | Sangat cocok | implementasi/event consistency lebih kompleks |

---

## 5. First-principles reasoning

### 5.1 Apa yang benar-benar dibutuhkan game?

Untuk gameplay, fire propagation minimal harus menjawab:

1. **Ignition timing**: kapan object/material mulai terbakar?
2. **Spread direction/rate**: ke mana api merambat dan seberapa cepat?
3. **Heat exposure**: object mana menerima panas cukup untuk preheating/ignition/damage?
4. **Fuel depletion**: berapa lama material bertahan dan kapan burnout?
5. **Suppression**: bagaimana air/extinguisher/oxygen removal mengubah heat/release rate?
6. **Interaction**: dapatkah pemain membuka jalan, membakar barrier, membuat chain reaction, atau memadamkan spot fire?
7. **Network/replay determinism**: apakah state dapat disimpan/direplikasi murah?

Game tidak perlu menyelesaikan detail turbulent eddies, soot spectra, atau species transport kecuali visual/scientific fidelity memang fitur utama. Visual detail bisa procedural/post-process.

### 5.2 Cost model dense voxel

Jika world berisi `N` voxel, setiap step update `S` neighbor, dan state per voxel `B` bytes, cost kasar:

`C_dense ≈ N × S × B × f_tick`

Masalahnya `N` adalah volume world. Dalam 3D, doubling linear dimension membuat `N` naik 8×. Bahkan jika hanya 1% burnable/active, dense scan tetap membayar 100% domain kecuali sparse compaction dipakai.

### 5.3 Fire front lebih kecil daripada domain

Untuk region terbakar bervolume `V`, proses spread paling penting terjadi di boundary/fire front. Idealnya cost seharusnya mendekati:

`C_ideal ≈ A_front × stencil_cost + A_preheat × radiation_cost + E_events`

dengan `A_front` jumlah active boundary cells/objects, bukan volume world. Interior burning object bisa dihitung sebagai countdown/fuel depletion event, bukan stencil update penuh setiap tick.

Ini adalah alasan event-driven + active-front representation secara teoretis jauh lebih scalable daripada dense voxel.

### 5.4 Heat transfer yang penting untuk game

Model minimal physically plausible:

1. **Conduction/contact heat transfer**  
   `dQ/dt = k (T_neighbor - T_cell)` atau energy-form dengan heat capacity/mass.
2. **Convection/wind directional transport**  
   weighted stencil mengikuti wind direction; updraft membuat panas naik.
3. **Radiation**  
   inverse-square/visibility-limited heating dari burning surfaces ke nearby fuel; tidak perlu full participating-media radiation.
4. **Moisture/drying**  
   heat energy pertama dipakai evaporating moisture, menunda ignition.
5. **Pyrolysis/ignition**  
   ignition terjadi saat accumulated thermal energy/temperature melewati threshold material.
6. **Combustion heat release**  
   burning fuel menghasilkan heat proportional fuel consumption × heat of combustion × efficiency.
7. **Fuel depletion/charring**  
   mass loss menurunkan heat release; char mengurangi conductivity/flammability.
8. **Suppression**  
   water/cooling/negative heat mengurangi temperature dan future ignition probability.

### 5.5 Realism berbeda dari accuracy

Game realism adalah **perceptual + causal plausibility**:

- fire menjalar lebih cepat searah angin;
- material kering menyala lebih cepat daripada basah;
- kayu tebal lebih lambat terbakar daripada kertas/rumput;
- api dapat meloncat lewat ember;
- api tidak langsung hilang saat sumber kecil padam jika fuel masih panas;
- object dekat sumber panas preheat walau belum kontak flame.

Untuk mencapai itu, tidak wajib full CFD. Reduced-order thermal/fuel model sudah cukup asal arah, timing, material differences, dan suppression konsisten.

### 5.6 Reduced-order mathematical formulation

SATF tidak harus memakai equation mahal. Model berikut cukup untuk menjadikan material/object/fire behavior physically consistent.

Untuk fuel element/voxel `i`:

```
dE_i/dt =
    Q_conduction,i
  + Q_convection,i
  + Q_radiation,i
  + Q_combustion,i
  - Q_cooling,i
  - Q_moisture,i
```

dengan:

```
Q_conduction,i  = Σ_j k_ij A_ij / d_ij × (T_j - T_i)
Q_convection,i  = h_i A_i (T_air,i - T_i)
Q_radiation,i   = Σ_b ε_i F_bi A_i σ (T_b^4 - T_i^4)
Q_combustion,i  = η_i H_c,i dm_f,i/dt
```

Untuk implementasi game, radiative term tidak perlu dievaluasi exact sebagai `T^4` pada setiap voxel setiap tick. Ia dapat diredam menjadi kernel heat exposure ber radius terbatas yang diprecompute/aggregated per tile.

Ignition energy minimum:

```
E_ignition,i ≈ m_i c_p,i (T_ignition,i - T_initial,i)
             + m_water,i L_v
             + E_pyrolysis,i
```

Ini menjelaskan secara fisik kenapa material basah lebih lambat menyala: energi awal diserap evaporasi air, bukan langsung menaikkan temperature ke ignition point.

Directional rate of spread dapat dimodelkan sebagai:

```
R(n) = R0 × (1 + a max(0, wind·n)) × (1 + b slope(n)) × moisture_factor × fuel_factor
```

`n` adalah arah propagasi. Formula ini tidak seakurat Rothermel/CFD, tetapi menangkap causal behavior yang penting untuk game: angin, slope, moisture, dan material mengubah arah/kecepatan penyebaran.

### 5.7 Pseudocode inti SATF

```
initialize fuel graph
initialize sparse tile tree
ignite seed cells/objects
push ignition events into priority queue
mark affected tiles active

while simulation running:
    process due events until current_time

    rebuild/maintain active frontier:
        burning units
        heated units above epsilon
        neighbors exposed to active heat flux
        candidates hit by embers or gameplay heat sources

    update thermal state only for active frontier:
        local conduction/contact heat
        directional convection from wind/buoyancy
        approximate radiation within limited radius

    for each heated fuel unit:
        accumulate energy
        consume moisture first
        if energy >= ignition_energy:
            schedule ignite event

    for each burning unit:
        consume fuel
        emit heat according to fuel consumption
        emit/suppress ember events according to budget
        if fuel <= burnout_threshold:
            schedule burnout/char event

    consolidate cooled/burned inactive tiles
    replicate only state transitions and dirty aggregates
```

Kompleksitasnya tergantung jumlah active frontier dan event, bukan total world volume. Inilah first-principles advantage utama.

### 5.8 Idea matrix untuk kontribusi tambahan

| Ide | Potensi novelty | Benefit | Risiko |
|---|---:|---|---|
| Persistent active frontier GPU list | Menengah | menghindari scan dense grid | compaction/stream kompleks |
| Event priority ignition/burnout | Tinggi dalam konteks game hybrid | idle cost hampir nol | deterministic ordering sulit |
| Object heat battery + voxel refinement | Tinggi | object murah, detail hanya saat perlu | transition coarse↔fine tricky |
| Ember event channel | Menengah | spot fires realistis | parameter tuning/probability validation |
| Negative heat suppression events | Rendah–menengah | gameplay pemadaman natural | bisa terlalu abstraction |
| Neural surrogate rate-of-spread | Menengah | adaptasi realism data-driven | training/generalization/overhead |
| Hierarchical heat source aggregation | Tinggi | radiation murah jarak menengah | occlusion approximation kasar |
| Fire-front level-set + thermal CA coupling | Menengah | front smooth dan hemat | kopling state machine kompleks |

Kontribusi paper sebaiknya fokus pada 3–4 ide pertama, bukan semua sekaligus. Neural surrogate dapat future work.

---

## 6. Kandidat arsitektur novel: Sparse Active Thermal Front (SATF)

![SATF architecture](assets/satf_architecture.svg)

Diagram arsitektur juga tersedia sebagai file standalone di `assets/satf_architecture.svg`.

### 6.1 Prinsip utama

SATF memisahkan tiga hal yang sering dicampur dalam paper lain:

1. **Authoritative propagation model** — murah, deterministic, gameplay-relevant.
2. **Material/fuel representation** — object-aware + voxel-aware.
3. **Visual flame/smoke rendering** — procedural/VFX, tidak menjadi source of truth.

### 6.2 Struktur data

Gunakan 3 layer:

#### Layer A: object/fuel graph

Setiap game object/fuel patch punya:

- material id;
- mass/fuel load;
- moisture;
- ignition energy/temperature;
- heat capacity;
- conductivity;
- surface area/thickness;
- burn rate;
- heat of combustion;
- char/burnout state;
- gameplay tags/destruction mapping.

Object dapat berupa tree, wooden crate, grass patch, building module, furniture, vehicle part, atau voxel chunk aggregate.

#### Layer B: sparse hierarchical voxel tiles

Hierarchical tile tree/octree-like/NanoVDB-like structure memetakan continuous fuel/space. Karakteristik:

- tile kecil misalnya 4³/8³ untuk cache locality;
- hanya tile dekat burnable geometry/front yang allocated;
- resolusi adaptif: fine untuk surface/material, coarse untuk air/empty-space heat transport;
- linear indexing dalam tile untuk stencil cepat;
- tile sleeping jika tidak ada heat gradient/activity.

Octree di sini bukan solver. Ia adalah sparse indexer + LOD manager.

#### Layer C: compact fire front/event queue

State propagation disimpan sebagai:

- active frontier cells/tiles;
- ignition candidate queue;
- burnout event queue;
- ember spawn events;
- suppression events;
- dirty object set for gameplay/network replication.

Cell/object tidak diupdate periodik kecuali:

- sedang burning;
- sedang heating/cooling;
- berada dekat moving front;
- menerima radiation/ember/convection signifikan;
- state-nya berubah karena gameplay.

### 6.3 Finite-state combustion model

State per fuel unit:

`Unburned → Drying/Heating → Igniting/Pyrolysis → Burning → Charred/Burned → Cooling`

Dengan suppression:

`Heating/Burning → Suppressed/Smoldering/Extinguished`

Setiap state punya update cost berbeda:

- `Unburned` jauh dari front: gratis;
- `Heating`: hanya active exposure;
- `Burning`: heat source + fuel depletion;
- `Burned`: hanya cooling, dapat cepat sleep;
- `Charred`: material modifier.

### 6.4 Thermal transport multi-resolution

#### Local conduction

Pada fine voxel tiles/contact graph:

`Q_cond = k × (T_n - T_i) × contact_area / distance`

#### Wind-driven convection

Directional stencil/semi-Lagrangian coarse field:

- bobot neighbor naik searah wind;
- vertical buoyancy membawa panas ke atas;
- coarse air cells tidak perlu fine material detail.

#### Approximate radiation

Bukan full radiative transfer. Gunakan:

- inverse-square kernel radius terbatas;
- sparse occlusion approximation/visibility bitmask;
- coarse heat sources aggregated per tile/object;
- optional cone weighting dari flame tilt/wind.

Tujuan: preheating object di dekat api tanpa kontak langsung.

#### Ember transport

Sparse Lagrangian particles:

- ember spawned probabilistically berdasarkan fire intensity/fuel type/wind;
- trajectory murah ballistic/advected;
- landing menciptakan ignition candidate event;
- jumlah ember dibatasi budget dan LOD.

Ini menangkap spot fire/discontinuous spread yang sulit pada pure local CA.

### 6.5 Event-driven time integration

Alih-alih fixed update semua cells:

- maintain priority queue `(time, target, event_type)`;
- event types: `begin_drying`, `ignite`, `full_burn`, `burnout`, `ember_land`, `cool_to_safe`, `object_failure`;
- periodic thermal update hanya untuk active frontier;
- far-field coarse heat dapat tick lebih lambat;
- visual interpolation tetap 60 fps meskipun simulation authoritative 5–20 Hz.

Adaptive rates:

- near player/gameplay-critical: fine + 10–20 Hz;
- visible but not critical: medium + 5–10 Hz;
- far/offscreen: coarse + event-only;
- dormant: zero cost.

### 6.6 LOD propagation

Ada tiga LOD paralel:

1. **Spatial LOD**: fine voxel dekat front/player, coarse voxel/air jauh.
2. **Temporal LOD**: update frequency menurun berdasarkan relevance/activity.
3. **Material LOD**: object aggregate heat battery vs detailed internal material cells.

Saat player mendekat, coarse state dapat refine secara deterministic. Saat menjauh, detailed state dikonsolidasikan ke aggregate object/fuel state.

### 6.7 Replication/networking

Yang dikirim bukan temperature field kontinu:

- ignition events;
- object/fuel state transitions;
- compact active tile bitmap;
- front seeds/checkpoint;
- deterministic RNG seed untuk ember spawn;
- quantized aggregate heat/fuel state.

Client dapat menjalankan visual detail procedural lokal. Server authoritative hanya coarse propagation.

### 6.8 Visual separation

Visual flame/smoke/fire glow tidak sama dengan physics:

- flame volume procedural mengikuti burning surface/heat intensity;
- smoke particles dari heat release/fuel type;
- destruction mesh swap/crumble mengikuti fuel/burnout state;
- shader noise/LODs mengisi detail yang tidak disimulasikan.

Ini membuat game terlihat realistic tanpa membayar visual physics dalam propagation core.

---

## 7. Mengapa ini berpotensi novel

Kombinasi persis berikut belum ditemukan dalam corpus sebagai sistem game-first yang lengkap:

1. sparse active-front hierarchical voxel/object hybrid;
2. event-driven ignition/burnout scheduling;
3. reduced-order physically plausible heat transfer;
4. multi-resolution spatial/temporal/material LOD;
5. ember transport sebagai sparse event mechanism;
6. replication/state compactness sebagai first-class design constraint;
7. visual/authoritative separation;
8. benchmark eksplisit terhadap dense voxel, object-only, dan GPU CA.

Existing works memiliki sebagian:

- Flamescapes: hierarchical fuel graph + level-set + radiation/embers, tetapi bukan event-driven game-light dan masih GPU-heavy.
- THE FINALS proposal: object graph + replication + game design, tetapi lemah continuous heat transfer/ruang kosong.
- Mueller thesis: cell grid networked performance, tetapi simplified conduction dan tidak sparse hierarchical.
- Heat-transfer voxel urban: physical heat model + GPU indexing, tetapi dense/structured scan.
- ADfiRe: reduced-order physically validated, tetapi wildfire forecasting 2D-ish, bukan arbitrary 3D game objects.
- Active-DEVS: active cells/event principles, tetapi bukan modern game/object/voxel hybrid architecture.

Jadi kontribusi paper bukan satu equation baru, melainkan **architecture + complexity reduction + benchmark evidence**.

---

## 8. Klaim novelty yang aman untuk paper

Hindari klaim “first ever fire propagation”. Klaim yang lebih defensible:

1. **Novel integration** of sparse hierarchical active-front computation, object/fuel graph, event-driven thermal state transitions, dan gameplay replication constraints.
2. **Complexity reduction** dari domain-volume scaling menjadi active-front/activity scaling untuk game-relevant fire propagation.
3. **Cross-context benchmark** pada voxel world, object-dense interior, dan open terrain.
4. **Platform-portable core abstraction** dengan backend CPU/GPU opsional; tidak terikat engine.
5. **Quantitative comparison** terhadap dense voxel CA, object-only propagation, dan production-style simplified grid.

---

## 9. Benchmark yang harus dibuat

### 9.1 Baseline yang adil

Minimal 4 implementasi:

1. **Dense voxel CA/thermal stencil** — baseline akademik.
2. **Object-only graph propagation** — baseline game production.
3. **Uniform grid cell propagation** — baseline Far Cry/Mueller-like.
4. **SATF hybrid** — kontribusi kita.

Optional:
5. GPU CA PyTorch/JAX-like untuk open terrain.
6. Level-set only.

### 9.2 Skenario benchmark

#### A. Minecraft-like voxel forest/terrain

- continuous fuel grass/trees;
- wind dan slope;
- ember spotting;
- metric: spread rate, active cells updated, memory, ms/tick.

#### B. Roblox-like object arena

- crates, walls, furniture, simple parts;
- ignition by torch/explosion;
- water suppression;
- metric: CPU ms, memory, replication bytes, object count scalability.

#### C. Realistic indoor/urban scene

- mixed material objects + empty-space radiation/convection;
- vertical heat accumulation;
- metric: ignition timing plausibility, ms/tick, memory.

#### D. Large idle world stress test

- hanya sebagian kecil burning;
- menguji apakah cost idle hampir nol;
- di sinilah SATF harus menang besar dibanding dense grid.

### 9.3 Metrics

Performance:
- ms/tick CPU/GPU;
- memory allocated;
- active cells/objects updated per tick;
- network bytes/sec;
- startup/compile cost;
- scalability vs world size, fire size, object count.

Realism/plausibility:
- rate of spread directional vs wind;
- ignition delay by material/moisture;
- burnout duration by fuel load/thickness;
- radiation preheating distance;
- suppression effectiveness;
- qualitative visual spread pattern.

Validation:
- small controlled cases inspired by literature;
- tidak perlu claim scientific accuracy kecuali benchmark terhadap data seperti CSIRO/ROS experiments dilakukan.

### 9.4 Hypothesis hasil paper

Hipotesis yang bisa diuji:

1. SATF memiliki cost mendekati jumlah active frontier, bukan volume world.
2. Pada world besar dengan fire kecil, SATF lebih cepat 10–100× dari dense voxel implementation pada CPU.
3. Memory SATF lebih rendah signifikan karena inactive tiles tidak allocated.
4. Object-only lebih cepat pada small arena tetapi gagal/kalah plausibility pada continuous terrain/ruang kosong.
5. SATF mencapai plausibility mendekati voxel thermal model dengan cost mendekati object-only system.
6. Replication SATF lebih compact daripada streaming temperature state.

Angka 10–100× baru hipotesis, bukan klaim.

---

## 10. Desain implementasi benchmark awal

### 10.1 Core portable

Bahasa yang masuk akal:

- **Rust** untuk core portable, memory safety, WASM/native benchmark;
- atau **C++17/20** untuk engine integration Unreal/Unity native.

Rekomendasi: Rust core + C ABI/WASM demo. Paper benchmark native Rust, demo visual Web/WebGPU atau Three.js.

### 10.2 Modul core

```
satf-core/
  fuel.rs        material/fuel properties
  tiles.rs       sparse hierarchical tile tree
  thermal.rs     conduction/convection/radiation update
  events.rs      priority event queue
  front.rs       active frontier compaction
  embers.rs      sparse ember particles
  lod.rs         spatial/temporal/material LOD
  replicate.rs   compact state transitions
```

### 10.3 Benchmark harness

Satu executable:

```
satf-bench --scenario forest --model dense|object|grid|satf --steps 600
```

Output JSON/CSV:

- model;
- scenario;
- total objects/voxels;
- average/p95 tick time;
- memory;
- active updates;
- ignition/spread metrics.

### 10.4 Visual demo

Demo browser:

- three.js/WebGPU untuk visual;
- grid/object world sederhana;
- heatmap debug;
- flame billboard/particle procedural;
- pause/step/time controls.

Demo bukan bukti performa utama; benchmark harness adalah bukti utama.

---

## 11. Rancangan paper

### Judul kerja

**Sparse Active Thermal Fronts for Lightweight Real-Time Fire Propagation in Interactive 3D Games**

Alternatif:

**SATF: A Sparse Event-Driven Hybrid Object–Voxel Architecture for Real-Time Game Fire Propagation**

### Struktur paper two-column

1. **Abstract**  
   Masalah: realistic fire propagation mahal. Solusi: sparse active-front hybrid object–voxel event-driven architecture. Hasil: speed/memory/network improvement pada benchmark.
2. **Introduction**  
   Fire sebagai gameplay mechanic; tradeoff realism/performance; kontribusi.
3. **Related Work**  
   CFD combustion, graphics wildfire, voxel/CA, game production systems, sparse data structures, event-driven simulation.
4. **First-Principles Model**  
   thermal transport minimum; combustion state machine; complexity model.
5. **SATF Architecture**  
   object/fuel graph, sparse hierarchical tiles, active front, event queue, embers, LOD, replication.
6. **Implementation**  
   portable core, data layout, scheduling, GPU/CPU backend.
7. **Evaluation**  
   baseline comparison, scenarios, ablations.
8. **Results**  
   performance/memory/network/plausibility; visual examples.
9. **Discussion**  
   limitations, when object-only/dense voxel lebih baik, validation gap.
10. **Conclusion and Future Work**  
   learned material parameters, GPU active compaction, engine integrations.

### Visual yang dibutuhkan paper

- architecture diagram 3 layer;
- dense vs sparse active frontier illustration;
- state machine diagram;
- benchmark scaling graph world size vs ms/tick;
- memory scaling graph;
- propagation map time-lapse untuk forest/object arena/indoor;
- replication bytes graph;
- ablation chart: no event queue, no LOD, no radiation, no embers.

---

## 12. Risiko dan mitigasi

### Risiko 1: sparse structure overhead lebih besar daripada benefit pada small scenes

Mitigasi: fallback dense tiles untuk small world; benchmark menunjukkan crossover point.

### Risiko 2: event queue sulit deterministic

Mitigasi: fixed-point/integer time buckets, stable ordering, event priorities, deterministic RNG seeded per cell.

### Risiko 3: radiation approximation terlihat tidak akurat

Mitigasi: radius/visibility kernel tunable; validasi qualitative terhadap voxel reference.

### Risiko 4: adaptive LOD menyebabkan popping spread behavior

Mitigasi: refine/coarsen hysteresis; coarse authoritative state menjadi constraint bagi refined state.

### Risiko 5: GPU tidak selalu tersedia/cocok

Mitigasi: core CPU-first portable; GPU hanya optional batch kernel. Untuk Roblox/mobile, CPU sparse ECS-like backend justru penting.

### Risiko 6: paper dikritik karena tidak validasi scientific

Mitigasi: positioning jelas sebagai game propagation model, bukan fire safety/forecasting; sediakan limited validation against published ROS/ignition trends dan ablation plausibility.

---

## 13. Rekomendasi akhir

Arah terbaik bukan meniru full physics combustion dan bukan sekadar octree + voxel. Arah terbaik adalah:

> **Sparse Active Thermal Front (SATF): event-driven hybrid object–voxel fire propagation dengan hierarchical sparse indexing, reduced-order heat transfer, ember events, dan gameplay-first replication.**

Ini punya peluang kuat menjadi paper karena:

- literature gap jelas;
- kontribusi measurable;
- implementasi benchmark feasible;
- cross-platform relevance tinggi;
- narasi first-principles kuat: inactive world should not cost anything; fire cost should scale with active front, not total world volume.

---

## 14. Bibliografi/link utama

1. Nielsen et al., *Physics-Based Combustion Simulation*, ACM TOG 2022. https://dl.acm.org/doi/full/10.1145/3526213
2. Wrede et al., *Fire-X: Extinguishing Fire with Stoichiometric Heat Release*. https://helgewrede.github.io/firex/data/FireXExtinguishingFireWithStoichiometricHeatRelease.pdf
3. Hädrich et al., *Fire in Paradise: Mesoscale Simulation of Wildfires*, ACM TOG 2021. https://computationalsciences.org/publications/haedrich-2021-wildfires/haedrich-2021-wildfires.pdf
4. Kokosza et al., *Scintilla: Simulating Combustion of Complex Vegetation for Computer Graphics Applications*, 2024. https://wp.faculty.wmi.amu.edu.pl/Kokosza.etal-2024-Scintilla.pdf
5. Wrede et al., *Flamescapes: Simulating the Wildlandfire Urban Interface*, ACM TOG 2026. https://helgewrede.github.io/flamescapes/
6. *Heat-Transfer-Driven Voxel-Based Simulation of Urban Fire Propagation*, 2026. https://mdpi-res.com/d_attachment/ijgi/ijgi-15-00423/article_deploy/ijgi-15-00423-v2.pdf
7. *A Modular and Customizable Voxel-Based Simulator for Wildfire Spread Analysis*, 2026. https://isprs-annals.copernicus.org/articles/X-3-W3-2025/127/2026/isprs-annals-X-3-W3-2025-127-2026.pdf
8. Xia et al., *PyTorchFire: A real-time wildfire prediction and simulation framework*, 2025. https://arxiv.org/abs/2502.18738
9. *JaxWildfire*, 2025/2026. https://arxiv.org/html/2512.06102
10. *Neural-Parameterized Cellular Automata for Wildfire Spread*, 2026. https://arxiv.org/abs/2606.11676
11. Vogiatzoglou et al., *ADfiRe: An empirical- and CFD-informed advection-diffusion-reaction thermal model for wildfire spread*, 2026. https://arxiv.org/abs/2611.18012
12. Mueller, *Dynamic Real-Time Fire Propagation for Networked Multiplayer Games*, thesis. https://hdms.bsz-bw.de/frontdoor/deliver/index/docId/6419/file/master_thesis_32725_mmueller_nolinkColor.pdf
13. Far Cry 2 fire propagation writeup. https://jflevesque.com/2012/12/06/far-cry-how-the-fire-burns-and-spreads/
14. THE FINALS fire propagation proposal. https://sahildhanju.com/posts/my-gdc-2024-proposal/
15. Lewis Ward, Unity Fire Propagation System. https://www.lewis-ward.com/unity-fire-propagation-system.html
16. Museth, *NanoVDB: A GPU-Friendly and Portable VDB Data Structure For Real-Time Rendering And Simulation*, 2021. https://dl.acm.org/doi/fullHtml/10.1145/3450623.3464653
17. NVIDIA NanoVDB technical blog. https://developer.nvidia.com/blog/accelerating-openvdb-on-gpus-with-nanovdb/
18. Hu et al., *Taichi: A Language for High-Performance Computation on Spatially Sparse Data Structures*, ACM TOG 2019. https://yuanming.taichi.graphics/publication/2019-taichi/taichi-lang.pdf
19. Muzy et al., Active-DEVS / fire spreading active-cell literature. http://www.sce.carleton.ca/faculty/wainer/papers/environmuzy09.pdf
20. Pirk et al., *Interactive Wood Combustion for Botanical Tree Models*, ACM TOG 2017. https://wp.faculty.wmi.amu.edu.pl/Pirk.etal-2017-WoodCombustion.pdf

---

## 15. Keputusan desain yang perlu diambil sebelum implementasi

1. Bahasa core: Rust vs C++.
2. Demo visual pertama: browser/WebGPU vs engine-specific.
3. Benchmark pertama: voxel forest vs object arena.
4. Target paper venue/gaya: journal-like independent paper vs workshop/game tech paper.
5. Nama sistem final: SATF sementara; perlu cek collision/brand sebelum paper final.


---

## 16. Update prototype browser — measured evidence awal

Setelah synthesis ini dibuat, prototype browser interaktif pertama telah diimplementasikan di repository yang sama. Demo membandingkan Dense voxel scan, Uniform coarse grid, Object graph, dan SATF pada voxel world 3D dengan kontrol wind, moisture, resolution, ignition, pause/step/reset, active-frontier visualization, dan automated benchmark.

Hasil single-run browser pada medium world 80×24×80 = 153,600 voxels, fixed seed, center ignition, 150 steps/model:

| Model | Mean ms/tick | Avg scanned units | Burning end | Model memory estimate |
|---|---:|---:|---:|---:|
| Dense voxel | 5.57 ms | 153,600 | 553 | 2.1 MB |
| Uniform grid | 0.10 ms | 1,600 | 2 | 0.2 MB |
| Object graph | 0.04 ms | 36 | 3 | 0.2 MB |
| **SATF** | **0.12 ms** | **178** | **571** | **0.3 MB** |

SATF sekitar **45.6× lebih cepat daripada Dense** pada run ini. Ini adalah evidence awal yang mendukung hipotesis active-front scaling, tetapi belum cukup untuk klaim paper final karena masih single-browser prototype, single seed, memory estimate, dan baseline sederhana.

Detail implementasi, screenshot, recording, kontrol, dan caveats tersedia di [demo.md](demo.md).
