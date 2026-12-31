// Contoh nyata TEMPLATE RINGKAS (~72 baris) memakai plugins.use('vt-kit') + 'beat-director' + Full AI Clip Sync!
// Mendukung 2 kondisi otomatis:
//   1. Saat user klik "AI Atur Arah" -> mengikuti env.directorPlan (nodeRanges + clip(id) + highlightAt).
//   2. Tanpa AI -> fallback mulus ke globalSplineProgress + beat-director clock (0 error, 0 getar speaker).

export async function build(env) {
  const { scene, camera, inputs, plugins, durationMs } = env;
  const kit = plugins.use('vt-kit');
  const director = plugins.use('beat-director');

  const SCENE_DEFS = [
    { id: 1, ideal: 3000, min: 1500, max: 14000, role: 'intro' },
    { id: 2, ideal: 3000, min: 1500, max: 14000, role: 'mid' },
  ];
  const { audioMeta, helpers: beat, schedule, lyricSync, clock, cues } = director.forCurrentSong(SCENE_DEFS, {
    fallbackBpm: 120,
    maxTolMs: 1450,
    lyricLines: env.lyricLines,
    maxWords: 2,
  });

  // Baca rencana AI (bila tersedia) — nodeRanges & clip(id) sudah di-snap presisi ke audio/vokal asli!
  const aiPlan = (env.directorPlan && Array.isArray(env.directorPlan.nodeRanges) && env.directorPlan.nodeRanges.length === 2)
    ? env.directorPlan
    : null;
  const ranges = aiPlan ? aiPlan.nodeRanges : [schedule.getRange(1), schedule.getRange(2)];
  const r1 = ranges[0];
  const r2 = ranges[1];
  const inDur = clock.motionDur(1.2, 420, 920);

  function clipEnter(id, t, fallbackP) {
    const c = aiPlan && typeof aiPlan.clip === 'function' ? aiPlan.clip(id) : null;
    return c ? c.enterP(t) : fallbackP;
  }

  // Label DESAIN (role:'design') — kecil, redup, monospace, diam di sudut kiri atas
  const label = kit.makeDesignLabel(inputs.text.text_label || 'CHAPTER 01', { w: 2.0, align: 'left' });
  label.mesh.position.set(-2.1, 1.50, 0.2);
  scene.add(label.mesh);

  // 2 kartu foto pada 1 canvas kontinu (S1: x=0, S2: x=7.6)
  const card1 = kit.makeMediaCard('media_1', { w: 3.0, h: 1.85, label: 'Foto 01' });
  const card2 = kit.makeMediaCard('media_2', { w: 3.0, h: 1.85, label: 'Foto 02', useFxShader: true, shaderRadius: 0.06 });
  card2.group.position.set(7.6, -0.22, 0);
  scene.add(card1.group, card2.group);

  // Wadah Lirik (tanpa border, max 2 kata, anti-ghost saat mode musik live!)
  const hasLive = Boolean(lyricSync.hasLiveLines);
  const EMPTY_LYRIC = { active: false, text: '', index: -1, total: 0, enterP: 0, exitP: 0, localU: 0, durMs: 0, style: 'normal', isSustain: false };
  const s1Text = hasLive ? '' : (inputs.text.lyric_s1 || 'aku ingin bertemu');
  const s2Text = hasLive ? '' : (inputs.text.lyric_s2 || 'selamanya bersamamu');
  const t1 = hasLive ? director.smartChunkLines(env.lyricLines, 2, clock.periodMs).filter((c) => c.startMs < r1.end) : null;
  const t2 = hasLive ? director.smartChunkLines(env.lyricLines, 2, clock.periodMs).filter((c) => c.startMs >= r1.end - 50) : null;

  const lyr1 = kit.makeRollingLyric(s1Text, { w: 4.5, preChunks: (t1 && t1.length) ? t1 : undefined, color: '#1D1B18', renderOrder: 18 });
  const lyr2 = kit.makeRollingLyric(s2Text, { w: 4.5, preChunks: (t2 && t2.length) ? t2 : undefined, color: '#1D1B18', renderOrder: 18 });
  lyr1.mesh.position.set(0, 1.24, 0.2);
  lyr2.mesh.position.set(7.6, 1.24, 0.2);
  scene.add(lyr1.mesh, lyr2.mesh);

  function onFrame(tMs, info) {
    const vRms = (info && Number.isFinite(info.vocalRms)) ? info.vocalRms : beat.vocalRmsAt(tMs);
    // 1 kurva kamera kontinu C1 (tanpa rem mati di batas scene!) + parameter node halus dari AI bila aktif
    const camU = director.globalSplineProgress(tMs, ranges, cues, { heroFloor: 0.36 });
    const camHl = aiPlan ? aiPlan.highlightAt(tMs, 'camera').amount : 0;
    const np = aiPlan && typeof aiPlan.nodeParamsAt === 'function' ? aiPlan.nodeParamsAt(tMs) : null;
    const dolly = np ? np.dollyBias * 0.25 : 0;
    camera.position.set(
      kit.lerp(0, 7.6, camU) + Math.sin(tMs * 0.0007) * 0.05,
      Math.cos(tMs * 0.0006) * 0.03,
      5.2 - camHl * 0.28 - dolly + Math.sin(camU * Math.PI) * 0.45
    );
    if (np && Math.abs(np.rollDeg) > 0.01) camera.rotation.z = (np.rollDeg * Math.PI) / 180;

    const c1 = clipEnter('card_1_in', tMs, kit.ease.inOutCubic(clock.landAt(tMs, r1.start + inDur, inDur)));
    card1.group.position.set(0, -0.22, kit.lerp(2.4, 0, c1));
    card1.setOpacity(kit.clamp01(c1 * 2.4));

    const c2 = clipEnter('card_2_in', tMs, kit.ease.inOutCubic(clock.landAt(tMs, r2.start + inDur, inDur)));
    card2.group.position.set(7.6, kit.lerp(-1.4, -0.22, c2), 0);
    card2.setOpacity(kit.clamp01(c2 * 2.2));

    const ls1 = hasLive
      ? ((t1 && t1.length) ? director.timedChunkState(t1, tMs, { holdFirstBeforeWindow: true }) : EMPTY_LYRIC)
      : director.lyricSlotState(s1Text, tMs, r1.start, Math.max(r1.start + 300, r1.end - 220), { chunks: lyr1.chunks });
    const ls2 = hasLive
      ? ((t2 && t2.length) ? director.timedChunkState(t2, tMs, { holdFirstBeforeWindow: true }) : EMPTY_LYRIC)
      : director.lyricSlotState(s2Text, tMs, r2.start, Math.max(r2.start + 300, durationMs - 220), { chunks: lyr2.chunks });
    lyr1.render({ ...ls1, vocalRms: vRms });
    lyr2.render({ ...ls2, vocalRms: vRms });
  }

  onFrame(0);
  return { audioBuffer: audioMeta.buffer || null, audioMeta, onFrame, dispose: () => kit.dispose() };
}
