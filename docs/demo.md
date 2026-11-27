# Interactive Demo — SATF Fire Propagation

Demo ini adalah prototype browser interaktif untuk membandingkan arsitektur fire propagation secara live. Demo bukan final engine implementation, tetapi sudah menjalankan model simulasi nyata di browser dan mengukur cost per tick.

## Menjalankan demo

```bash
npm install
npm run dev
```

Buka URL Vite yang muncul, biasanya `http://localhost:5173`.

Build production:

```bash
npm run build
```

## Kontrol

- **Model**: SATF, Dense voxel scan, Uniform coarse grid, Object graph.
- **World**: small/medium/large voxel world.
- **Wind speed/angle**: mengubah directional convection bias.
- **Moisture**: membuat ignition lebih lambat/mahal secara energi.
- **Sim rate**: frequency authoritative simulation.
- **Ignite center/line/random**: membuat ignition seed berbeda.
- **Click terrain/voxel**: ignition manual di posisi yang diklik.
- **Pause/Step/Reset**: kontrol timestep debugging.
- **Heat colors**: mewarnai preheating/burning/burned state.
- **Active frontier**: menampilkan active sparse frontier SATF sebagai cyan points.
- **Automated comparison**: menjalankan fixed-seed benchmark untuk semua model.

## Apa yang dibandingkan

| Model | Karakteristik |
|---|---|
| Dense voxel | Scan semua voxel setiap tick, termasuk inactive air/empty/soil regions |
| Uniform grid | Coarse cells, sangat murah tetapi chunkier dan vertical/object fidelity rendah |
| Object graph | Object nodes/edges saja, sangat murah tetapi spread melompat antar object |
| SATF | Hanya active frontier + heated candidates yang diproses; interior burning memakai scheduled burnout event |

## Hasil benchmark browser terbaru

Environment: Chrome pada VM development, medium world 80×24×80 = 153,600 voxels, fixed seed, center ignition, 150 simulation steps per model. Angka adalah satu run browser dan bukan universal benchmark.

| Model | Mean ms/tick | Avg scanned units | Burning end | Model memory estimate |
|---|---:|---:|---:|---:|
| Dense voxel | 5.57 ms | 153,600 | 553 | 2.1 MB |
| Uniform grid | 0.10 ms | 1,600 | 2 | 0.2 MB |
| Object graph | 0.04 ms | 36 | 3 | 0.2 MB |
| **SATF** | **0.12 ms** | **178** | **571** | **0.3 MB** |

Dalam run ini status UI menunjukkan **SATF 45.6× lebih cepat daripada Dense**.

Interpretasi penting:

- SATF jauh lebih cepat dari Dense sambil menghasilkan burning-end count yang setara/lebih besar dalam scenario ini.
- Uniform/Object memang lebih murah, tetapi burning-end count jauh lebih kecil dan fidelity propagation tidak setara; mereka bukan replacement penuh untuk continuous voxel/object hybrid spread.
- Angka memory adalah **model representation estimate**, bukan measurement allocator JavaScript aktual.
- Benchmark ini adalah prototype evidence, belum cukup untuk klaim paper final. Paper tetap membutuhkan benchmark native, multiple seeds, scenarios, dan ablations.

## Evidence visual

### Automated benchmark

![Benchmark SATF vs baselines](assets/demo-benchmark.webp)

### Zoomed fire visualization

![Zoomed fire visualization](assets/demo-fire-zoom.webp)

### Early spread + sparse active frontier

![Early sparse active frontier](assets/demo-early-sparse.webp)

### Recording

[Download/watch demo recording](assets/demo-fire-test.mp4)

## Validasi interaktif yang sudah dilakukan

- Scene 3D voxel terrain/trees/objects berhasil render.
- Flame/smoke particles, heat coloring, burned interior, dan lighting berfungsi.
- Initial fire spread responsif: sekitar 30 burning voxels dalam ±10 detik default.
- Saat fire mencapai ±804–838 burning voxels, active updates hanya ±670–737, jauh di bawah total 153,600 voxels.
- Click-to-ignite bekerja.
- Ignite line/random/center bekerja.
- Model switching bekerja.
- Pause/Step bekerja.
- Reset saat paused membersihkan metrics dengan benar.
- Browser console bersih; tidak ada error runtime.
- `npm run build` dan `tsc --noEmit` pass.

## Batasan prototype

1. SATF prototype masih simplified reduced-order model, bukan full physics combustion.
2. Dense/Uniform/Object baselines ditulis untuk comparison arsitektur, bukan state-of-the-art optimized implementations.
3. Spread tuning masih gameplay/perceptual, belum divalidasi terhadap eksperimen fisika.
4. Rendering dan simulation masih satu browser thread utama; production implementation harus memakai worker/threading atau native backend.
5. Object graph dan uniform grid belum dibuat setara fidelity-nya, sehingga comparison utama yang paling fair adalah Dense voxel vs SATF pada continuous world.
6. Belum ada network replication benchmark.
7. Belum ada multi-seed statistical benchmark; angka di atas single-run evidence.
