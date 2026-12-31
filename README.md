# Vidtemp v2 SDK (`vidtemp-v2-sdk`)

SDK ringkas, validator otomatis, dan *cheat-sheet* **`llms.txt` + `konseptor.md`** untuk **Vidtemp Studio v2** (`Three.js 0.188.0` + `Anime.js 5.1.0` + plugin `vt-kit`, `beat-director`, `audio-beat`, `vector-trim`).

Tujuan utama:
1. **Hemat token ~60–70%**: boilerplate (`drawCover`, `mediaCard`, `rollingLyric`, `designLabel`, sRGB-safe GLSL shader, `ease`, `dispose`) sudah pindah ke plugin mesin `env.plugins.use('vt-kit')`.
2. **Full Per-Clip AI Sync (`AI Atur Arah`)**: setiap template mendeklarasikan `templateProfile.clips` di `scene.vt.json` dan membaca `env.directorPlan` (`clip(id)`, `nodeParamsAt`, `lyricPacing`, `highlightAt`, `timeEffects` Virtual Time-Remap, & `fxStack` Adjustment Layer) dengan 9 easing ala After Effects (`aeSmooth`, `aePunch`, `inOutQuart`, `softSpring`, dll.) tanpa mengedit source code per lagu.
3. **Arsitektur Deterministik Tahap 1–3 (0 Rupiah, Tanpa AI)**:
   - **Audio DSP:** `subLowEnergy` + **Low-End Energy Gate (`20–120Hz`)**, **Macro-Energy Multiplier (`0..1`)**, **Vocal-Band RMS (`300–3400Hz`)**, 4-Track **`DEK` (`kickMs`) / `TANG` (`snareMs`) / `energyJumpMs`**, dan profil `groove` (`fluid` / `contra` / `punchy` / `isMix`).
   - **Gerak & Kamera:** **Visual Pre-Roll (`100ms`)**, **Camera Cooldown (`950ms`) & Phrase Bundling**, **Syllable-Weighted Interpolation** (untuk `.lrc`/lirik baris), **Pre-Baked Second-Order Spring-Damper** (`240 Hz`), **Velocity-Driven Directional Motion Blur**, `computeAutoFitZoom` (multi-rasio), & `adaptWaypointsToLyrics`.
   - **Tipografi `vt-kit`:** **Cascading Fit**, **Balanced Line-Wrapping (anti-orphan)**, **Ink-Bounds Optical Centering**, **Proximity Culling**, dan **`vocalRms` Sustain Breathe**.
4. **Lebih akurat & minim error**: setiap paket `.vtpack.zip` otomatis divalidasi oleh `validate-pack.mjs` (lokal & GitHub Actions).

## Isi Repo
- `konseptor.md` — panduan ringkas **Konseptor v2** (memetakan konsep ke `vt-kit`, `Mode Lirik` wajib eksplisit, dan `templateProfile.clips`).
- `llms.txt` — referensi 1 halaman padat untuk AI Eksekutor (Gemini / Claude / Codex / Antigravity).
- `validate-pack.mjs` — validator otomatis untuk paket `.vtpack.zip` maupun folder `templates/<id>/`.
- `.github/workflows/validate.yml` — workflow GitHub Actions gratis untuk memvalidasi setiap push/PR.
- `examples/minimal-vt-kit/` — contoh nyata template 2 scene seamless (~75 baris) memakai `vt-kit` + `beat-director` + `templateProfile.clips` + `env.directorPlan`.

## Format Paket Wajib (`.vtpack.zip`)
```text
<id>.vtpack.zip
├── scene.vt.json    # schema: 2, entry: "anim.vt.mjs", templateProfile.clips, slot teks wajib role: "design"|"lyric"
├── anim.vt.mjs      # 0 import luar/relatif, export async function build(env)
└── assets/          # opsional
```

## Validasi Lokal
```bash
node validate-pack.mjs examples/minimal-vt-kit
node validate-pack.mjs path/to/template.vtpack.zip
```
