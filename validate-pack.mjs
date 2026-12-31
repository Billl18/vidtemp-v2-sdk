#!/usr/bin/env node
// Vidtemp Studio v2 — Validator Otomatis Paket .vtpack.zip / Folder Proyek (0 dependency selain Node + Python zipfile)
// Fokus: mencegah bug nyata (bukan membatasi panjang/kualitas kode!)
// Pakai:
//   node tools/validate-pack.mjs projects/17-latihan-wadah-lirik
//   node tools/validate-pack.mjs path/to/template.vtpack.zip

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const target = process.argv[2];
if (!target) {
  console.error('Pakai: node tools/validate-pack.mjs <folder-proyek | file.vtpack.zip>');
  process.exit(1);
}

const absTarget = path.resolve(target);
if (!fs.existsSync(absTarget)) {
  console.error(`Target tidak ditemukan: ${absTarget}`);
  process.exit(1);
}

const errors = [];
const warnings = [];
let workDir = absTarget;
let tempDir = null;

try {
  if (/\.zip$/i.test(absTarget)) {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vt-val-'));
    const py = spawnSync('python', [
      '-c',
      'import sys, zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])',
      absTarget,
      tempDir,
    ], { encoding: 'utf-8' });
    if (py.status !== 0) {
      const py3 = spawnSync('python3', [
        '-c',
        'import sys, zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])',
        absTarget,
        tempDir,
      ], { encoding: 'utf-8' });
      if (py3.status !== 0) {
        console.error('Gagal ekstrak ZIP:', py.stderr || py3.stderr);
        process.exit(1);
      }
    }
    if (fs.existsSync(path.join(tempDir, 'scene.vt.json'))) {
      workDir = tempDir;
    } else {
      const subs = fs.readdirSync(tempDir).filter((n) => n !== '__MACOSX' && fs.statSync(path.join(tempDir, n)).isDirectory());
      const match = subs.find((s) => fs.existsSync(path.join(tempDir, s, 'scene.vt.json')));
      workDir = match ? path.join(tempDir, match) : tempDir;
    }
  }

  // 1. Validasi scene.vt.json
  const jsonPath = path.join(workDir, 'scene.vt.json');
  if (!fs.existsSync(jsonPath)) {
    errors.push('scene.vt.json tidak ditemukan.');
  } else {
    let cfg = null;
    try {
      cfg = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
    } catch (err) {
      errors.push(`scene.vt.json bukan JSON valid: ${err.message}`);
    }
    if (cfg) {
      if (cfg.schema !== 2) errors.push(`schema harus 2 (ditemukan: ${cfg.schema}).`);
      for (const k of ['id', 'title', 'durationMs', 'fps', 'width', 'height', 'mode', 'entry']) {
        if (cfg[k] === undefined || cfg[k] === null || cfg[k] === '') {
          errors.push(`scene.vt.json kurang properti wajib "${k}".`);
        }
      }
      if (cfg.mode && cfg.mode !== '2d' && cfg.mode !== '3d') {
        errors.push(`mode harus '2d' atau '3d' (ditemukan: ${cfg.mode}).`);
      }

      const slots = Array.isArray(cfg.slots) ? cfg.slots : [];
      const seen = new Set();
      let lyricSlotCount = 0;
      for (const s of slots) {
        if (!s || !s.id) { errors.push('Ada slot tanpa id.'); continue; }
        if (seen.has(s.id)) errors.push(`Slot id duplikat: "${s.id}".`);
        seen.add(s.id);
        if (s.type === 'text' && s.role !== 'design' && s.role !== 'lyric') {
          errors.push(`Slot teks "${s.id}" wajib punya role eksplisit 'design' atau 'lyric'.`);
        }
        if (s.type === 'text' && s.role === 'lyric') lyricSlotCount++;
      }

      const prof = cfg.templateProfile && typeof cfg.templateProfile === 'object' ? cfg.templateProfile : null;
      const clips = prof && Array.isArray(prof.clips) ? prof.clips : [];
      const nodeCount = Number((prof && prof.nodeCount) || 0);

      if (!prof || clips.length === 0) {
        warnings.push('templateProfile.clips kosong/tidak ada — tombol "AI Atur Arah" tidak bisa menyinkronkan klip per lagu secara penuh.');
      }
      if (nodeCount >= 3 && lyricSlotCount === 1) {
        warnings.push(`Template punya ${nodeCount} node tapi hanya 1 slot role:'lyric' — pertimbangkan pisahkan menjadi lyric_1..lyric_${nodeCount} (bukan 1 kotak digabung '/') agar tiap node mudah diedit & dipetakan otomatis.`);
      }

      // 2. Validasi entry anim.vt.mjs
      if (cfg.entry) {
        const entryPath = path.join(workDir, cfg.entry);
        if (!fs.existsSync(entryPath)) {
          errors.push(`Entry "${cfg.entry}" tidak ditemukan.`);
        } else {
          const chk = spawnSync(process.execPath, ['--check', entryPath], { encoding: 'utf-8' });
          if (chk.status !== 0) {
            errors.push(`Sintaks JS gagal (${cfg.entry}): ${(chk.stderr || chk.stdout).trim()}`);
          }
          const code = fs.readFileSync(entryPath, 'utf-8');

          // Larang import relatif / package / CDN
          const hasImport = /^\s*import\s+.*from\s+['"]([^'"]+)['"]/gm;
          let m;
          while ((m = hasImport.exec(code)) !== null) {
            errors.push(`Dilarang import luar/relatif pada paket portabel: "${m[1]}". Gunakan env.* / plugins.use(...).`);
          }
          if (!/export\s+(async\s+)?function\s+build\b/.test(code) && !/export\s+\{\s*build\s*\}/.test(code)) {
            errors.push(`${cfg.entry} wajib mengekspor "export async function build(env)".`);
          }

          // Larang fungsi non-deterministik
          const nonDet = [
            [/\bDate\.now\s*\(/, 'Date.now()'],
            [/\bperformance\.now\s*\(/, 'performance.now()'],
            [/\bMath\.random\s*\(/, 'Math.random()'],
            [/\bsetTimeout\s*\(/, 'setTimeout()'],
            [/\bsetInterval\s*\(/, 'setInterval()'],
            [/\brequestAnimationFrame\s*\(/, 'requestAnimationFrame()'],
          ];
          for (const [re, label] of nonDet) {
            if (re.test(code)) errors.push(`Dilarang ${label} di ${cfg.entry} (wajib 100% deterministik terhadap tMs).`);
          }

          // ShaderMaterial wajib sRGB safe
          if (/ShaderMaterial\s*\(/.test(code) && !/#include\s+<colorspace_fragment>/.test(code)) {
            errors.push('Ada THREE.ShaderMaterial tanpa #include <colorspace_fragment> (warna gelap sRGB bisa rusak!).');
          }

          if (!/\bdispose\s*\(/.test(code)) {
            warnings.push('Tidak ditemukan method dispose() — pastikan tekstur/geometri dibersihkan.');
          }

          // --- Quality & Regression Audits (mencegah bug nyata atelier-contact-sheet terulang!) ---
          // A. Cek renderOrder lirik terlalu rendah (<15 berisiko tertimpa kaca/loupe/kartu)
          const lyrRoRe = /(?:makeNodeLyric|makeRollingLyric)\s*\([^;]{0,260}?renderOrder\s*:\s*(\d+)/gs;
          let rm;
          while ((rm = lyrRoRe.exec(code)) !== null) {
            const ro = Number(rm[1]);
            if (ro < 15) {
              warnings.push(`Ditemukan lirik dengan renderOrder: ${ro} (<15) — berisiko tertutup kaca/loupe/kartu. Gunakan renderOrder >= 18.`);
              break;
            }
          }

          // B. Cek align:'left' pada posisi X negatif berisiko terpotong tepi saat cruise
          const leftEdgeRe = /const\s+(lyr\w+)\s*=\s*(?:makeNodeLyric|kit\.makeRollingLyric)\s*\([^;]{0,260}?align\s*:\s*['"]left['"][^;]{0,120}?\);\s*\1(?:\.lyr)?\.mesh\.position\.set\(\s*(-\d+(?:\.\d+)?)/gs;
          let lm;
          while ((lm = leftEdgeRe.exec(code)) !== null) {
            const px = Number(lm[2]);
            if (px < -0.15) {
              warnings.push(`Lirik "${lm[1]}" memakai align:'left' di x=${px} — rawan terpotong tepi kiri saat cruise. Geser ke x >= 0 atau gunakan align:'center'.`);
            }
          }

          // C. Cek ghost fallback: smartChunkLines/chunkByAiPacing tapi lyricSlotState tidak dijaga hasLive tepat di dekatnya
          if (/smartChunkLines|chunkByAiPacing/.test(code) && /lyricSlotState\s*\(/.test(code)) {
            const callRe = /lyricSlotState\s*\(/g;
            let cm;
            let missingGuard = false;
            while ((cm = callRe.exec(code)) !== null) {
              const before = code.slice(Math.max(0, cm.index - 550), cm.index);
              if (!/hasLive\s*\?|hasLiveLines\s*\?|item\.hasLive\s*\?|if\s*\(\s*(?:!?\s*)?(?:\w+\.)?hasLive(?:Lines)?\b/.test(before)) {
                missingGuard = true;
                break;
              }
            }
            if (missingGuard) {
              warnings.push('Terdeteksi fallback lyricSlotState() tanpa guard hasLive di dekatnya — node kosong/instrumental bisa menampilkan teks demo acak (ghost lyric)!');
            }
          }

          // F. Cek offset kamera/pan biner (active ? lerp(...) : 0) pemicu teleport / snap-back transisi
          if (/\b\w*(?:Active|InWindow)\s*\?\s*(?:kit\.)?lerp\s*\([^;\n]*:\s*0\s*;/.test(code)) {
            warnings.push('Terdeteksi offset biner `active ? lerp(...) : 0` — rawan teleport/snap-back kamera saat masuk/keluar scene. Bungkus dengan smoothstep envelope lintas transisi!');
          }

          // D. Cek setiap clip id di templateProfile.clips benar-benar dipanggil di anim.vt.mjs
          const missingClips = clips
            .map((c) => (c && c.id ? String(c.id) : ''))
            .filter((cid) => cid && !code.includes(cid));
          if (missingClips.length > 0) {
            warnings.push(`Clip di templateProfile.clips belum dipakai di ${cfg.entry}: ${missingClips.slice(0, 6).join(', ')}.`);
          }

          // E. Cek poseTrack loop:true
          if (/poseTrack\s*\([^;]{0,240}?loop\s*:\s*true/s.test(code)) {
            warnings.push('poseTrack memakai loop:true — bisa terasa "ada 1 gerakan ekstra". Default aman: resolveOnLast:true, loop:false.');
          }
        }
      }
    }
  }

  console.log(`VALIDATE: ${path.basename(absTarget)}`);
  for (const w of warnings) console.log(`  WARN : ${w}`);
  for (const e of errors) console.error(`  ERROR: ${e}`);
  if (errors.length === 0) {
    console.log(`RESULT: PASS (${warnings.length} peringatan)`);
    process.exit(0);
  } else {
    console.error(`RESULT: FAIL (${errors.length} error, ${warnings.length} peringatan)`);
    process.exit(1);
  }
} finally {
  if (tempDir) {
    try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch (_) {}
  }
}
