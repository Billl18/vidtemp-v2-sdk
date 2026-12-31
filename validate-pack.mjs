#!/usr/bin/env node
// Vidtemp Studio v2 — Validator Otomatis Paket .vtpack.zip / Folder Proyek (0 dependency selain Node + unzip bawaan OS / Python)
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
    // Ekstrak lintas platform memakai Python zipfile (atau unzip bila ada)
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
    // Izinkan scene.vt.json di root atau 1 subfolder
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
      if (Array.isArray(cfg.slots)) {
        const seen = new Set();
        for (const s of cfg.slots) {
          if (!s || !s.id) { errors.push('Ada slot tanpa id.'); continue; }
          if (seen.has(s.id)) errors.push(`Slot id duplikat: "${s.id}".`);
          seen.add(s.id);
          if (s.type === 'text' && s.role !== 'design' && s.role !== 'lyric') {
            errors.push(`Slot teks "${s.id}" wajib punya role eksplisit 'design' atau 'lyric'.`);
          }
        }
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
          const lines = code.split(/\r?\n/);

          // Larang import relatif / package / CDN (kecuali komentar & proyek re-export internal folder)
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

          // Peringatan ShaderMaterial tanpa #include <colorspace_fragment>
          if (/ShaderMaterial\s*\(/.test(code) && !/#include\s+<colorspace_fragment>/.test(code)) {
            errors.push('Ada THREE.ShaderMaterial tanpa #include <colorspace_fragment> (warna gelap sRGB bisa rusak!).');
          }

          if (!/\bdispose\s*\(/.test(code)) {
            warnings.push('Tidak ditemukan method dispose() — pastikan tekstur/geometri dibersihkan.');
          }
          if (lines.length > 900) {
            warnings.push(`File cukup panjang (${lines.length} baris) — pertimbangkan memakai plugins.use('vt-kit') agar lebih ringkas & hemat token.`);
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
