# Vidtemp v2 SDK (`vidtemp-v2-sdk`)

SDK resmi, validator kualitas otomatis, dan referensi **`llms.txt` + `konseptor.md`** untuk **Vidtemp Studio v2** (`Three.js 0.188.0` + `Anime.js 5.1.0` + plugin `vt-kit`, `beat-director`, `audio-beat`, `vector-trim`).

Tujuan utama:
1. **Kualitas Visual & Koreografi Maksimal**: AI fokus merancang komposisi, kedalaman ruang, variasi wadah lirik, transisi sinematik, dan matematika koordinat — sementara boilerplate rawan bug (`drawCover`, `mediaCard`, `rollingLyric`, `designLabel`, sRGB-safe GLSL shader, `ease`, `dispose`) ditangani plugin teruji `env.plugins.use('vt-kit')`.
2. **Full Per-Clip AI Sync (`AI Atur Arah`)**: setiap template mendeklarasikan `templateProfile.clips` di `scene.vt.json` dan membaca `env.directorPlan` (`clip(id)`, `nodeParamsAt`, `lyricPacing`, `highlightAt`, `timeEffects` Virtual Time-Remap, & `fxStack` Adjustment Layer) dengan 9 easing ala After Effects (`aeSmooth`, `aePunch`, `inOutQuart`, `softSpring`, dll.) tanpa mengedit source code per lagu.
3. **Arsitektur Deterministik Tahap 1–3 (0 Rupiah, Tanpa AI)**:
   - **Audio DSP:** `subLowEnergy` + **Low-End Energy Gate (`20–120Hz`)**, **Macro-Energy Multiplier (`0..1`)**, **Vocal-Band RMS (`300–3400Hz`)**, 4-Track **`DEK` (`kickMs`) / `TANG` (`snareMs`) / `energyJumpMs`**, dan profil `groove` (`fluid` / `contra` / `punchy` / `isMix`).
   - **Gerak & Kamera:** **Cruise-and-Whip `globalSplineProgress()`** (terpusat di tiap `WP[i]`, bebas *phase-shift*), **Visual Pre-Roll (`100ms`)**, **Camera Cooldown (`950ms`) & Phrase Bundling**, **Syllable-Weighted Interpolation**, **Pre-Baked Second-Order Spring-Damper** (`240 Hz`), **Velocity-Driven Directional Motion Blur**, `computeAutoFitZoom` (multi-rasio), & `adaptWaypointsToLyrics`.
   - **Tipografi `vt-kit`:** **Cascading Fit**, **Balanced Line-Wrapping (anti-orphan)**, **Ink-Bounds Optical Centering**, **Proximity Culling**, dan **`vocalRms` Sustain Breathe**.
4. **Anti-Bug Otomatis**: `validate-pack.mjs` memeriksa schema, determinisme, shader sRGB, multi-slot lirik, *ghost* fallback, posisi *safe zone*, `renderOrder`, serta kecocokan `templateProfile.clips` (lokal & GitHub Actions).

## Isi Repo
- `konseptor.md` — panduan **Konseptor v2** (berpikir layaknya *Art Director*, lengkap dengan rencana ruang, `Mode Lirik`, `lyric_1..lyric_N`, & `templateProfile.clips`).
- `llms.txt` — referensi teknis lengkap untuk AI Eksekutor (Gemini / Claude / Codex / Antigravity) termasuk **Pre-Flight Math & Layout Self-Check**.
- `validate-pack.mjs` — validator otomatis untuk paket `.vtpack.zip` maupun folder `templates/<id>/`.
- `.github/workflows/validate.yml` — workflow GitHub Actions gratis untuk memvalidasi setiap push/PR.
- `examples/minimal-vt-kit/` — **sekadar contoh wiring API minimal** (bukan cetakan layout/kreativitas!).

## Format Paket Wajib (`.vtpack.zip`)
```text
<id>.vtpack.zip
├── scene.vt.json    # schema: 2, entry: "anim.vt.mjs", templateProfile.clips, slot teks role: "design"|"lyric" (lyric_1..lyric_N terpisah)
├── anim.vt.mjs      # 0 import luar/relatif, export async function build(env)
└── assets/          # opsional
```

## Validasi Lokal
```bash
node validate-pack.mjs examples/minimal-vt-kit
node validate-pack.mjs path/to/template.vtpack.zip
```
