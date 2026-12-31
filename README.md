# Vidtemp v2 SDK (`vidtemp-v2-sdk`)

SDK ringkas, validator otomatis, dan *cheat-sheet* **`llms.txt`** untuk **Vidtemp Studio v2** (`Three.js 0.188.0` + `Anime.js 5.1.0` + plugin `vt-kit`, `beat-director`, `audio-beat`, `vector-trim`).

Tujuan utama:
1. **Hemat token ~60–70%**: boilerplate (`drawCover`, `mediaCard`, `rollingLyric`, `designLabel`, sRGB-safe GLSL shader, `ease`, `dispose`) sudah pindah ke plugin mesin `env.plugins.use('vt-kit')`.
2. **Lebih akurat & minim error**: setiap paket `.vtpack.zip` otomatis divalidasi oleh `validate-pack.mjs` (baik lokal maupun via GitHub Actions).

## Isi Repo
- `konseptor.md` — panduan ringkas **Konseptor v2** (memetakan konsep langsung ke `vt-kit`, `Mode Lirik` wajib eksplisit, dan `beat-director`).
- `llms.txt` — referensi 1 halaman super padat untuk diunggah ke AI Eksekutor (Gemini / Claude / Codex / Antigravity).
- `validate-pack.mjs` — validator otomatis untuk paket `.vtpack.zip` maupun folder `templates/<id>/`.
- `.github/workflows/validate.yml` — workflow GitHub Actions gratis untuk memvalidasi setiap push/PR.
- `examples/minimal-vt-kit/` — contoh nyata template 2 scene seamless (~70 baris) memakai `vt-kit` + `beat-director`.

## Format Paket Wajib (`.vtpack.zip`)
```text
<id>.vtpack.zip
├── scene.vt.json    # schema: 2, entry: "anim.vt.mjs", slot teks wajib role: "design"|"lyric"
├── anim.vt.mjs      # 0 import luar/relatif, export async function build(env)
└── assets/          # opsional
```

## Validasi Lokal
```bash
node validate-pack.mjs examples/minimal-vt-kit
node validate-pack.mjs path/to/template.vtpack.zip
```
