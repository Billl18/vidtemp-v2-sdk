// Contoh nyata TEMPLATE SUPER RINGKAS (~60 baris!) memakai plugins.use('vt-kit') + 'beat-director'.
// Hemat ~65% token dibanding menulis helper drawCover / mediaCard / rollingLyric / ease dari nol!

export async function build(env) {
  const { scene, camera, inputs, plugins } = env;
  const kit = plugins.use('vt-kit');
  const director = plugins.use('beat-director');

  const SCENE_DEFS = [
    { id: 1, ideal: 3000, min: 1800, max: 12000, role: 'intro' },
    { id: 2, ideal: 3000, min: 1800, max: 12000, role: 'mid' },
  ];
  const { audioMeta, schedule, lyricSync, clock } = director.forCurrentSong(SCENE_DEFS, {
    fallbackBpm: 120,
    maxTolMs: 1450,
    lyricLines: env.lyricLines,
  });
  const r1 = schedule.getRange(1);
  const r2 = schedule.getRange(2);
  const b1 = clock.countInRange(r1.start + 60, r1.end - 100);
  const b2 = clock.countInRange(r2.start + 60, r2.end - 100);
  const inDur = clock.motionDur(0.9, 220, 680);
  const panDur = clock.motionDur(1.3, 460, 1050);

  // Label DESAIN (role:'design') — kecil, redup, monospace, diam di sudut kiri atas
  const label = kit.makeDesignLabel(inputs.text.text_label || 'CHAPTER 01', { w: 2.0, align: 'left' });
  label.mesh.position.set(-2.1, 1.50, 0.2);
  scene.add(label.mesh);

  // 2 kartu foto pada 1 canvas kontinu (S1: x=0, S2: x=7.6)
  const card1 = kit.makeMediaCard('media_1', { w: 3.0, h: 1.85, label: 'Foto 01' });
  const card2 = kit.makeMediaCard('media_2', { w: 3.0, h: 1.85, label: 'Foto 02', useFxShader: true, shaderRadius: 0.06 });
  card2.group.position.set(7.6, -0.22, 0);
  scene.add(card1.group, card2.group);

  // Wadah Lirik (tanpa border, max 2 kata, mendukung timestamp asli & fallback rata)
  const s1Text = inputs.text.lyric_s1 || 'aku ingin bertemu';
  const s2Text = inputs.text.lyric_s2 || 'selamanya bersamamu';
  const t1 = lyricSync.hasLiveLines ? director.buildTimedChunks(director.timedWordsInRange(env.lyricLines, r1.start, r1.end), 2, clock.periodMs) : null;
  const t2 = lyricSync.hasLiveLines ? director.buildTimedChunks(director.timedWordsInRange(env.lyricLines, r2.start, r2.end), 2, clock.periodMs) : null;

  const lyr1 = kit.makeRollingLyric(s1Text, { w: 4.5, preChunks: t1 || undefined, color: '#1D1B18' });
  const lyr2 = kit.makeRollingLyric(s2Text, { w: 4.5, preChunks: t2 || undefined, color: '#1D1B18' });
  lyr1.mesh.position.set(0, 1.24, 0.2);
  lyr2.mesh.position.set(7.6, 1.24, 0.2);
  scene.add(lyr1.mesh, lyr2.mesh);

  function onFrame(tMs) {
    const panP = kit.ease.inOutCubic(clock.crossAt(tMs, r1.end, panDur));
    camera.position.set(kit.lerp(0, 7.6, panP) + Math.sin(tMs * 0.0008) * 0.05, Math.cos(tMs * 0.0007) * 0.03, 5.2 + Math.sin(panP * Math.PI) * 0.5);

    const c1 = kit.ease.outCubic(clock.landAt(tMs, b1[0] ?? r1.start + 450, inDur));
    card1.group.position.set(0, -0.22, kit.lerp(2.8, 0, c1));
    card1.setOpacity(kit.clamp01(c1 * 2.5));

    const c2 = kit.ease.outBack(clock.landAt(tMs, b2[0] ?? r2.start + 500, inDur), 1.2);
    card2.group.position.set(7.6, kit.lerp(-1.9, -0.22, c2), 0);
    card2.setOpacity(kit.clamp01(c2 * 2.2));

    lyr1.render(t1 ? director.timedChunkState(t1, tMs, { holdFirstBeforeWindow: true }) : director.lyricSlotState(s1Text, tMs, r1.start, r1.end - 250, { chunks: lyr1.chunks }));
    lyr2.render(t2 ? director.timedChunkState(t2, tMs, { holdFirstBeforeWindow: true }) : director.lyricSlotState(s2Text, tMs, r2.start + 200, r2.end - 250, { chunks: lyr2.chunks }));
  }

  onFrame(0);
  return { audioBuffer: audioMeta.buffer || null, audioMeta, onFrame, dispose: () => kit.dispose() };
}
