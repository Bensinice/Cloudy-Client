// Cloudy – Skins & Cosmetics-Shop (Cloudy Coins = CC). Nutzt $, $$, esc, st, go aus index.html.
(function () {
  const L = s => (window.t ? window.t(s) : s);
  const cc = n => (n == null ? '∞' : n) + ' CC';
  let shop = null, skins = [], sel = st.get('skinSel', '');

  // ---------- Zeichnen: Spielfigur (Vorderseite) + Cosmetics, Einheit = 1 Skin-Pixel ----------
  const img = new Map();
  const load = d => img.get(d) || (() => { const i = new Image(); i.onload = () => window.paintAll && window.paintAll(); i.src = d; img.set(d, i); return i; })();
  function avatar(ctx, im, slim) {
    const part = (sx, sy, sw, sh, dx, dy, dw) => { try { ctx.drawImage(im, sx, sy, sw, sh, dx, dy, dw || sw, sh); } catch {} };
    if (!im || !im.complete || !im.naturalWidth) { // Platzhalter-Figur ohne Skin
      ctx.fillStyle = '#f0c7a0'; ctx.fillRect(4, 0, 8, 8); ctx.fillStyle = '#4aa3ff'; ctx.fillRect(4, 8, 8, 12); ctx.fillRect(0, 8, 4, 12); ctx.fillRect(12, 8, 4, 12);
      ctx.fillStyle = '#3b4a8a'; ctx.fillRect(4, 20, 4, 12); ctx.fillRect(8, 20, 4, 12); ctx.fillStyle = '#5a3b22'; ctx.fillRect(4, 0, 8, 2); return;
    }
    const tall = im.naturalHeight >= 64, aw = slim ? 3 : 4;
    part(8, 8, 8, 8, 4, 0); part(20, 20, 8, 12, 4, 8);
    part(44, 20, aw, 12, 4 - aw, 8); part(4, 20, 4, 12, 4, 20);
    if (tall) { part(36, 52, aw, 12, 12, 8); part(20, 52, 4, 12, 8, 20); } else { // altes 64×32-Format: links = gespiegelt rechts
      ctx.save(); ctx.translate(16, 0); ctx.scale(-1, 1); part(44, 20, 4, 12, 0, 8); ctx.restore(); ctx.save(); ctx.translate(16, 0); ctx.scale(-1, 1); part(4, 20, 4, 12, 4, 20); ctx.restore();
    }
    if (tall) { part(20, 36, 8, 12, 4, 8); part(44, 36, aw, 12, 4 - aw, 8); part(52, 52, aw, 12, 12, 8); part(4, 36, 4, 12, 4, 20); part(4, 52, 4, 12, 8, 20); }
    part(40, 8, 8, 8, 3.6, -0.4, 8.8);
  }
  const ITEMS = {
    'cape-cloud': { b: [0, 8, 16, 24], c: ['#d6edff', '#3d8fee'], img: 'assets/cosmetics3d/icons/cape-cloud.png', ar: 1, glb: true }, 'cape-aurora': { b: [0, 8, 16, 24], c: ['#27e1a0', '#7c5cff'], img: 'assets/cosmetics3d/icons/cape-aurora.png', ar: 1, glb: true },
    'wings-angel': { b: [-9, 0, 34, 24], c: ['#ffffff', '#bcd9ff'], img: 'assets/cosmetics3d/icons/wings-angel.png', ar: 1, glb: true }, 'wings-neon': { b: [-9, 0, 34, 24], c: ['#00e5ff', '#ff3dd0'], img: 'assets/cosmetics3d/icons/wings-neon.png', ar: 1, glb: true },
    'shield-cloud': { b: [-7, 10, 12, 18], c: ['#9bd2ff', '#2f7fe0'] }, 'shield-sun': { b: [-7, 10, 12, 18], c: ['#ffd24a', '#e8741a'] },
    'hat-top': { b: [1, -9, 14, 11], c: ['#2a2a3c', '#4aa3ff'], img: 'assets/cosmetics3d/icons/hat-top.png', ar: 1, glb: true }, 'hat-wizard': { b: [0, -12, 16, 14], c: ['#8b5cf6', '#ffd24a'], img: 'assets/cosmetics3d/icons/hat-wizard.png', ar: 1, glb: true },
    'cape-sunset': { b: [0, 8, 16, 24], c: ['#ffb36b', '#ff4f8b'], img: 'assets/cosmetics3d/icons/cape-sunset.png', ar: 1, glb: true }, 'cape-galaxy': { b: [0, 8, 16, 24], c: ['#3a2a9b', '#0a0a2a'], img: 'assets/cosmetics3d/icons/cape-galaxy.png', ar: 1, glb: true }, 'cape-fire': { b: [0, 8, 16, 24], c: ['#ffd23a', '#e23b1a'], img: 'assets/cosmetics3d/icons/cape-fire.png', ar: 1, glb: true },
    'wings-fire': { b: [-9, 0, 34, 24], c: ['#ffd23a', '#e23b1a'], img: 'assets/cosmetics3d/icons/wings-fire.png', ar: 1, glb: true }, 'wings-bat': { b: [-9, 0, 34, 24], c: ['#4a2a6a', '#14081f'], img: 'assets/cosmetics3d/icons/wings-bat.png', ar: 1, glb: true },
    'shield-dragon': { b: [-7, 10, 12, 18], c: ['#e23b3b', '#3a0a0a'] }, 'shield-forest': { b: [-7, 10, 12, 18], c: ['#5bd98a', '#1b6a45'] },
    'hat-gold': { b: [1, -9, 14, 11], c: ['#f4c430', '#e23b3b'], img: 'assets/cosmetics3d/icons/hat-gold.png', ar: 1, glb: true }, 'hat-santa': { b: [0, -12, 16, 14], c: ['#e0262e', '#ffffff'], img: 'assets/cosmetics3d/icons/hat-santa.png', ar: 1, glb: true }, 'hat-witch': { b: [0, -12, 16, 14], c: ['#2b2b38', '#ff8a1f'], img: 'assets/cosmetics3d/icons/hat-witch.png', ar: 1, glb: true },
    'cape-ocean': { b: [0, 8, 16, 24], c: ['#5ee7ff', '#0a4fa3'], img: 'assets/cosmetics3d/icons/cape-ocean.png', ar: 1, glb: true }, 'cape-sakura': { b: [0, 8, 16, 24], c: ['#ffd1e3', '#e0577f'], img: 'assets/cosmetics3d/icons/cape-sakura.png', ar: 1, glb: true },
    'wings-crystal': { b: [-9, 0, 34, 24], c: ['#b9f6ff', '#6a7bff'], img: 'assets/cosmetics3d/icons/wings-crystal.png', ar: 1, glb: true }, 'wings-shadow': { b: [-9, 0, 34, 24], c: ['#3b2a55', '#07050d'], img: 'assets/cosmetics3d/icons/wings-shadow.png', ar: 1, glb: true },
    'shield-ice': { b: [-7, 10, 12, 18], c: ['#d9f6ff', '#4aa8d8'] }, 'hat-party': { b: [0, -12, 16, 14], c: ['#ff4fa3', '#ffe14a'], img: 'assets/cosmetics3d/icons/hat-party.png', ar: 1, glb: true }, 'hat-frost': { b: [0, -12, 16, 14], c: ['#8fe3ff', '#ffffff'], img: 'assets/cosmetics3d/icons/hat-frost.png', ar: 1, glb: true },
    'cape-nebula': { b: [0, 8, 16, 24], c: ['#b06bff', '#2a0b6b'], img: 'assets/cosmetics3d/icons/cape-nebula.png', ar: 1, glb: true }, 'cape-emerald': { b: [0, 8, 16, 24], c: ['#6dffb0', '#0b6b45'], img: 'assets/cosmetics3d/icons/cape-emerald.png', ar: 1, glb: true }, 'cape-royal': { b: [0, 8, 16, 24], c: ['#ffd24a', '#7a1fb3'], img: 'assets/cosmetics3d/icons/cape-royal.png', ar: 1, glb: true },

    'totem-zz': { b: [0, 0, 16, 16], c: ['#e8c34a', '#5a3b0a'], tot: 'assets/cosmetics/totem-zz.png' }, 'hotbar-zz': { b: [0, 0, 16, 16], c: ['#5aa2f5', '#0de1e5'], hb: 'assets/cosmetics/hotbar-zz.png' },
    'sky-sunset': { b: [0, 0, 16, 16], c: ['#ff8a5c', '#ffd9a0'], sky: 1 }, 'sky-aurora': { b: [0, 0, 16, 16], c: ['#0b1f3a', '#2fe6a8'], sky: 1 }, 'sky-galaxy': { b: [0, 0, 16, 16], c: ['#12062e', '#a055ff'], sky: 1 },
    'wings-zv': { b: [-9, 0, 34, 24], c: ['#b05cff','#3b1a8a'], img: 'assets/cosmetics/zz-zv-wings.png', ar: 0.787, sc: 0.62 }, 'wings-zb': { b: [-9, 0, 34, 24], c: ['#3b9bff','#0a3a8a'], img: 'assets/cosmetics/zz-zb-wings.png', ar: 0.775, sc: 0.62 }, 'wings-zs': { b: [-9, 0, 34, 24], c: ['#3a3a44','#0a0a0e'], img: 'assets/cosmetics/zz-zs-wings.png', ar: 0.763, sc: 0.62 }, 'wings-zf': { b: [-9, 0, 34, 24], c: ['#4fd8ff','#0a4a7a'], img: 'assets/cosmetics/zz-zf-wings.png', ar: 0.694, sc: 0.62 },
    'cape-zbs': { b: [0, 8, 16, 24], c: ['#3b9bff','#0a1a4a'], img: 'assets/cosmetics/zz-zbs-cape.png', ar: 1.6 }, 'cape-ghg': { b: [0, 8, 16, 24], c: ['#8a3cff','#111118'], img: 'assets/cosmetics/zz-ghg-cape.png', ar: 1.6 },
    'cape-zz4': { b: [0, 8, 16, 24], c: ['#c04bff','#2a0b6b'], img: 'assets/cosmetics/zz-zz4-cape.png', ar: 336 / 200 }, 'wings-zz4': { b: [-9, 0, 34, 24], c: ['#c04bff','#2a0b6b'], img: 'assets/cosmetics/zz-zz4-wings.png', ar: 340 / 520 }, 'shield-zz4': { b: [-7, 10, 12, 18], c: ['#c04bff','#2a0b6b'], img: 'assets/cosmetics/zz-zz4-shield.png', ar: 0.6484 },
    'cape-zz4m': { b: [0, 8, 16, 24], c: ['#e8e8f0','#2a2a34'], img: 'assets/cosmetics/zz-zz4m-cape.png', ar: 336 / 200 }, 'wings-zz4m': { b: [-9, 0, 34, 24], c: ['#e8e8f0','#2a2a34'], img: 'assets/cosmetics/zz-zz4m-wings.png', ar: 340 / 520 }, 'shield-zz4m': { b: [-7, 10, 12, 18], c: ['#e8e8f0','#2a2a34'], img: 'assets/cosmetics/zz-zz4m-shield.png', ar: 0.6484 },
    'cape-zz3': { b: [0, 8, 16, 24], c: ['#ff4a4a','#5a0a0a'], img: 'assets/cosmetics/zz-zz3-cape.png', ar: 336 / 200 }, 'wings-zz3': { b: [-9, 0, 34, 24], c: ['#ff4a4a','#5a0a0a'], img: 'assets/cosmetics/zz-zz3-wings.png', ar: 340 / 520 }, 'shield-zz3': { b: [-7, 10, 12, 18], c: ['#ff4a4a','#5a0a0a'], img: 'assets/cosmetics/zz-zz3-shield.png', ar: 1.0000 },
    'cape-zz3s': { b: [0, 8, 16, 24], c: ['#ffd24a','#8a5a0a'], img: 'assets/cosmetics/zz-zz3s-cape.png', ar: 336 / 200 }, 'wings-zz3s': { b: [-9, 0, 34, 24], c: ['#ffd24a','#8a5a0a'], img: 'assets/cosmetics/zz-zz3s-wings.png', ar: 340 / 520 }, 'shield-zz3s': { b: [-7, 10, 12, 18], c: ['#ffd24a','#8a5a0a'], img: 'assets/cosmetics/zz-zz3s-shield.png', ar: 1.0000 },
    'cape-zz5': { b: [0, 8, 16, 24], c: ['#ff4a4a','#ffd24a'], img: 'assets/cosmetics/zz-zz5-cape.png', ar: 336 / 200 }, 'wings-zz5': { b: [-9, 0, 34, 24], c: ['#ff4a4a','#ffd24a'], img: 'assets/cosmetics/zz-zz5-wings.png', ar: 340 / 520 }, 'shield-zz5': { b: [-7, 10, 12, 18], c: ['#ff4a4a','#ffd24a'], img: 'assets/cosmetics/zz-zz5-shield.png', ar: 1.0240 },
    'cape-zk5': { b: [0, 8, 16, 24], c: ['#ffffff','#9aa0b0'], img: 'assets/cosmetics/zz-zk5-cape.png', ar: 336 / 200 }, 'wings-zk5': { b: [-9, 0, 34, 24], c: ['#ffffff','#9aa0b0'], img: 'assets/cosmetics/zz-zk5-wings.png', ar: 340 / 520 },
    'cape-yy': { b: [0, 8, 16, 24], c: ['#f2f2f2', '#14141a'], img: 'assets/cosmetics/zz-yy-cape.png', ar: 336 / 200 }, 'shield-yy': { b: [-7, 10, 12, 18], c: ['#f2f2f2', '#14141a'], img: 'assets/cosmetics/zz-yy-shield.png', ar: 1 },
    'hat-zzv': { b: [0, -12, 16, 14], c: ['#6d28d9', '#e9d5ff'], img: 'assets/cosmetics3d/icons/hat-zzv.png', ar: 1, glb: true }, 'hat-zzb': { b: [1, -9, 14, 11], c: ['#1d4ed8', '#60a5fa'], img: 'assets/cosmetics3d/icons/hat-zzb.png', ar: 1, glb: true }, 'hat-zsh': { b: [0, -12, 16, 14], c: ['#1b1030', '#b07cff'], img: 'assets/cosmetics3d/icons/hat-zsh.png', ar: 1, glb: true }, 'hat-zif': { b: [0, -12, 16, 14], c: ['#bfeaff', '#ffffff'], img: 'assets/cosmetics3d/icons/hat-zif.png', ar: 1, glb: true },
    'hat-g3wizard': { b: [0, -12, 16, 14], c: ['#2a3f9a', '#ffd24a'], img: 'assets/cosmetics3d/icons/hat-g3wizard.png', ar: 1, glb: true },
    'hat-g3crown': { b: [0, -12, 16, 14], c: ['#ffd24a', '#c42a2a'], img: 'assets/cosmetics3d/icons/hat-g3crown.png', ar: 1, glb: true },
    'cape-g3nebula': { b: [0, 8, 16, 24], c: ['#7a3cff', '#0a0a2a'], img: 'assets/cosmetics3d/icons/cape-g3nebula.png', ar: 1, glb: true },
    'cape-g3phoenix': { b: [0, 8, 16, 24], c: ['#ff8a1f', '#3a0a0a'], img: 'assets/cosmetics3d/icons/cape-g3phoenix.png', ar: 1, glb: true },
    'wings-g3seraph': { b: [-9, 0, 34, 24], c: ['#f4ecd8', '#c9a24a'], img: 'assets/cosmetics3d/icons/wings-g3seraph.png', ar: 1, glb: true },
    'wings-g3prism': { b: [-9, 0, 34, 24], c: ['#3be0d0', '#7a5cff'], img: 'assets/cosmetics3d/icons/wings-g3prism.png', ar: 1, glb: true },
    'wings-g3void': { b: [-9, 0, 34, 24], c: ['#5a2aa0', '#14081f'], img: 'assets/cosmetics3d/icons/wings-g3void.png', ar: 1, glb: true },
    'emote-wave': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-wave.png', ar: 1, glb: true },
    'emote-clap': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-clap.png', ar: 1, glb: true },
    'emote-cheer': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-cheer.png', ar: 1, glb: true },
    'emote-dance': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-dance.png', ar: 1, glb: true },
    'emote-dab': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-dab.png', ar: 1, glb: true },
    'emote-facepalm': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-facepalm.png', ar: 1, glb: true },
    'emote-salute': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-salute.png', ar: 1, glb: true },
    'emote-shrug': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-shrug.png', ar: 1, glb: true },
    'emote-point': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-point.png', ar: 1, glb: true },
    'emote-floss': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-floss.png', ar: 1, glb: true },
    'emote-highfive': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-highfive.png', ar: 1, glb: true },
    'emote-duet': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-duet.png', ar: 1, glb: true },
    'emote-heart': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-heart.png', ar: 1, glb: true },
    'emote-jump': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-jump.png', ar: 1, glb: true },
    'emote-run': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-run.png', ar: 1, glb: true },
    'emote-robot': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-robot.png', ar: 1, glb: true },
    'emote-think': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-think.png', ar: 1, glb: true },
    'emote-flex': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-flex.png', ar: 1, glb: true },
    'emote-jacks': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-jacks.png', ar: 1, glb: true },
    'emote-guitar': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-guitar.png', ar: 1, glb: true },
    'emote-bow': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-bow.png', ar: 1, glb: true },
    'emote-fistbump': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-fistbump.png', ar: 1, glb: true },
    'emote-sit': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-sit.png', ar: 1, glb: true },
    'emote-lie': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-lie.png', ar: 1, glb: true },
    'emote-hand': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-hand.png', ar: 1, glb: true },
    'emote-carry': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-carry.png', ar: 1, glb: true },
    'emote-piggy': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-piggy.png', ar: 1, glb: true },
    'emote-snowball': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-snowball.png', ar: 1, glb: true },
    'emote-flowers': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-flowers.png', ar: 1, glb: true },
    'emote-splash': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-splash.png', ar: 1, glb: true },
    'emote-leaves': { b: [0, 0, 16, 16], c: ['#ff8ad8', '#2a1030'], img: 'assets/cosmetics3d/icons/emote-leaves.png', ar: 1, glb: true },
    'trail-stars': { b: [0, 0, 16, 16], c: ['#ffe08a', '#2a2040'], img: 'assets/cosmetics3d/icons/trail-stars.png', ar: 1, glb: true },
    'trail-clouds': { b: [0, 0, 16, 16], c: ['#ffe08a', '#2a2040'], img: 'assets/cosmetics3d/icons/trail-clouds.png', ar: 1, glb: true },
    'trail-gold': { b: [0, 0, 16, 16], c: ['#ffe08a', '#2a2040'], img: 'assets/cosmetics3d/icons/trail-gold.png', ar: 1, glb: true },
    'trail-hearts': { b: [0, 0, 16, 16], c: ['#ffe08a', '#2a2040'], img: 'assets/cosmetics3d/icons/trail-hearts.png', ar: 1, glb: true },
    'trail-notes': { b: [0, 0, 16, 16], c: ['#ffe08a', '#2a2040'], img: 'assets/cosmetics3d/icons/trail-notes.png', ar: 1, glb: true },
    'winfx-firework': { b: [0, 0, 16, 16], c: ['#ffe08a', '#2a2040'], img: 'assets/cosmetics3d/icons/winfx-firework.png', ar: 1, glb: true },
    'winfx-cloud': { b: [0, 0, 16, 16], c: ['#ffe08a', '#2a2040'], img: 'assets/cosmetics3d/icons/winfx-cloud.png', ar: 1, glb: true },
    'foot-prints': { b: [0, 0, 16, 16], c: ['#ffe08a', '#2a2040'], img: 'assets/cosmetics3d/icons/foot-prints.png', ar: 1, glb: true },
    'trail-runes': { b: [0, 0, 16, 16], c: ['#ffe08a', '#2a2040'], img: 'assets/cosmetics3d/icons/trail-runes.png', ar: 1, glb: true },
    'trail-soul': { b: [0, 0, 16, 16], c: ['#ffe08a', '#2a2040'], img: 'assets/cosmetics3d/icons/trail-soul.png', ar: 1, glb: true },
    'trail-cherry': { b: [0, 0, 16, 16], c: ['#ffe08a', '#2a2040'], img: 'assets/cosmetics3d/icons/trail-cherry.png', ar: 1, glb: true },
    'trail-snow': { b: [0, 0, 16, 16], c: ['#ffe08a', '#2a2040'], img: 'assets/cosmetics3d/icons/trail-snow.png', ar: 1, glb: true },
    'pet-chameleon': { b: [0, 0, 16, 16], c: ['#7fd0ff', '#132040'], img: 'assets/cosmetics3d/icons/pet-chameleon.png', ar: 1, glb: true },
    'pet-devil': { b: [0, 0, 16, 16], c: ['#7fd0ff', '#132040'], img: 'assets/cosmetics3d/icons/pet-devil.png', ar: 1, glb: true },
    'pet-cat': { b: [0, 0, 16, 16], c: ['#7fd0ff', '#132040'], img: 'assets/cosmetics3d/icons/pet-cat.png', ar: 1, glb: true },
    'pet-fox': { b: [0, 0, 16, 16], c: ['#7fd0ff', '#132040'], img: 'assets/cosmetics3d/icons/pet-fox.png', ar: 1, glb: true },
    'pet-owl': { b: [0, 0, 16, 16], c: ['#7fd0ff', '#132040'], img: 'assets/cosmetics3d/icons/pet-owl.png', ar: 1, glb: true },
    'pet-penguin': { b: [0, 0, 16, 16], c: ['#7fd0ff', '#132040'], img: 'assets/cosmetics3d/icons/pet-penguin.png', ar: 1, glb: true },
    'pet-whale': { b: [0, 0, 16, 16], c: ['#7fd0ff', '#132040'], img: 'assets/cosmetics3d/icons/pet-whale.png', ar: 1, glb: true },
    'pet-rabbit': { b: [0, 0, 16, 16], c: ['#7fd0ff', '#132040'], img: 'assets/cosmetics3d/icons/pet-rabbit.png', ar: 1, glb: true },
    'pet-bee': { b: [0, 0, 16, 16], c: ['#7fd0ff', '#132040'], img: 'assets/cosmetics3d/icons/pet-bee.png', ar: 1, glb: true },
    'pet-ghost': { b: [0, 0, 16, 16], c: ['#7fd0ff', '#132040'], img: 'assets/cosmetics3d/icons/pet-ghost.png', ar: 1, glb: true },
    'pet-dragon': { b: [0, 0, 16, 16], c: ['#7fd0ff', '#132040'], img: 'assets/cosmetics3d/icons/pet-dragon.png', ar: 1, glb: true },
    'pet-minime': { b: [0, 0, 16, 16], c: ['#7fd0ff', '#132040'], img: 'assets/cosmetics3d/icons/pet-minime.png', ar: 1, glb: true },
    'pet-owdog': { b: [0, 0, 16, 16], c: ['#7fd0ff', '#132040'], img: 'assets/cosmetics3d/icons/pet-owdog.png', ar: 1, glb: true },
    'cape-g7glitch': { b: [0, 8, 16, 24], c: ['#7fd0ff', '#132040'], img: 'assets/cosmetics3d/icons/cape-g7glitch.png', ar: 1, glb: true },
    'cape-g7storm': { b: [0, 8, 16, 24], c: ['#7fd0ff', '#132040'], img: 'assets/cosmetics3d/icons/cape-g7storm.png', ar: 1, glb: true },
    'cape-g7frost': { b: [0, 8, 16, 24], c: ['#7fd0ff', '#132040'], img: 'assets/cosmetics3d/icons/cape-g7frost.png', ar: 1, glb: true },
    'cape-g7comic': { b: [0, 8, 16, 24], c: ['#7fd0ff', '#132040'], img: 'assets/cosmetics3d/icons/cape-g7comic.png', ar: 1, glb: true },
    'wings-g7comic': { b: [-9, 0, 34, 24], c: ['#7fd0ff', '#132040'], img: 'assets/cosmetics3d/icons/wings-g7comic.png', ar: 1, glb: true },
    'hat-g7comic': { b: [0, -12, 16, 14], c: ['#7fd0ff', '#132040'], img: 'assets/cosmetics3d/icons/hat-g7comic.png', ar: 1, glb: true },
    'wings-g7azure': { b: [-9, 0, 34, 24], c: ['#2a7bff', '#0a1430'], img: 'assets/cosmetics3d/icons/wings-g7azure.png', ar: 1, glb: true },
    'wings-g4abyss': { b: [-9, 0, 34, 24], c: ['#2a2233', '#9b5cff'], img: 'assets/cosmetics3d/icons/wings-g4abyss.png', ar: 1, glb: true },
    'wings-g4frost': { b: [-9, 0, 34, 24], c: ['#7ff0ff', '#0b3a55'], img: 'assets/cosmetics3d/icons/wings-g4frost.png', ar: 1, glb: true },
    'wings-g4amethyst': { b: [-9, 0, 34, 24], c: ['#c084fc', '#2e0854'], img: 'assets/cosmetics3d/icons/wings-g4amethyst.png', ar: 1, glb: true },
    'wings-g4mono': { b: [-9, 0, 34, 24], c: ['#e8e8ee', '#0d0d0f'], img: 'assets/cosmetics3d/icons/wings-g4mono.png', ar: 1, glb: true },
    'wings-g4venom': { b: [-9, 0, 34, 24], c: ['#39ff6a', '#050806'], img: 'assets/cosmetics3d/icons/wings-g4venom.png', ar: 1, glb: true },
    'cape-g4viper': { b: [0, 8, 16, 24], c: ['#1e90ff', '#05070f'], img: 'assets/cosmetics3d/icons/cape-g4viper.png', ar: 1, glb: true },
    'cape-g4vortex': { b: [0, 8, 16, 24], c: ['#c026d3', '#12041f'], img: 'assets/cosmetics3d/icons/cape-g4vortex.png', ar: 1, glb: true },
    'cape-g4glitch': { b: [0, 8, 16, 24], c: ['#e5e5e5', '#050505'], img: 'assets/cosmetics3d/icons/cape-g4glitch.png', ar: 1, glb: true },
    'cape-g4crest': { b: [0, 8, 16, 24], c: ['#2997ff', '#050b1c'], img: 'assets/cosmetics3d/icons/cape-g4crest.png', ar: 1, glb: true },
    'cape-g4drip': { b: [0, 8, 16, 24], c: ['#39ff14', '#030503'], img: 'assets/cosmetics3d/icons/cape-g4drip.png', ar: 1, glb: true },
    'wings-g5seraph': { b: [-9, 0, 34, 24], c: ['#fffaf0', '#d9a63a'], img: 'assets/cosmetics3d/icons/wings-g5seraph.png', ar: 1, glb: true },
    'wings-g5butterfly': { b: [-9, 0, 34, 24], c: ['#c084fc', '#2b0f6b'], img: 'assets/cosmetics3d/icons/wings-g5butterfly.png', ar: 1, glb: true },
    'wings-g5wyvern': { b: [-9, 0, 34, 24], c: ['#ff5a36', '#6b0a0e'], img: 'assets/cosmetics3d/icons/wings-g5wyvern.png', ar: 1, glb: true },
    'wings-g5mecha': { b: [-9, 0, 34, 24], c: ['#22d3ee', '#2a2f38'], img: 'assets/cosmetics3d/icons/wings-g5mecha.png', ar: 1, glb: true },
    'wings-g5dragonfly': { b: [-9, 0, 34, 24], c: ['#a5f3fc', '#7c3aed'], img: 'assets/cosmetics3d/icons/wings-g5dragonfly.png', ar: 1, glb: true },
    'wings-g5phoenix': { b: [-9, 0, 34, 24], c: ['#ffd23f', '#e3361b'], img: 'assets/cosmetics3d/icons/wings-g5phoenix.png', ar: 1, glb: true },
    'wings-g5volt': { b: [-9, 0, 34, 24], c: ['#60a5fa', '#fde047'], img: 'assets/cosmetics3d/icons/wings-g5volt.png', ar: 1, glb: true },
    'wings-g5leaf': { b: [-9, 0, 34, 24], c: ['#f59e0b', '#b91c1c'], img: 'assets/cosmetics3d/icons/wings-g5leaf.png', ar: 1, glb: true },
    'wings-g5bone': { b: [-9, 0, 34, 24], c: ['#e8e1cf', '#4ade80'], img: 'assets/cosmetics3d/icons/wings-g5bone.png', ar: 1, glb: true },
    'wings-g5pixel': { b: [-9, 0, 34, 24], c: ['#22c55e', '#ec4899'], img: 'assets/cosmetics3d/icons/wings-g5pixel.png', ar: 1, glb: true },
    'cape-g5galaxy': { b: [0, 8, 16, 24], c: ['#8b5cf6', '#05061a'], img: 'assets/cosmetics3d/icons/cape-g5galaxy.png', ar: 1, glb: true },
    'cape-g5sakura': { b: [0, 8, 16, 24], c: ['#f9a8d4', '#120d2a'], img: 'assets/cosmetics3d/icons/cape-g5sakura.png', ar: 1, glb: true },
    'cape-g5magma': { b: [0, 8, 16, 24], c: ['#f97316', '#0c0a09'], img: 'assets/cosmetics3d/icons/cape-g5magma.png', ar: 1, glb: true },
    'cape-g5wave': { b: [0, 8, 16, 24], c: ['#1d4e89', '#f5ecd7'], img: 'assets/cosmetics3d/icons/cape-g5wave.png', ar: 1, glb: true },
    'cape-g5racing': { b: [0, 8, 16, 24], c: ['#f43f5e', '#111827'], img: 'assets/cosmetics3d/icons/cape-g5racing.png', ar: 1, glb: true },
    'cape-g5aurora': { b: [0, 8, 16, 24], c: ['#34d399', '#020617'], img: 'assets/cosmetics3d/icons/cape-g5aurora.png', ar: 1, glb: true },
    'cape-g5circuit': { b: [0, 8, 16, 24], c: ['#22c55e', '#03140b'], img: 'assets/cosmetics3d/icons/cape-g5circuit.png', ar: 1, glb: true },
    'cape-g5royal': { b: [0, 8, 16, 24], c: ['#eab308', '#450a0a'], img: 'assets/cosmetics3d/icons/cape-g5royal.png', ar: 1, glb: true },
    'cape-g5synth': { b: [0, 8, 16, 24], c: ['#e879f9', '#0b0118'], img: 'assets/cosmetics3d/icons/cape-g5synth.png', ar: 1, glb: true },
    'cape-g5rift': { b: [0, 8, 16, 24], c: ['#a855f7', '#020005'], img: 'assets/cosmetics3d/icons/cape-g5rift.png', ar: 1, glb: true },
    'cape-g5aurorafx': { b: [0, 8, 16, 24], c: ['#34d399', '#020617'], img: 'assets/cosmetics3d/icons/cape-g5aurorafx.png', ar: 1, glb: true },
    'cape-g5warp': { b: [0, 8, 16, 24], c: ['#3b82f6', '#02030c'], img: 'assets/cosmetics3d/icons/cape-g5warp.png', ar: 1, glb: true },
    'cape-g6pulse': { b: [0, 8, 16, 24], c: ['#2997ff', '#060d1f'], img: 'assets/cosmetics3d/icons/cape-g6pulse.png', ar: 1, glb: true },
    'cape-g6gradient': { b: [0, 8, 16, 24], c: ['#9333ea', '#1e3a8a'], img: 'assets/cosmetics3d/icons/cape-g6gradient.png', ar: 1, glb: true },
    'cape-g6silk': { b: [0, 8, 16, 24], c: ['#f5f5f7', '#080808'], img: 'assets/cosmetics3d/icons/cape-g6silk.png', ar: 1, glb: true },
    'cape-g6orbit': { b: [0, 8, 16, 24], c: ['#60a5fa', '#060606'], img: 'assets/cosmetics3d/icons/cape-g6orbit.png', ar: 1, glb: true },
    'cape-g6scan': { b: [0, 8, 16, 24], c: ['#a855f7', '#05050a'], img: 'assets/cosmetics3d/icons/cape-g6scan.png', ar: 1, glb: true },
    'cape-g6rain': { b: [0, 8, 16, 24], c: ['#60a5fa', '#0b1020'], img: 'assets/cosmetics3d/icons/cape-g6rain.png', ar: 1, glb: true },
    'cape-g6fire': { b: [0, 8, 16, 24], c: ['#f97316', '#0a0505'], img: 'assets/cosmetics3d/icons/cape-g6fire.png', ar: 1, glb: true },
    'cape-g6ocean': { b: [0, 8, 16, 24], c: ['#7dd3fc', '#020617'], img: 'assets/cosmetics3d/icons/cape-g6ocean.png', ar: 1, glb: true },
    'cape-g6code': { b: [0, 8, 16, 24], c: ['#22c55e', '#020202'], img: 'assets/cosmetics3d/icons/cape-g6code.png', ar: 1, glb: true },
    'cape-g6galaxy': { b: [0, 8, 16, 24], c: ['#8b5cf6', '#02030c'], img: 'assets/cosmetics3d/icons/cape-g6galaxy.png', ar: 1, glb: true },
    'wings-pgcrystal': { b: [-9, 0, 34, 24], c: ['#ffd24a', '#3a2a06'], img: 'assets/cosmetics3d/icons/wings-pgcrystal.png', ar: 1, glb: true },
    'wings-pgfiligree': { b: [-9, 0, 34, 24], c: ['#ffd24a', '#3a2a06'], img: 'assets/cosmetics3d/icons/wings-pgfiligree.png', ar: 1, glb: true },
    'wings-pgdragon': { b: [-9, 0, 34, 24], c: ['#ffd24a', '#3a2a06'], img: 'assets/cosmetics3d/icons/wings-pgdragon.png', ar: 1, glb: true },
    'wings-pgobsidian': { b: [-9, 0, 34, 24], c: ['#ffd24a', '#3a2a06'], img: 'assets/cosmetics3d/icons/wings-pgobsidian.png', ar: 1, glb: true },
    'wings-pgcloud': { b: [-9, 0, 34, 24], c: ['#ffd24a', '#3a2a06'], img: 'assets/cosmetics3d/icons/wings-pgcloud.png', ar: 1, glb: true },
    'cape-pgpulse': { b: [0, 8, 16, 24], c: ['#ffd24a', '#3a2a06'], img: 'assets/cosmetics3d/icons/cape-pgpulse.png', ar: 1, glb: true },
    'cape-pgliquid': { b: [0, 8, 16, 24], c: ['#ffd24a', '#3a2a06'], img: 'assets/cosmetics3d/icons/cape-pgliquid.png', ar: 1, glb: true },
    'cape-pgnight': { b: [0, 8, 16, 24], c: ['#ffd24a', '#3a2a06'], img: 'assets/cosmetics3d/icons/cape-pgnight.png', ar: 1, glb: true },
    'cape-pgprestige': { b: [0, 8, 16, 24], c: ['#ffd24a', '#3a2a06'], img: 'assets/cosmetics3d/icons/cape-pgprestige.png', ar: 1, glb: true },
    'cape-pgaurora': { b: [0, 8, 16, 24], c: ['#ffd24a', '#3a2a06'], img: 'assets/cosmetics3d/icons/cape-pgaurora.png', ar: 1, glb: true },
    'hat-pgcrown': { b: [0, -12, 16, 14], c: ['#ffd24a', '#3a2a06'], img: 'assets/cosmetics3d/icons/hat-pgcrown.png', ar: 1, glb: true },
    'hat-pgtophat': { b: [0, -12, 16, 14], c: ['#ffd24a', '#3a2a06'], img: 'assets/cosmetics3d/icons/hat-pgtophat.png', ar: 1, glb: true },
    'hat-pghalo': { b: [0, -12, 16, 14], c: ['#ffd24a', '#3a2a06'], img: 'assets/cosmetics3d/icons/hat-pghalo.png', ar: 1, glb: true },
    'hat-pglaurel': { b: [0, -12, 16, 14], c: ['#ffd24a', '#3a2a06'], img: 'assets/cosmetics3d/icons/hat-pglaurel.png', ar: 1, glb: true },
    'hat-pgpuff': { b: [0, -12, 16, 14], c: ['#ffd24a', '#3a2a06'], img: 'assets/cosmetics3d/icons/hat-pgpuff.png', ar: 1, glb: true },
    'wings-owcrimson': { b: [-9, 0, 34, 24], c: ['#ff3b5c', '#1a0610'], img: 'assets/cosmetics3d/icons/wings-owcrimson.png', ar: 1, glb: true },
    'wings-owphoenix': { b: [-9, 0, 34, 24], c: ['#ff3b5c', '#1a0610'], img: 'assets/cosmetics3d/icons/wings-owphoenix.png', ar: 1, glb: true },
    'wings-owprism': { b: [-9, 0, 34, 24], c: ['#ff3b5c', '#1a0610'], img: 'assets/cosmetics3d/icons/wings-owprism.png', ar: 1, glb: true },
    'wings-owstorm': { b: [-9, 0, 34, 24], c: ['#ff3b5c', '#1a0610'], img: 'assets/cosmetics3d/icons/wings-owstorm.png', ar: 1, glb: true },
    'wings-owvoid': { b: [-9, 0, 34, 24], c: ['#ff3b5c', '#1a0610'], img: 'assets/cosmetics3d/icons/wings-owvoid.png', ar: 1, glb: true },
    'cape-owthrone': { b: [0, 8, 16, 24], c: ['#ff3b5c', '#1a0610'], img: 'assets/cosmetics3d/icons/cape-owthrone.png', ar: 1, glb: true },
    'cape-owblackhole': { b: [0, 8, 16, 24], c: ['#ff3b5c', '#1a0610'], img: 'assets/cosmetics3d/icons/cape-owblackhole.png', ar: 1, glb: true },
    'cape-owsigil': { b: [0, 8, 16, 24], c: ['#ff3b5c', '#1a0610'], img: 'assets/cosmetics3d/icons/cape-owsigil.png', ar: 1, glb: true },
    'cape-owprism': { b: [0, 8, 16, 24], c: ['#ff3b5c', '#1a0610'], img: 'assets/cosmetics3d/icons/cape-owprism.png', ar: 1, glb: true },
    'cape-owstorm': { b: [0, 8, 16, 24], c: ['#ff3b5c', '#1a0610'], img: 'assets/cosmetics3d/icons/cape-owstorm.png', ar: 1, glb: true },
    'hat-owcrown': { b: [0, -12, 16, 14], c: ['#ff3b5c', '#1a0610'], img: 'assets/cosmetics3d/icons/hat-owcrown.png', ar: 1, glb: true },
    'hat-owinferno': { b: [0, -12, 16, 14], c: ['#ff3b5c', '#1a0610'], img: 'assets/cosmetics3d/icons/hat-owinferno.png', ar: 1, glb: true },
    'hat-owhorns': { b: [0, -12, 16, 14], c: ['#ff3b5c', '#1a0610'], img: 'assets/cosmetics3d/icons/hat-owhorns.png', ar: 1, glb: true },
    'hat-owarcane': { b: [0, -12, 16, 14], c: ['#ff3b5c', '#1a0610'], img: 'assets/cosmetics3d/icons/hat-owarcane.png', ar: 1, glb: true },
    'hat-owcrystal': { b: [0, -12, 16, 14], c: ['#ff3b5c', '#1a0610'], img: 'assets/cosmetics3d/icons/hat-owcrystal.png', ar: 1, glb: true },
    'hat-adhalo': { b: [0, -12, 16, 14], c: ['#ff3b5c', '#1a0610'], img: 'assets/cosmetics3d/icons/hat-adhalo.png', ar: 1, glb: true },
    'hat-crown': { b: [3, -6, 10, 6], c: ['#ffd24a', '#e23b3b'], img: 'assets/cosmetics3d/icons/hat-crown.png', ar: 1, glb: true }, 'hat-halo': { b: [3, -9, 10, 5], c: ['#fff7b0', '#ffd24a'], img: 'assets/cosmetics3d/icons/hat-halo.png', ar: 1, glb: true }, 'hat-haloblack': { b: [3, -9, 10, 5], c: ['#7c5cff', '#0b0b12'], img: 'assets/cosmetics3d/icons/hat-haloblack.png', ar: 1, glb: true }
  };
  const lt = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = c => Math.round(c + (255 - c) * k); return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(f).map(x => x.toString(16).padStart(2, '0')).join(''); };
  const grad = (ctx, x0, y0, x1, y1, c) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, c[0]); g.addColorStop(1, c[1]); return g; };
  const outline = ctx => { ctx.lineWidth = 0.5; ctx.strokeStyle = 'rgba(20,30,60,.55)'; ctx.stroke(); };
  function drawItem(ctx, id) {
    const c = ITEMS[id].c; ctx.save();
    if (id.startsWith('cape')) {
      ctx.beginPath(); ctx.moveTo(3, 9); ctx.lineTo(13, 9); ctx.lineTo(15.5, 31); ctx.lineTo(0.5, 31); ctx.closePath(); ctx.fillStyle = grad(ctx, 0, 9, 0, 31, c); ctx.fill(); outline(ctx);
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      if (id === 'cape-galaxy') { ctx.fillStyle = '#fff'; [[4, 12], [10, 14], [7, 18], [12, 22], [5, 25], [9, 28], [3, 20]].forEach(([x, y]) => ctx.fillRect(x, y, .9, .9)); }
      else if (id === 'cape-cloud') { [[6, 15, 2], [8.2, 14.2, 2.6], [10.4, 15, 2], [8, 16, 3]].forEach(([x, y, r]) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }); }
      else for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(2 + i * 3.4, 10); ctx.lineTo(4.4 + i * 3.4, 10); ctx.lineTo(3 + i * 3.8 - 2, 31); ctx.lineTo(1 + i * 3.8 - 2, 31); ctx.fill(); }
    } else if (id.startsWith('wings')) {
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
        ctx.save(); ctx.translate(s < 0 ? 4 : 12, 11); ctx.scale(s, 1); ctx.rotate((-72 + i * 30) * Math.PI / 180); const len = 15 - i * 1.6;
        ctx.beginPath(); ctx.ellipse(len / 2 + 1, 0, len / 2, 2.7, 0, 0, 7); ctx.fillStyle = grad(ctx, 0, 0, len, 0, c); if (id === 'wings-neon' || id === 'wings-fire' || id === 'wings-crystal' || id === 'wings-shadow') { ctx.shadowColor = c[0]; ctx.shadowBlur = 4; } ctx.fill(); ctx.shadowBlur = 0; outline(ctx); ctx.restore();
      }
    } else if (id.startsWith('shield')) {
      ctx.beginPath(); ctx.moveTo(-5.5, 12); ctx.lineTo(2.5, 12); ctx.lineTo(2.5, 19); ctx.quadraticCurveTo(2.5, 24, -1.5, 26.5); ctx.quadraticCurveTo(-5.5, 24, -5.5, 19); ctx.closePath();
      ctx.fillStyle = grad(ctx, -5, 12, 2, 26, c); ctx.fill(); outline(ctx); ctx.fillStyle = 'rgba(255,255,255,.85)';
      if (id === 'shield-cloud') [[-3, 19, 1.5], [-1.5, 18, 2], [0, 19, 1.5], [-1.5, 19.6, 2.4]].forEach(([x, y, r]) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); });
      else if (id === 'shield-sun') { ctx.beginPath(); ctx.arc(-1.5, 18.5, 2.2, 0, 7); ctx.fill(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.fillRect(-1.5 + Math.cos(a) * 3.4 - .4, 18.5 + Math.sin(a) * 3.4 - .4, .8, .8); } }
      else { ctx.fillStyle = c[2] || '#ffd24a'; ctx.beginPath(); ctx.arc(-1.5, 18.5, 2.2, 0, 7); ctx.fill(); ctx.fillRect(-2.1, 14.5, 1.2, 1.6); ctx.fillRect(-2.1, 21, 1.2, 1.6); }
    } else if (id === 'hat-crown') {
      ctx.fillStyle = grad(ctx, 0, -6, 0, 0, c); ctx.beginPath(); ctx.moveTo(3.5, 0); ctx.lineTo(3.5, -5); ctx.lineTo(6, -2.6); ctx.lineTo(8, -5.6); ctx.lineTo(10, -2.6); ctx.lineTo(12.5, -5); ctx.lineTo(12.5, 0); ctx.closePath(); ctx.fill(); outline(ctx);
      ctx.fillStyle = '#e23b3b'; [[5, -1.4], [8, -1.4], [11, -1.4]].forEach(([x, y]) => ctx.fillRect(x - .5, y, 1, 1));
    } else if (id === 'hat-halo' || id === 'hat-haloblack') {
      ctx.strokeStyle = c[1]; ctx.lineWidth = 1.1; ctx.shadowColor = c[0]; ctx.shadowBlur = 4; ctx.beginPath(); ctx.ellipse(8, -5, 5, 1.4, 0, 0, 7); ctx.stroke(); ctx.shadowBlur = 0;
    } else if (id === 'hat-top' || id === 'hat-gold' || id === 'hat-zzb') {
      ctx.fillStyle = c[0]; ctx.fillRect(4.5, -7, 7, 7); ctx.fillRect(2.5, -1, 11, 1.6); ctx.fillStyle = c[1]; ctx.fillRect(4.5, -2.6, 7, 1.6);
      ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = .4; ctx.strokeRect(4.5, -7, 7, 7);
    } else {
      ctx.beginPath(); ctx.ellipse(8, 0, 7.2, 1.5, 0, 0, 7); ctx.fillStyle = ITEMS[id].brim || c[0]; ctx.fill(); outline(ctx);
      ctx.beginPath(); ctx.moveTo(4.2, -.3); ctx.quadraticCurveTo(7, -4, 10, -10); ctx.quadraticCurveTo(11, -4, 11.8, -.3); ctx.closePath(); ctx.fillStyle = grad(ctx, 0, -10, 0, 0, [lt(c[0], .35), c[0]]); ctx.fill(); outline(ctx);
      ctx.fillStyle = c[1]; [[7, -3], [9, -5.5], [8.8, -1.8]].forEach(([x, y]) => ctx.fillRect(x, y, .9, .9)); ctx.fillRect(4.4, -1.6, 7.4, 1);
    }
    ctx.restore();
  }
  function paintPreview(cv, equip) {
    const s = cv.width / 32, ctx = cv.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.imageSmoothingEnabled = false;
    ctx.setTransform(s, 0, 0, s, 8 * s, 12 * s); const sk = (skins || []).find(x => x.id === sel) || (skins || [])[0];
    if (equip.cape) drawItem(ctx, equip.cape); if (equip.wings) drawItem(ctx, equip.wings);
    avatar(ctx, sk && load(sk.data), sk && sk.model === 'slim');
    if (equip.hat) drawItem(ctx, equip.hat); if (equip.shield) drawItem(ctx, equip.shield);
  }
  function paintIcon(cv, id) {
    const ctx = cv.getContext('2d'), [bx, by, bw, bh] = ITEMS[id].b, s = Math.min(cv.width / bw, cv.height / bh) * .9;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.setTransform(s, 0, 0, s, (cv.width - bw * s) / 2 - bx * s, (cv.height - bh * s) / 2 - by * s); drawItem(ctx, id);
  }
  function capeCv(id) { // 64×32-Umhang-Textur
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 32; const x = cv.getContext('2d'), c = ITEMS[id].c;
    x.fillStyle = grad(x, 0, 0, 0, 17, c); x.fillRect(0, 0, 22, 17); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(12, 1, 10, 16);
    x.fillStyle = 'rgba(255,255,255,.4)';
    if (id === 'cape-galaxy') [[2, 3], [5, 6], [8, 2], [3, 9], [7, 11], [9, 14], [2, 14], [5, 15]].forEach(([a, b]) => x.fillRect(a, b, 1, 1)); else if (id === 'cape-cloud') [[4, 5, 2], [6, 4.4, 2.4], [8, 5, 2], [6, 6, 2.6]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a + 0, b + 0, r, 0, 7); x.fill(); }); else for (let i = 0; i < 5; i++) x.fillRect(1 + i * 2, 1, 1, 16);
    x.strokeStyle = 'rgba(0,0,0,.35)'; x.strokeRect(1.5, 1.5, 9, 15); return cv;
  }
  const capeTex = id => capeCv(id).toDataURL('image/png');
  async function capeTexHi(id) { // Bild-Umhänge: 256×128 (4× Auflösung), das Bild liegt auf der Außenseite (1,1,10,16)
    const I = ITEMS[id]; if (!I.img) return capeTex(id);
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = I.img; });
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = I.c[1]; g.fillRect(0, 0, 88, 68);
    g.drawImage(im, 4, 4, 40, 64); g.save(); g.translate(88, 0); g.scale(-1, 1); g.drawImage(im, 4, 4, 40, 64); g.restore();
    return cv.toDataURL('image/png');
  }
  // ---------- 3D-Vorschau (CSS-3D, ohne Bibliothek): Skin + Umhang + Flügel + Hut + Schild ----------
  const S3 = 8; let ang3 = 28, drag3 = false, raf3 = 0;
  const texC = new Map(); // Texturen nur einmal erzeugen (toDataURL ist teuer und lief bei jedem Neuzeichnen)
  const imgId = new WeakMap(); let imgN = 0;
  const tex = (im, x, y, w, h) => { let id = imgId.get(im); if (!id) { id = ++imgN; imgId.set(im, id); } const k = id + ':' + (im.src ? im.src.length : 0) + ':' + x + ',' + y + ',' + w + ',' + h; let v = texC.get(k); if (v) return v; const c = document.createElement('canvas'); c.width = w; c.height = h; try { c.getContext('2d').drawImage(im, x, y, w, h, 0, 0, w, h); } catch {} v = c.toDataURL(); if (texC.size > 400) texC.clear(); texC.set(k, v); return v; };
  function box3(w, h, d, cx, cy, cz, faces) {
    const el = document.createElement('div'); el.className = 'b3'; el.style.transform = `translate3d(${cx * S3}px,${(cy - 16) * S3}px,${cz * S3}px)`;
    const mk = (n, fw, fh, tf) => { const f = document.createElement('i'); f.className = 'f3 ' + n; f.style.cssText = `width:${fw * S3}px;height:${fh * S3}px;margin:${-fh * S3 / 2}px 0 0 ${-fw * S3 / 2}px;transform:${tf}`; const v = faces[n]; if (v) { if (v.startsWith('data:')) f.style.backgroundImage = `url(${v})`; else if (v.startsWith('img:')) { const [u, r] = v.slice(4).split('@'); f.style.backgroundImage = `url(${u})`; f.style.imageRendering = 'auto'; if (r) { const [x, y, w, h] = r.split(',').map(Number); f.style.backgroundSize = `${100 / w}% ${100 / h}%`; f.style.backgroundPosition = `${w >= 1 ? 0 : x / (1 - w) * 100}% ${h >= 1 ? 0 : y / (1 - h) * 100}%`; } } else f.style.background = v; } el.appendChild(f); };
    mk('front', w, h, `translateZ(${d * S3 / 2}px)`); mk('back', w, h, `rotateY(180deg) translateZ(${d * S3 / 2}px)`); mk('right', d, h, `rotateY(-90deg) translateZ(${w * S3 / 2}px)`);
    mk('left', d, h, `rotateY(90deg) translateZ(${w * S3 / 2}px)`); mk('top', w, d, `rotateX(90deg) translateZ(${h * S3 / 2}px)`); mk('bottom', w, d, `rotateX(-90deg) translateZ(${h * S3 / 2}px)`);
    return el;
  }
  const solid = c => ({ front: c, back: c, left: c, right: c, top: c, bottom: c });
  function skinBox(im, u, v, w, h, d, cx, cy, cz, grow = 0) {
    const f = im ? { top: tex(im, u + d, v, w, d), bottom: tex(im, u + d + w, v, w, d), right: tex(im, u, v + d, d, h), front: tex(im, u + d, v + d, w, h), left: tex(im, u + d + w, v + d, d, h), back: tex(im, u + 2 * d + w, v + d, w, h) } : solid('#8fb8e8');
    return box3(w + grow, h + grow, d + grow, cx, cy, cz, f);
  }
  function steve() { // Standard-Figur (nicht blau), falls noch kein Skin geladen ist
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d'), R = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    R('#b98862', 8, 8, 8, 8); R('#4b2f1c', 8, 8, 8, 2); R('#4b2f1c', 8, 10, 1, 2); R('#4b2f1c', 15, 10, 1, 2); R('#fff', 9, 12, 2, 1); R('#fff', 13, 12, 2, 1); R('#5b3dd1', 10, 12, 1, 1); R('#5b3dd1', 13, 12, 1, 1); R('#7a4a2e', 11, 14, 2, 1);
    R('#4b2f1c', 0, 8, 8, 8); R('#4b2f1c', 16, 8, 8, 8); R('#4b2f1c', 24, 8, 8, 8); R('#4b2f1c', 8, 0, 8, 8); R('#4b2f1c', 16, 0, 8, 8);
    R('#00a8a8', 20, 20, 8, 12); R('#00a8a8', 16, 20, 4, 12); R('#00a8a8', 28, 20, 4, 12); R('#00a8a8', 32, 20, 8, 12);
    R('#b98862', 44, 20, 4, 12); R('#b98862', 40, 20, 4, 12); R('#b98862', 48, 20, 4, 12); R('#b98862', 52, 20, 4, 12); R('#00a8a8', 44, 20, 4, 4);
    R('#3d3a8c', 4, 20, 4, 12); R('#3d3a8c', 0, 20, 4, 12); R('#3d3a8c', 8, 20, 4, 12); R('#3d3a8c', 12, 20, 4, 12);
    R('#b98862', 36, 52, 4, 12); R('#00a8a8', 36, 52, 4, 4); R('#3d3a8c', 20, 52, 4, 12); R('#b98862', 32, 52, 4, 12); R('#b98862', 40, 52, 4, 12); R('#b98862', 44, 52, 4, 12);
    R('#3d3a8c', 16, 52, 4, 12); R('#3d3a8c', 24, 52, 4, 12); R('#3d3a8c', 28, 52, 4, 12); R('#00a8a8', 16, 52, 0, 0);
    return c;
  }
  function itemCanvas(id, x0, y0, w, h, k) { const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); drawItem(g, id); return c.toDataURL(); }
  function paint3d(equip, hostSel) {
    if (!hostSel) try { fxOverlay(equip); } catch {}
    if (!hostSel) try { petEmoBar(equip); } catch {}
    const host = $(hostSel || '#shop3d'); if (!host) return; host.innerHTML = ''; const rig = document.createElement('div'); rig.className = 'rig3'; host.appendChild(rig);
    const sk = (skins || []).find(x => x.id === sel) || (skins || [])[0], im0 = sk && load(sk.data), ok = im0 && im0.complete && im0.naturalWidth, im = ok ? im0 : steve(), tall = ok ? im0.naturalHeight >= 64 : true, slim = sk && sk.model === 'slim', aw = slim ? 3 : 4;
    if (window.Glb3d && Glb3d.usesGlb(equip)) { Glb3d.mount(host, { equip, extra: glbExtra, skin: ok ? im0 : null, slim, angle: hostSel === '#heroSkin' ? () => heroAng : () => ang3 }); return; } // 3D-Modelle (.glb) brauchen echtes 3D (three.js)
    const add = e => rig.appendChild(e);
    add(skinBox(im, 0, 0, 8, 8, 8, 0, 4, 0)); add(skinBox(im, 16, 16, 8, 12, 4, 0, 14, 0));
    add(skinBox(im, 40, 16, aw, 12, 4, -(4 + aw / 2), 14, 0)); add(skinBox(im, tall ? 32 : 40, tall ? 48 : 16, aw, 12, 4, 4 + aw / 2, 14, 0));
    add(skinBox(im, 0, 16, 4, 12, 4, -2, 26, 0)); add(skinBox(im, tall ? 16 : 0, tall ? 48 : 16, 4, 12, 4, 2, 26, 0));
    if (ok) { add(skinBox(im, 32, 0, 8, 8, 8, 0, 4, 0, 1.1));
      if (tall) { add(skinBox(im, 16, 32, 8, 12, 4, 0, 14, 0, 0.6)); add(skinBox(im, 40, 32, aw, 12, 4, -(4 + aw / 2), 14, 0, 0.6)); add(skinBox(im, 48, 48, aw, 12, 4, 4 + aw / 2, 14, 0, 0.6)); add(skinBox(im, 0, 32, 4, 12, 4, -2, 26, 0, 0.6)); add(skinBox(im, 0, 48, 4, 12, 4, 2, 26, 0, 0.6)); } }
    if (equip.cape && ITEMS[equip.cape].img) { const g = grp('translate3d(0,0,0)'); capeImg(equip.cape, g); add(g); }
    else if (equip.cape) { // Umhang hängt leicht schräg am Rücken
      const cv = capeCv(equip.cape), g = document.createElement('div'); g.className = 'b3'; g.style.transform = `translate3d(0,${(8 - 16) * S3}px,${-2.3 * S3}px) rotateX(-5deg)`;
      const b = box3(10, 16, 1, 0, 24, 0, { back: tex(cv, 1, 1, 10, 16), front: tex(cv, 12, 1, 10, 16), top: tex(cv, 1, 0, 10, 1), bottom: tex(cv, 11, 0, 10, 1), right: tex(cv, 0, 1, 1, 16), left: tex(cv, 11, 1, 1, 16) });
      b.style.transform = `translate3d(0,${8 * S3}px,0)`; g.appendChild(b); add(g);
    }
    if (equip.wings && ITEMS[equip.wings].img) { const g = grp('translate3d(0,0,0)'); wingsImg(equip.wings, g); add(g); }
    else if (equip.wings) { const g = grp(`translate3d(0,${-3 * S3}px,${-2.8 * S3}px) scale(.68)`); wings3(equip.wings, e => g.appendChild(e), 38); add(g); }
    if (false && equip.shield) { const g = grp(`translate3d(${(4 + aw / 2) * S3}px,${-3.5 * S3}px,${3.9 * S3}px) scale(${ITEMS[equip.shield].img ? .5 : .62})`); shield3(equip.shield, e => g.appendChild(e)); add(g); } // wie in Minecraft: vor dem Arm gehalten
    hat3(equip.hat, add);
    const apply = () => { rig.style.transform = `rotateX(-10deg) rotateY(${ang3}deg)`; }; apply(); host._apply = apply;
  }
  // Items ohne .glb in der three.js-Vorschau (wenn z. B. ein 3D-Umhang und ein normaler Heiligenschein zusammen angelegt sind)
  async function glbExtra(pl, eq) {
    const T = window.THREE, M = window.Glb3d.MODELS, px = v => v / 16, col = c => { const k = new T.Color(c); return k.convertSRGBToLinear ? k.convertSRGBToLinear() : k; };
    const texOf = src => { const t = new T.Texture(src); t.magFilter = T.NearestFilter; t.minFilter = T.LinearFilter; t.generateMipmaps = false; t.encoding = T.sRGBEncoding; t.needsUpdate = true; return t; };
    const imgOf = u => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; });
    const crop = (cv, x, y, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(cv, x, y, w, h, 0, 0, w, h); return c; };
    const free = k => eq[k] && ITEMS[eq[k]] && !M[eq[k]];
    if (free('hat')) { // gleiche Quader wie in der CSS-Vorschau (Kopf oben = 0, y nach unten)
      hat3(eq.hat, m => pl.head.add(m), (w, h, d, cx, cy, cz, f) => { const m = new T.Mesh(new T.BoxGeometry(px(w), px(h), px(d)), new T.MeshBasicMaterial({ color: col(f.front) })); m.position.set(px(cx), px(8 - cy), px(cz)); return m; });
    }
    if (free('cape')) {
      const I = ITEMS[eq.cape]; let outer, inner, hpx = 16;
      if (I.img) { const im = await imgOf(I.img); outer = inner = im; hpx = 10 * (I.ar || 1.6); } else { const cv = capeCv(eq.cape); outer = crop(cv, 1, 1, 10, 16); inner = crop(cv, 12, 1, 10, 16); }
      const side = new T.MeshBasicMaterial({ color: col(I.c[1]) }), mats = [side, side, side, side, new T.MeshBasicMaterial({ map: texOf(inner) }), new T.MeshBasicMaterial({ map: texOf(outer), transparent: true, alphaTest: 0.3 })];
      const g = new T.Group(), m = new T.Mesh(new T.BoxGeometry(px(10), px(hpx), px(1)), mats); m.position.set(0, -px(hpx) / 2, 0); g.add(m); g.position.set(0, 0, -px(2.6)); g.rotation.x = 0.08; pl.body.add(g);
    }
    if (free('wings')) {
      const I = ITEMS[eq.wings]; let src, W, H, cy;
      if (I.img) { src = await imgOf(I.img); W = 41.6 * (I.sc || 1); H = W * I.ar; cy = 12; }
      else { const [bx0, by0, bw, bh] = I.b, k = 8, c = document.createElement('canvas'); c.width = bw * k; c.height = bh * k; const g2 = c.getContext('2d'); g2.setTransform(k, 0, 0, k, -bx0 * k, -by0 * k); drawItem(g2, eq.wings); src = c; W = bw; H = bh; cy = by0 + bh / 2; }
      const m = new T.Mesh(new T.PlaneGeometry(px(W), px(H)), new T.MeshBasicMaterial({ map: texOf(src), side: T.DoubleSide, transparent: true, alphaTest: 0.3 })); m.position.set(0, px(8 - cy), -px(3.2)); m.rotation.y = Math.PI; pl.body.add(m);
    }
  }
  // ---------- Start-Banner: dein Skin mit Cosmetics, schaut dem Mauszeiger nach und dreht sich sonst langsam hin und her ----------
  let heroOn = true, heroAng = -18, heroTgt = -18, heroMouse = 0, heroRaf = 0, heroT = 0;
  let heroKey = 'cloudy.heroSkin'; try { if (localStorage.getItem('cloudy.ui2') === '1') { heroKey = 'cloudy.heroSkinSky'; heroOn = localStorage.getItem(heroKey) === '1'; } else heroOn = localStorage.getItem(heroKey) !== '0'; } catch {} // Project Sky: Startseite ohne Figur, per Schalter zurückholbar
  function paintHero() {
    const host = $('#heroSkin'); if (!host) return; host.style.display = heroOn ? '' : 'none'; if (!heroOn || !shop) { host.innerHTML = ''; return; }
    const heq = accOf(shop.equip); paint3d(heq, '#heroSkin'); if (window.Glb3d && Glb3d.usesGlb(heq)) { loopHero(); return; } const rig = host.firstChild; if (!rig) return; // 3D-Modelle zeichnen sich selbst (host._apply von Glb3d)
    host._apply = () => { rig.style.transform = `rotateX(-6deg) rotateY(${heroAng}deg)`; }; host._apply(); loopHero();
  }
  function loopHero() {
    cancelAnimationFrame(heroRaf); const host = $('#heroSkin'); if (!host || !heroOn || !host.offsetParent || document.hidden) return;
    const now = performance.now(); heroT = now;
    if (now - heroMouse > 2500) heroTgt = -18 + Math.sin(now / 2600) * 32; // ohne Maus: langsam umschauen
    heroRaf = requestAnimationFrame(loopHero); if (now - (loopHero.d || 0) < (perfOn ? 66 : 33)) return; loopHero.d = now; // ~30 Bilder/s reichen fuer die Figur
    heroAng += (heroTgt - heroAng) * 0.14; if (host._apply) host._apply();
  }
  document.addEventListener('pointermove', e => { const w = window.innerWidth || 1; heroTgt = -18 + Math.max(-1, Math.min(1, (e.clientX / w - 0.62) * 2.2)) * 55; heroMouse = performance.now(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loopHero(); });
  window.paintHero = paintHero; window.restartHero = loopHero;
  setTimeout(() => { const cb = $('#heroSkinOn'); if (cb) { cb.checked = heroOn; cb.onchange = () => { heroOn = cb.checked; try { localStorage.setItem(heroKey, heroOn ? '1' : '0'); } catch {} paintHero(); }; } }, 0);
  function hat3(H, add, bx = box3) {
    const hc = H && ITEMS[H] && ITEMS[H].c;
    if (H === 'hat-top' || H === 'hat-gold' || H === 'hat-zzb') { add(bx(7, 7, 7, 0, -3.9, 0, solid(hc[0]))); add(bx(7.2, 1.6, 7.2, 0, -2.4, 0, solid(hc[1]))); add(bx(11, 1.2, 11, 0, -0.5, 0, solid(hc[0]))); }
    else if (H === 'hat-wizard' || H === 'hat-santa' || H === 'hat-witch' || H === 'hat-party' || H === 'hat-frost' || H === 'hat-zzv' || H === 'hat-zsh' || H === 'hat-zif') { const brim = ITEMS[H].brim || hc[0]; add(bx(14, 1, 14, 0, -0.5, 0, solid(brim))); let y = -1; [[9, 3, hc[0]], [7, 3, lt(hc[0], .15)], [5, 3, lt(hc[0], .3)], [3, 3, lt(hc[0], .45)], [1.6, 2, H === 'hat-santa' || H === 'hat-frost' ? '#ffffff' : hc[1]]].forEach(([w, h, col]) => { add(bx(w, h, w, 0, y - h / 2, 0, solid(col))); y -= h; }); if (H !== 'hat-santa' && H !== 'hat-frost') add(bx(9.2, 0.9, 9.2, 0, -1.9, 0, solid(hc[1]))); }
    else if (H === 'hat-crown') { add(bx(8.6, 2, 8.6, 0, -1.2, 0, solid(hc[0]))); [[-3.3, -3.3], [3.3, -3.3], [-3.3, 3.3], [3.3, 3.3]].forEach(([x, z]) => add(bx(2, 3, 2, x, -3.7, z, solid(hc[0])))); add(bx(1.2, 1.2, 0.3, 0, -1.2, 4.4, solid(hc[1]))); }
    else if (H === 'hat-halo' || H === 'hat-haloblack') { [[0, 3.6, 8, 0.8], [0, -3.6, 8, 0.8], [3.6, 0, 0.8, 8], [-3.6, 0, 0.8, 8]].forEach(([x, z, w, d]) => add(bx(w, 0.7, d, x, -6.5, z, solid(hc[1])))); }
  }
  // ---------- 3D-Karten: jedes Item als drehbares Objekt (Hüte aus Quadern, Flaches mit echter Tiefe durch Schichten) ----------

  // ---------- Echte 3D-Modelle aus Quadern (Umhang mit Falten, Flügel mit Federn, Schild mit Rand und Buckel) ----------
  const mixc = (a, b, t) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), f = sh => Math.round(((A >> sh) & 255) * (1 - t) + ((B >> sh) & 255) * t); return '#' + [16, 8, 0].map(sh => f(sh).toString(16).padStart(2, '0')).join(''); };
  const grp = tf => { const g = document.createElement('div'); g.className = 'b3'; g.style.transform = tf; return g; };
  function cape3(id, add) {
    if (ITEMS[id].img) { const g = grp('translate3d(0,0,0)'); capeImg(id, g); add(g); return; }
    const cv = capeCv(id), c = ITEMS[id].c, g = grp('translate3d(0,0,0)');
    for (let i = 0; i < 4; i++) {
      const edge = mixc(c[0], c[1], i / 3), seg = grp(`rotateX(${-i * 2.2}deg)`);
      seg.appendChild(box3(10, 4.1, 1.1, 0, 16 - 6 + i * 4, -i * 0.45, { back: tex(cv, 1, 1 + i * 4, 10, 4), front: tex(cv, 12, 1 + i * 4, 10, 4), left: edge, right: edge, top: edge, bottom: edge }));
      g.appendChild(seg);
    }
    add(g);
  }
  function wings3(id, add, sw = 0, lite = false) {
    if (ITEMS[id].img) { const g = grp(`translate3d(0,${4 * S3}px,0)`); wingsImg(id, g); add(g); return; }
    const c = ITEMS[id].c, g = grp('translate3d(0,0,0)');
    for (const s of [-1, 1]) {
      const side = grp(`translate3d(${s * 2.5 * S3}px,${-3 * S3}px,0) rotateY(${s * sw}deg) rotateY(${s < 0 ? 180 : 0}deg)`); side.classList.add('wsd'); side.style.setProperty('--ws', String(s));
      for (let i = 0; i < 6; i++) {
        const L = 17 - i * 1.7, f = grp(`rotateZ(${-78 + i * 27}deg)`); f.classList.add('wfe'); f.style.setProperty('--fi', String(i)); const _f = f, col = mixc(c[0], c[1], i / 5);
        f.appendChild(box3(L, 3.2, 0.9, L / 2 + 1, 16, i * 0.12, solid(col)));
        if (!lite) f.appendChild(box3(L * 0.7, 1.4, 0.5, L * 0.42 + 1, 16, 0.7 + i * 0.12, solid(lt(col, .35))));
        side.appendChild(f);
      }
      g.appendChild(side);
    }
    g.appendChild(box3(2.2, 7, 1.4, 0, 16 - 3, 0, solid(mixc(c[1], '#000000', .25))));
    add(g);
  }
  function shield3(id, add) {
    if (ITEMS[id].img) { const g = grp('translate3d(0,0,0)'); shieldImg(id, g); add(g); return; }
    const c = ITEMS[id].c, edge = mixc(c[1], '#000000', .15), gold = c[2] || '#ffd24a', g = grp('translate3d(0,0,0)');
    [[10, 9, -3], [8.4, 3, 3.5], [5.6, 2.6, 6.4], [2.6, 2.2, 8.6]].forEach(([w, h, y]) => g.appendChild(box3(w, h, 1.5, 0, 16 + y, 0, solid(edge))));
    [[8.4, 7.4, -3], [6.8, 2.6, 3.4], [4.2, 2.2, 6.3]].forEach(([w, h, y], i) => g.appendChild(box3(w, h, 0.5, 0, 16 + y, 0.9, solid(mixc(c[0], c[1], (y + 3) / 12)))));
    g.appendChild(box3(3.4, 3.4, 1.2, 0, 16 - 2, 1.5, solid(gold))); g.appendChild(box3(1.6, 1.6, 0.6, 0, 16 - 2, 2.3, solid(lt(gold, .5))));
    add(g);
  }

  // ---------- Bild-Items als echte 3D-Modelle mit Gelenken: Flügel aus 3 Gliedern, Umhang aus 4 Streifen, Schild mit schlagenden Flügeln ----------
  function nest(parent, tf, cls, vars) { const g = grp(tf); g.classList.add(cls); for (const k in vars) g.style.setProperty(k, vars[k]); parent.appendChild(g); return g; }
  // Die 3D-Modelle (BastiGHG) werden im Spiel als echte Meshes gerendert; im Launcher zeigt die Vorschau flache Sprites der Modelle (Rückansicht).
  const spr = (f, sx) => { const o = { front: 'img:' + f, back: 'img:' + f, left: 'transparent', right: 'transparent', top: 'transparent', bottom: 'transparent' }; return o; };
  function flat(el) { el.classList.add('spr'); return el; }
  function wingsImg(id, root) { // zwei Hälften, die am Rücken ansetzen und schlagen
    const I = ITEMS[id], W = 41.6 * (I.sc || 1), H = W * I.ar;
    for (const s of [-1, 1]) {
      const j = nest(root, `translate3d(0,0,0)`, 'wj', { '--ws': s, '--wd': 0 }), b = flat(box3(W / 2, H, .1, s * W / 4, 12, -3.4, spr(I.img)));
      b.querySelectorAll('.f3').forEach(f => { if (!f.classList.contains('front') && !f.classList.contains('back')) return; const left = f.classList.contains('front') ? s < 0 : s > 0; f.style.backgroundSize = '200% 100%'; f.style.backgroundPosition = left ? '0 0' : '100% 0'; });
      j.appendChild(b);
    }
  }
  function capeImg(id, root) { // normal dicker Umhang (1 Pixel), pendelt am Rücken
    const I = ITEMS[id], h = 10 * I.ar, e = I.c[1], TH = 2, par = nest(root, `translate3d(0,${-8 * S3}px,0)`, 'cj', { '--cd': 0 });
    par.appendChild(flat(box3(10, h, TH, 0, 16 + h / 2, -2.5 - TH / 2 + .5, { front: 'img:' + I.img, back: 'img:' + I.img, left: e, right: e, top: e, bottom: e })));
  }
  function shieldImg(id, root) { // Bild in dünnen Lagen gestapelt = echte Tiefe (Dicke ~2 Pixel), Ränder dunkler
    const I = ITEMS[id], W = 14, N = 9;
    for (let i = 0; i < N; i++) { const z = (i - (N - 1) / 2) * .26, b = flat(box3(W, W * I.ar, .1, 0, 16, z, spr(I.img))); if (i === 0 || i === N - 1) b.style.filter = 'brightness(.78)'; else if (i === 1 || i === N - 2) b.style.filter = 'brightness(.9)'; root.appendChild(b); }
  }
  window.__item3d = id => item3d(id); // für scripts/site-cosmetics.js (Website-Vorschaubilder)
  function item3d(id) {
    if (ITEMS[id] && ITEMS[id].glb) { const w = document.createElement('div'); w.className = 'i3'; w.style.cssText = 'display:flex;align-items:center;justify-content:center'; const im = new Image(); im.src = ITEMS[id].img; im.alt = ''; im.style.cssText = 'width:86%;height:86%;object-fit:contain;image-rendering:pixelated;filter:drop-shadow(0 6px 10px rgba(0,0,0,.35))'; w.appendChild(im); return w; } // Vorschaubild kommt aus dem .glb selbst (mit three.js gerendert)
    const wrap = document.createElement('div'); wrap.className = 'i3'; const rig = document.createElement('div'); rig.className = 'rig3 i3r'; wrap.appendChild(rig);
    const add = e => rig.appendChild(e), cat = id.split('-')[0];
    if (cat === 'totem') {
      const g = grp('translate3d(0,0,0)'); const u = 'img:' + ITEMS[id].tot; for (const z of [-1.2, -0.4, 0.4, 1.2]) g.appendChild(box3(16, 16, 0.8, 0, 16, z, { front: u, back: u })); add(g); rig.style.setProperty('--sc', '.9');
    } else if (cat === 'hotbar') {
      const im = document.createElement('img'); im.src = ITEMS[id].hb; im.style.cssText = 'width:150px;image-rendering:pixelated;filter:drop-shadow(0 4px 8px rgba(0,0,0,.25))'; const w = document.createElement('div'); w.style.cssText = 'transform:translateY(40px)'; w.appendChild(im); add(w); rig.style.setProperty('--sc', '1');
    } else if (cat === 'sky') {
      const d = document.createElement('div'); d.style.cssText = `width:100px;height:100px;border-radius:50%;transform:translateY(20px);background:linear-gradient(${ITEMS[id].c[0]},${ITEMS[id].c[1]});box-shadow:0 0 30px ${ITEMS[id].c[1]}`; add(d); rig.style.setProperty('--sc', '1');
    } else if (cat === 'hat') {
      const dy = { 'hat-top': 20, 'hat-gold': 20, 'hat-zzb': 20, 'hat-crown': 19, 'hat-halo': 22.5, 'hat-haloblack': 22.5 }[id] || 27, g = grp(`translate3d(0,${dy * S3}px,0)`);
      hat3(id, e => g.appendChild(e)); add(g); rig.style.setProperty('--sc', '.6');
    } else if (cat === 'cape') { cape3(id, add); rig.style.setProperty('--sc', ITEMS[id].img ? '.52' : '.7'); }
    else if (cat === 'wings') { wings3(id, add, 14, true); rig.style.setProperty('--sc', ITEMS[id].img ? '.62' : '.52'); }
    else { shield3(id, add); rig.style.setProperty('--sc', '.85'); }
    if (ITEMS[id].img) rig.classList.add('i3flat');
    return wrap;
  }
  const i3s = new Set(); let i3raf = 0, i3a = 0;
  window.cloudyItem3d = id => { const w = item3d(id); try { i3s.add(w.firstChild); } catch {} return w; };
  function loopI3() {} // Karten stehen still; nur die Karte unter dem Mauszeiger dreht sich (reine CSS-Animation, keine JS-Last)
  let perfOn = false, perfN = 0;
  try { perfOn = localStorage.getItem('cloudy.shopPerf') === '1'; } catch {}
  setTimeout(() => { const b = $('#shopPerf'), pg = $('#p-shop'); if (!b || !pg) return; const paint = () => { pg.classList.toggle('perf', perfOn); b.textContent = 'Performance: ' + (perfOn ? 'an' : 'aus'); if (window.setLang) window.setLang(document.documentElement.lang || 'de'); }; paint(); b.onclick = () => { perfOn = !perfOn; try { localStorage.setItem('cloudy.shopPerf', perfOn ? '1' : '0'); } catch {} paint(); }; }, 0);
  function loop3() {
    cancelAnimationFrame(raf3); const host = $('#shop3d'); if (!host || !host.offsetParent || document.hidden) return;
    const now3 = performance.now(), dt3 = Math.min(100, now3 - (loop3.t || now3)); raf3 = requestAnimationFrame(loop3); if (!drag3 && now3 - (loop3.d || 0) < (perfOn ? 66 : 33)) return; // hoechstens ~30 Bilder/s (120-Hz-Displays zeichneten sonst 4x so oft)
    loop3.t = now3; loop3.d = now3; if (!drag3) ang3 = (ang3 + dt3 * 0.03) % 360; if (host._apply) host._apply();
  }
  (function () {
    const host = $('#shop3d'); if (!host) return; let lx = 0;
    host.onpointerdown = e => { drag3 = true; lx = e.clientX; try { host.setPointerCapture(e.pointerId); } catch {} host.style.cursor = 'grabbing'; };
    host.onpointermove = e => { if (!drag3) return; ang3 = (ang3 + (e.clientX - lx) * 0.8) % 360; lx = e.clientX; if (host._apply) host._apply(); };
    host.onpointerup = host.onpointercancel = () => { drag3 = false; host.style.cursor = 'grab'; };
  })();


  // ---------- Skins-Seite ----------
  function paintHead(cv, sk) {
    const ctx = cv.getContext('2d'), i = load(sk.data); ctx.imageSmoothingEnabled = false; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(cv.width / 16, 0, 0, cv.height / 32, 0, 0); avatar(ctx, i, sk.model === 'slim');
  }
  let disc = null;
  async function loadSkins() {
    skins = await window.cloudy.skinList(); if (!skins.find(s => s.id === sel)) sel = skins[0] ? skins[0].id : ''; paintSkins();
    if (disc) paintDisc(); else { $('#skDiscMsg').textContent = L('Lade beliebte Skins …'); window.cloudy.skinDiscover().then(d => { disc = d; $('#skDiscMsg').textContent = d.length ? '' : L('Beliebte Skins konnten nicht geladen werden (keine Verbindung?).'); paintDisc(); }).catch(() => { $('#skDiscMsg').textContent = L('Beliebte Skins konnten nicht geladen werden (keine Verbindung?).'); }); }
  }
  function paintDisc() {
    const g = $('#skDisc'); if (!g || !disc) return;
    g.innerHTML = disc.map(s => `<div class="glass sk" data-n="${esc(s.name)}"><canvas width="80" height="160"></canvas><b>${esc(s.name)}</b><div class="skb"><button class="btn" data-add>Hinzufügen</button></div></div>`).join('');
    $$('#skDisc .sk').forEach(el => {
      const s = disc.find(x => x.name === el.dataset.n); paintHead(el.querySelector('canvas'), s);
      const have = skins.some(k => k.name === s.name), b = el.querySelector('[data-add]');
      if (have) { b.textContent = L('In Bibliothek ✓'); b.disabled = true; }
      b.onclick = async () => { b.disabled = true; const r = await window.cloudy.skinAddName(s.name); if (r.ok) await loadSkins(); else { msg(L(r.error)); b.disabled = false; } };
    });
    if (window.setLang) window.setLang(document.documentElement.lang || 'de');
  }
  function paintSkins() {
    const g = $('#skGrid'); if (!g) return;
    g.innerHTML = skins.length ? skins.map(s => `<div class="glass sk ${s.id === sel ? 'sel' : ''}" data-id="${s.id}"><canvas width="80" height="160"></canvas><b>${esc(s.name)}</b>
      <div class="skb"><button class="chip ${s.model !== 'slim' ? 'on' : ''}" data-m="classic">Classic</button><button class="chip ${s.model === 'slim' ? 'on' : ''}" data-m="slim">Slim</button></div>
      <div class="skb"><button class="btn" data-ap>Anwenden</button><button class="btn ghost" data-rm>Löschen</button></div></div>`).join('') : '<p class="muted">Noch keine Skins. Hole dir oben einen Skin über den Spielernamen, einen Link oder eine PNG-Datei.</p>';
    $$('#skGrid .sk').forEach(el => {
      const s = skins.find(x => x.id === el.dataset.id); paintHead(el.querySelector('canvas'), s);
      el.onclick = e => { if (e.target.closest('button')) return; sel = s.id; st.set('skinSel', sel); paintSkins(); paintShop(); };
      el.querySelectorAll('[data-m]').forEach(b => b.onclick = async () => { await window.cloudy.skinModel({ id: s.id, model: b.dataset.m }); s.model = b.dataset.m; paintSkins(); paintShop(); });
      el.querySelector('[data-rm]').onclick = async () => { if (confirm(s.name + ' – ' + L('Löschen') + '?')) { await window.cloudy.skinRemove(s.id); loadSkins(); } };
      el.querySelector('[data-ap]').onclick = async e => { const b = e.target; b.disabled = true; msg(L('Lade Skin zu Minecraft hoch …')); const r = await window.cloudy.skinApply(s.id); b.disabled = false; msg(r.ok ? L('Skin angewendet ✓ – gilt beim nächsten Spielstart.') : L(r.error)); };
    });
    if (window.setLang) window.setLang(document.documentElement.lang || 'de');
  }
  const msg = t => { const e = $('#skMsg'); if (e) e.textContent = t; };
  async function add(p) { msg(L('Lade …')); const r = await p; if (r.ok) { msg(L('Skin hinzugefügt ✓')); await loadSkins(); } else if (!r.cancel) msg(L(r.error)); else msg(''); }
  $('#skName').onkeydown = e => { if (e.key === 'Enter') $('#skNameGo').click(); };
  $('#skNameGo').onclick = () => { const v = $('#skName').value.trim(); if (v) { add(window.cloudy.skinAddName(v)); $('#skName').value = ''; } };
  $('#skUrlGo').onclick = () => { const v = $('#skUrl').value.trim(); if (v) { add(window.cloudy.skinAddUrl(v)); $('#skUrl').value = ''; } };
  $('#skFile').onclick = () => add(window.cloudy.skinPick());
  $$('[data-site]').forEach(b => b.onclick = () => window.cloudy.openExternal(b.dataset.site));
  $$('[data-skn]').forEach(b => b.onclick = () => add(window.cloudy.skinAddName(b.dataset.skn)));

  // ---------- Shop ----------
  const CATS = [['cape', 'Umhänge'], ['wings', 'Flügel'], ['shield', 'Schilde'], ['hat', 'Hüte'], ['pet', 'Pets'], ['emote', 'Emotes']];
  function paintCoins() {
    const t = shop ? cc(shop.coins) : ''; const a = $('#accCC'); if (a) a.textContent = t; const b = $('#shopCC'); if (b) b.textContent = t;
    const d = $('#shopDaily'); if (d) { d.style.display = shop && !shop.admin ? '' : 'none'; d.disabled = !shop || !shop.dailyReady; }
  }
  function regCustom() { // eigene Admin-Items in die Vorschau-Tabelle eintragen
    let again = false;
    for (const i of shop.catalog) {
      if (!i.custom || ITEMS[i.id]) continue;
      if (i.cat === 'sky') { ITEMS[i.id] = { b: [0, 0, 16, 16], c: i.sky, sky: 1 }; continue; }
      if (i.cat === 'cape') {
        ITEMS[i.id] = { b: [0, 8, 16, 24], c: ['#8fa2c4', '#3a4a6a'], raw: i.file }; again = true;
        const im = new Image(); im.onload = () => { const cv = document.createElement('canvas'), k = Math.max(1, Math.round(im.width / 64)); cv.width = 10 * k * 4; cv.height = 16 * k * 4; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(im, k, k, 10 * k, 16 * k, 0, 0, cv.width, cv.height); ITEMS[i.id].img = cv.toDataURL('image/png'); ITEMS[i.id].ar = 1.6; if (window.paintAll) paintShop(); }; im.src = i.file;
      }
    }
  }
  async function rawCape(id) { const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = ITEMS[id].raw; }); const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; cv.getContext('2d').drawImage(im, 0, 0); return cv.toDataURL('image/png'); }
  let shopFilt = 'all', shopTab = 'cape', shopQ = ''; try { shopFilt = localStorage.getItem('cloudy.shopFilt') || 'all'; shopTab = localStorage.getItem('cloudy.shopTab') || 'cape'; } catch {}
  window.shopGoTab = t => { shopTab = t; try { localStorage.setItem('cloudy.shopTab', t); } catch {} if (shop) paintShop(); };

  // ---------- Limited-Items (Admin legt fest: Coins oder Code, Anzahl, Preis, Dauer) ----------
  const escL = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function limHtml() {
    const list = shop.limited || [], fmt = t => new Date(t).toLocaleString();
    const card = o => {
      const own = shop.owned.includes(o.id), done = o.over && !own;
      return `<div class="glass shi ${own ? 'sel' : ''}"><div class="i3h" data-i3="${o.id}"></div><b>${escL(L(o.name))}</b>
        <small>${o.mode === 'coins' ? cc(o.price) : L('Nur mit Code')} · ${o.left}/${o.stock} ${L('übrig')}${o.until ? ' · ' + L('bis') + ' ' + fmt(o.until) : ''}</small>${o.note ? `<small>${escL(o.note)}</small>` : ''}
        ${own ? '<button class="btn ghost" disabled>Gehört dir</button>' : done ? '<button class="btn ghost" disabled>Vorbei / ausverkauft</button>' : o.mode === 'code' ? `<input class="field" data-lim-code="${o.id}" placeholder="Code" autocomplete="off" spellcheck="false"><button class="btn" data-lim-get="${o.id}">Einlösen</button>` : `<button class="btn" data-lim-get="${o.id}">${shop.admin ? 'Holen (gratis)' : 'Kaufen'}</button>`}
        ${shop.admin ? `<small>Verkauft: ${o.sold || 0}${o.mode === 'code' && o.codes ? '</small><small style="user-select:text">Codes (je 1×): ' + o.codes.map(x => x.used ? '<s>' + escL(x.c) + '</s>' : '<b>' + escL(x.c) + '</b>').join(' · ') + '</small>' : o.code ? ' · Code: <b>' + escL(o.code) + '</b></small>' : '</small>'}<button class="btn ghost" data-lim-edit="${o.id}">Bearbeiten</button><button class="btn ghost" data-lim-del="${o.id}">Beenden</button>` : ''}</div>`;
    };
    let h = `<h3 class="shc">⏳ Limited</h3>`;
    h += list.length ? `<div class="row shrow">${list.map(card).join('')}</div>` : `<p class="muted">${shop.admin ? 'Noch kein Limited-Item – lege unten eins fest.' : 'Gerade gibt es keine Limited-Items.'}</p>`;
const row = (lab, help, field) => `<div class="limrow" style="margin:8px 0"><div style="display:flex;align-items:center;gap:8px;margin-bottom:4px"><b style="font-size:13px">${lab}</b><button type="button" class="chip" data-help style="padding:0 8px;min-width:22px" title="Erklärung">?</button></div><small class="muted lhelp" style="display:none;margin-bottom:6px">${help}</small>${field}</div>`;
    if (shop.admin) h += `<div class="glass set wide" id="limForm"><h3>Limited-Item festlegen</h3><p class="muted">Das Item verschwindet aus dem normalen Shop und gibt es nur noch hier. Tippe bei jeder Zeile auf das <b>?</b>, dann steht dort, was sie macht.</p>
      <div class="i3h" id="limPrev" style="height:170px;margin:6px 0"></div>
      ${row('Item', 'Welches Item als Limited verkauft wird. Unter dem Namen siehst du gleich die 3D-Vorschau. „Zufälliges Item“ wählt eins aus, das du noch nicht als Limited hast.', '<div class="tools"><select id="limId" class="field">' + shop.catalog.map(i => `<option value="${i.id}">${escL(i.name)} (${i.id})</option>`).join('') + '</select><button class="btn ghost" id="limRndItem">🎲 Zufälliges Item</button></div>')}
      ${row('Wie bekommt man es?', '„Für Coins“: Spieler kaufen es mit CC (Admins gratis). „Mit Code“: Spieler geben einen geheimen Code ein, den du weitergibst – Coins kostet es dann nichts.', '<select id="limMode" class="field"><option value="coins">Für Coins</option><option value="code">Mit Code</option></select>')}
      ${row('Preis (CC)', 'Was das Item in Coins kostet. Gilt nur bei „Für Coins“; bei „Mit Code“ wird der Preis ignoriert.', '<input id="limPrice" class="field" type="number" min="0" placeholder="Preis in CC" value="500">')}
      ${row('Wie viele gibt es?', 'Die Gesamtmenge. Jeder Spieler kann es nur einmal holen; ist die Menge weg, ist das Angebot ausverkauft. Der Server zählt mit.', '<input id="limStock" class="field" type="number" min="1" placeholder="Anzahl" value="10">')}
      ${row('Dauer (Stunden)', 'Wie lange das Angebot läuft, ab dem Speichern. 0 = ohne Zeitlimit. Danach lässt es sich nicht mehr holen (wer es hat, behält es).', '<input id="limHours" class="field" type="number" min="0" placeholder="0 = unbegrenzt" value="0">')}
      ${row('Code', 'Nur bei „Mit Code“: Jeder Code gilt nur für EINEN Spieler – bei Menge 5 gibt es 5 Codes. Leer lassen = der Server würfelt alle Codes. Eigene Codes: mit Komma trennen. „🎲 Code“ trägt einen zufälligen ein. Alle Codes (benutzte durchgestrichen) siehst du danach beim Angebot.', '<div class="tools"><input id="limCode" class="field" placeholder="leer = zufällig" autocomplete="off"><button class="btn ghost" id="limRndCode">🎲 Code</button></div>')}
      ${row('Hinweis', 'Kurzer Text, der bei dem Angebot steht, z. B. „Event-Belohnung“. Optional.', '<input id="limNote" class="field" placeholder="optional">')}
      ${row('Bestand zurücksetzen', 'Haken setzen und speichern: Verkäufe auf 0, alle, die es schon geholt haben, dürfen es noch einmal holen. Ohne Haken bleibt der Stand beim Bearbeiten erhalten.', '<label class="muted"><input id="limReset" type="checkbox"> Zurücksetzen</label>')}
      <div class="tools"><button class="btn" id="limSave">Speichern</button></div></div>`;
    return h;
  }
  function wireLim() {
    const msg = t => { const m = $('#shopMsg'); if (m) m.textContent = t || ''; }, take = r => { if (r && r.state) { shop = r.state; window.shopCatalog = shop.catalog; } msg(r && !r.ok ? L(r.error || 'Fehler') : ''); paintShop(); };
    $$('[data-lim-get]').forEach(b => b.onclick = async () => { const id = b.dataset.limGet, inp = document.querySelector(`[data-lim-code="${id}"]`); b.disabled = true; take(await window.cloudy.limClaim({ id, code: inp ? inp.value : '' }).catch(() => ({ ok: false, error: 'Das hat nicht geklappt.' }))); });
    $$('[data-lim-code]').forEach(i => i.onkeydown = e => { if (e.key === 'Enter') { const b = document.querySelector(`[data-lim-get="${i.dataset.limCode}"]`); b && b.click(); } });
    $$('[data-lim-del]').forEach(b => b.onclick = async () => { const o = (shop.limited || []).find(x => x.id === b.dataset.limDel); if (o && confirm(o.name + ' – ' + L('Limited-Angebot beenden?'))) take(await window.cloudy.limAdmin({ id: o.id, del: true })); });
    $$('[data-lim-edit]').forEach(b => b.onclick = () => { const o = (shop.limited || []).find(x => x.id === b.dataset.limEdit); if (!o) return; $('#limId').value = o.id; $('#limMode').value = o.mode; $('#limPrice').value = o.price; $('#limStock').value = o.stock; $('#limCode').value = o.codes ? o.codes.map(x => x.c).join(', ') : (o.code || ''); $('#limNote').value = o.note || ''; $('#limHours').value = 0; $('#limForm').scrollIntoView({ block: 'center' }); });
    $$('#limForm [data-help]').forEach(b => b.onclick = () => { const t = b.closest('.limrow').querySelector('.lhelp'); t.style.display = t.style.display === 'none' ? '' : 'none'; });
    const prev = () => { const h = $('#limPrev'), id = $('#limId') && $('#limId').value; if (!h || !id) return; h.innerHTML = ''; try { const w = item3d(id); h.appendChild(w); i3s.add(w.firstChild); } catch {} };
    if ($('#limId')) { $('#limId').onchange = prev; prev(); }
    const rc = $('#limRndCode'); if (rc) rc.onclick = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c = ''; const r = crypto.getRandomValues(new Uint8Array(8)); for (const b of r) c += A[b % A.length]; $('#limMode').value = 'code'; $('#limCode').value = ($('#limCode').value ? $('#limCode').value + ', ' : '') + c; };
    const ri = $('#limRndItem'); if (ri) ri.onclick = () => { const o = [...$('#limId').options], taken = new Set((shop.limited || []).map(x => x.id)), pool = o.filter(x => !taken.has(x.value) && !shop.owned.includes(x.value)); const l = pool.length ? pool : o; $('#limId').value = l[Math.floor(Math.random() * l.length)].value; prev(); };
    const sv = $('#limSave'); if (sv) sv.onclick = async () => { sv.disabled = true; take(await window.cloudy.limAdmin({ id: $('#limId').value, mode: $('#limMode').value, price: +$('#limPrice').value, stock: +$('#limStock').value, hours: +$('#limHours').value, code: $('#limCode').value, note: $('#limNote').value, reset: $('#limReset').checked })); };
  }
  // ---- Pakete (Bundles): vom Admin zusammengestellt, ein Preis für mehrere Items ----
  const bundleOpen = new Set(), bndSel = new Set(), bndDraft = { name: '', price: '', stock: '', hours: '', hidden: false, codes: '' };
  let tryOn = null; const accOf = (eq, t) => { const a = window.cloudyAcc && cloudyAcc(); if (!a) return eq; const r = { ...eq, acc: { ...a } }; if (t && t.cape) r.acc.cape = ''; else if (a.cape) delete r.cape; if (t && t.wings) { r.acc.list = a.list.filter(x => !/^wings-/.test(x[0])); r.acc.wings = false; } else if (a.wings) delete r.wings; if (a.helmet && !(t && t.hat)) delete r.hat; return r; }; /* Zubehoer (511 bis 530) */ const eqView = () => accOf({ ...shop.equip, ...(tryOn || {}), petx: window.cloudyPetx ? cloudyPetx() : null, dye: dyeTry ? { ...(shop.dye || {}), ...dyeTry } : (shop.dye || {}) }, tryOn); let dyeTry = null; // Anprobe: nur in der Vorschau, nichts wird gekauft oder angelegt
  const canPay = p => !shop || shop.admin || shop.coins === null || shop.coins >= p;
  const rndCode = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c = ''; for (const b of crypto.getRandomValues(new Uint8Array(8))) c += A[b % A.length]; return c; };
  function bundlesHtml() {
    const nameOf = id => ((shop.catalog.find(c => c.id === id) || {}).name || id), isAll = shopFilt === 'all';
    // Pakete erscheinen bei jedem Filter (Alle / Nicht gekauft / Gekauft / Limited), nicht nur bei „Alle“
    const B = ((shop && shop.bundles) || []).filter(b => isAll || (shopFilt === 'new' ? !b.ownedAll : shopFilt === 'own' ? b.ownedAll : !!(b.stock || b.until)));
    if (!B.length && !(shop.admin && isAll)) return '';
    const lim = b => (b.stock || b.until) ? `<small class="muted">⏳ Limited${b.stock ? ' · ' + L('noch') + ' ' + b.left + '/' + b.stock : ''}${b.until ? ' · ' + (b.until < Date.now() ? L('abgelaufen') : L('bis') + ' ' + new Date(b.until).toLocaleString()) : ''}</small>` : '';
    const cards = B.map(b => `<div class="glass shi bnd" ${b.hidden ? 'style="opacity:.6"' : ''}><b>🎁 ${escL(b.name)}</b>${b.hidden ? '<small class="muted">🙈 ' + L('Versteckt') + '</small>' : ''}${lim(b)}<small>${b.ownedAll ? L('Gehört dir') : (shop.admin ? L('gratis (Admin)') : cc(b.price))}</small>${b.worth > b.price && !b.ownedAll ? `<small class="bsave">${L('Einzeln')}: <s>${b.worth} CC</s> · ${L('du sparst')} ${b.worth - b.price} CC (${Math.round((b.worth - b.price) * 100 / b.worth)} %)</small>` : ''}${b.needCode && !b.ownedAll && !shop.admin ? `<input class="field bcode" data-bnd-code="${b.id}" placeholder="${L('Code eingeben')}" maxlength="24" autocomplete="off" spellcheck="false">` : ''}${shop.admin && b.codes && b.codes.length ? `<small class="muted bcodes" title="${L('Codes')}">🔑 ${b.codes.map(c => (c.u ? '<s>' + c.c + '</s>' : '<code>' + c.c + '</code>')).join(' ')}</small>` : ''}<div class="bprev">${b.items.map(i => `<div class="bpi"><div class="i3h" data-i3="${i}"></div><small>${escL(nameOf(i))}</small></div>`).join('')}</div>
      ${b.ownedAll ? '<button class="btn ghost" disabled>' + L('Gehört dir') + '</button>' : b.over && !shop.admin ? '<button class="btn ghost" disabled>' + L('Nicht mehr erhältlich') + '</button>' : (!canPay(b.price) ? `<button class="btn ghost" disabled>${L('Dir fehlen')} ${b.price - shop.coins} CC</button>` : `<button class="btn" data-bnd-buy="${b.id}">${L('Paket kaufen')}</button>`) + (b.ownedAll ? '' : `<button class="btn ghost" data-bnd-try="${b.id}">👁 ${L('Anprobieren')}</button>`)}
      ${shop.admin ? `<button class="btn ghost" data-bnd-hide="${b.id}|${b.hidden ? 0 : 1}">${b.hidden ? '👁 ' + L('Zeigen') : '🙈 ' + L('Verstecken')}</button><button class="btn ghost" data-bnd-del="${b.id}">${L('Löschen')}</button>` : ''}</div>`).join('');
    const cats = [...new Set(shop.catalog.map(c => c.cat))];
    const form = shop.admin && isAll ? `<div class="glass set wide" style="margin:10px 0"><h3 style="margin:0 0 6px">${L('Paket erstellen')}</h3><p class="muted">${L('Tippe Items an, um sie ins Paket zu legen. Name und Preis gelten fürs ganze Paket.')}</p>
      <div class="tools" style="margin:0 0 8px"><input id="bndName" class="field" maxlength="40" placeholder="${L('Name des Pakets')}" value="${escL(bndDraft.name)}" style="flex:1;min-width:160px"><input id="bndPrice" class="field" type="number" min="0" placeholder="${L('Preis (CC)')}" value="${bndDraft.price}" style="max-width:130px"></div>
      <div class="tools" style="margin:0 0 8px"><input id="bndStock" class="field" type="number" min="0" placeholder="${L('Menge (0 = ∞)')}" value="${bndDraft.stock}" style="flex:1;min-width:150px"><input id="bndHours" class="field" type="number" min="0" placeholder="${L('Stunden (0 = ∞)')}" value="${bndDraft.hours}" style="flex:1;min-width:150px"><label class="cb"><input type="checkbox" id="bndHid" ${bndDraft.hidden ? 'checked' : ''}> ${L('Versteckt')}</label></div>
      <div class="tools" style="margin:0 0 8px"><input id="bndCodes" class="field" placeholder="${L('Nur mit Code: Codes mit Komma (leer = alle)')}" value="${escL(bndDraft.codes)}" style="flex:1;min-width:220px"><button class="btn ghost" id="bndRnd" type="button">🎲 ${L('Zufallscode')}</button></div>
      <div class="bsum" id="bndSum"></div>
      <div class="tools" style="margin:6px 0"><input id="bndSearch" class="field" placeholder="${L('Suchen')}…" style="max-width:160px"><button class="chip on" data-bf="">${L('Alle')}</button>${cats.map(c => `<button class="chip" data-bf="${escL(c)}">${escL(c)}</button>`).join('')}</div>
      <div class="bgrid" id="bndItems">${shop.catalog.map(c => `<div class="glass shi bpick ${bndSel.has(c.id) ? 'sel' : ''}" data-bp="${c.id}" data-bcat="${escL(c.cat)}" data-bname="${escL(c.name).toLowerCase()}"><div class="i3h" data-i3="${c.id}"></div><b>${escL(c.name)}</b><small>${c.price} CC</small><span class="bchk">✓</span></div>`).join('')}</div>
      <div class="tools" style="margin:10px 0 0"><button class="btn" id="bndSave">${L('Paket speichern')}</button><small class="muted" id="bndMsg"></small></div></div>` : '';
    return `<h3 class="shc">🎁 ${L('Pakete')}</h3>${cards ? `<div class="row shrow">${cards}</div>` : `<p class="muted">${L('Noch keine Pakete.')}</p>`}${form}`;
  }
  function wireBundles() {
    const msg = t => { const m = $('#shopMsg'); if (m) m.textContent = t || ''; }, take = r => { if (r && r.state) { shop = r.state; window.shopCatalog = shop.catalog; } msg(r && !r.ok ? L(r.error || 'Fehler') : ''); paintShop(); };
    $$('[data-bnd-buy]').forEach(b => b.onclick = async () => { if (b.disabled) return; b.disabled = true; const ci = document.querySelector('[data-bnd-code="' + b.dataset.bndBuy + '"]'); const r = await window.cloudy.bundleBuy(b.dataset.bndBuy, ci ? ci.value : '').catch(() => ({ ok: false, error: 'Das hat nicht geklappt.' })); take(r); if (r && r.ok) { try { buySound(); } catch {} } });
    $$('[data-bnd-try]').forEach(b => b.onclick = () => { const bb = (shop.bundles || []).find(x => x.id === b.dataset.bndTry); if (bb) startTry(bb.items); });
    const rb = $('#bndRnd'); if (rb) rb.onclick = () => { const i = $('#bndCodes'); i.value = (i.value.trim() ? i.value.trim().replace(/[,\s]+$/, '') + ', ' : '') + rndCode(); bndDraft.codes = i.value; };
    const bc = $('#bndCodes'); if (bc) bc.oninput = () => bndDraft.codes = bc.value;
    $$('[data-bnd-del]').forEach(b => b.onclick = async () => { if (confirm(L('Paket löschen') + '?')) take(await window.cloudy.bundleAdmin({ id: b.dataset.bndDel, del: true })); });
    const sum = () => { const el = $('#bndSum'); if (!el) return; const its = [...bndSel].map(id => shop.catalog.find(c => c.id === id)).filter(Boolean), tot = its.reduce((a, c) => a + c.price, 0); el.innerHTML = its.length ? `<b>${its.length}</b> ${L('Items')}: ${its.map(c => escL(c.name)).join(' · ')}<br><small class="muted">${L('Einzeln zusammen')}: ${tot} CC</small>` : `<small class="muted">${L('Noch nichts ausgewählt.')}</small>`; };
    const nm = $('#bndName'), pr = $('#bndPrice'); if (nm) nm.oninput = () => bndDraft.name = nm.value; if (pr) pr.oninput = () => bndDraft.price = pr.value; const bs = $('#bndStock'), bh = $('#bndHours'), bx = $('#bndHid'); if (bs) bs.oninput = () => bndDraft.stock = bs.value; if (bh) bh.oninput = () => bndDraft.hours = bh.value; if (bx) bx.onchange = () => bndDraft.hidden = bx.checked;
    $$('[data-bnd-hide]').forEach(b => b.onclick = async () => { const [id, on] = b.dataset.bndHide.split('|'); take(await window.cloudy.bundleAdmin({ id, hide: on === '1' })); });
    $$('[data-bp]').forEach(c => c.onclick = () => { const id = c.dataset.bp; bndSel.has(id) ? bndSel.delete(id) : bndSel.add(id); c.classList.toggle('sel', bndSel.has(id)); sum(); });
    let bcat = ''; const flt = () => { const q = ($('#bndSearch').value || '').toLowerCase().trim(); $$('[data-bp]').forEach(c => c.style.display = (!bcat || c.dataset.bcat === bcat) && (!q || c.dataset.bname.includes(q)) ? '' : 'none'); };
    const se = $('#bndSearch'); if (se) se.oninput = flt;
    $$('[data-bf]').forEach(b => b.onclick = () => { bcat = b.dataset.bf; $$('[data-bf]').forEach(x => x.classList.toggle('on', x === b)); flt(); });
    sum();
    const sv = $('#bndSave'); if (sv) sv.onclick = async () => { const items = [...bndSel]; if (items.length < 2) { $('#bndMsg').textContent = L('Wähle mindestens 2 Items.'); return; } sv.disabled = true; const r = await window.cloudy.bundleAdmin({ name: bndDraft.name, price: +bndDraft.price, items, stock: +bndDraft.stock || 0, hours: +bndDraft.hours || 0, hidden: bndDraft.hidden, codes: bndDraft.codes }); if (r && r.ok) { bndSel.clear(); Object.assign(bndDraft, { name: '', price: '', stock: '', hours: '', hidden: false, codes: '' }); } take(r); };
  }
  window.cloudyShop = { state: () => shop, tryOn: ids => startTry(ids), look: () => { const sk = (skins || []).find(x => x.id === sel) || (skins || [])[0], im = sk && load(sk.data); return { skin: im && im.complete && im.naturalWidth ? im : null, slim: !!(sk && sk.model === 'slim'), equip: eqView(), extra: glbExtra }; } };
  window.shopTryOn = id => { const c = shop && shop.catalog.find(x => x.id === id); if (!c) return; if (window.shopGoTab) window.shopGoTab(c.plus ? 'plus' : c.owner ? 'owner' : FX_CATS.includes(c.cat) ? 'fx' : c.cat); startTry([id]); };
  function startTry(ids) { // mehrere Items gleichzeitig anprobieren (Paket) oder eins
    const t = {}; for (const id of ids) { const c = shop.catalog.find(x => x.id === id); if (c) t[c.cat] = id; }
    if (t.cape || t.wings) ang3 = 200; // Umhang/Fluegel: mit dem Ruecken zur Kamera anfangen
    if (t.emote) ang3 = 20; // Emote: von vorne
    tryOn = Object.keys(t).length ? t : null; paint3d(eqView()); tryBar(); stageLight(ids[0]); try { window.cloudyTry && cloudyTry(ids); } catch {}
    $$('#p-shop [data-card]').forEach(c => c.classList.toggle('trying', ids.includes(c.dataset.card)));
    try { $('#shop3d').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch {}
  }
  const stageLight = id => { const c = (ITEMS[id] || {}).c, st1 = $('.shp'); if (st1) { st1.style.setProperty('--c1', c ? c[0] : 'var(--accent2)'); st1.style.setProperty('--c2', c ? c[1] : 'var(--accent)'); } }; // Bühne leuchtet in den Farben des Items
  function tryBar() {
    let bar = $('#tryBar'); if (!tryOn) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('div'); bar.id = 'tryBar'; bar.className = 'tools trybar'; $('#shop3d').insertAdjacentElement('afterend', bar); }
    const nm = id => ((shop.catalog.find(c => c.id === id) || {}).name || id);
    const ids = Object.values(tryOn), act1 = ids.length === 1 && document.querySelector(`#p-shop [data-card="${ids[0]}"] > .btn`);
    bar.innerHTML = `<span><small class="muted">${L('Anprobe')}</small><b>${ids.map(i => escL(nm(i))).join(' · ')}</b></span>${act1 && !act1.disabled ? `<button class="btn" id="tryGo">${escL(act1.textContent)}</button>` : ''}<button class="btn ghost" id="tryOff">${L('Zurücksetzen')}</button>`;
    if ($('#tryGo')) $('#tryGo').onclick = () => { act1.click(); tryOn = null; tryBar(); };
    $('#tryOff').onclick = () => { tryOn = null; try { window.cloudyTry && cloudyTry([]); } catch {} paint3d(eqView()); tryBar(); stageLight(); $$('#p-shop .trying').forEach(c => c.classList.remove('trying')); };
  }
  // ---- Phase 3: Effekte-Reiter, Tagesangebote, Pet-Stufen, Färben ----
  const FX_CATS = ['trail', 'winfx', 'foot'];
  const FX_INFO = { trail: 'Spur beim Laufen, Springen und Elytra-Fliegen', winfx: 'Effekt, wenn du ein Spiel gewinnst oder jemanden besiegst', foot: 'Verblassende Fußspuren in deiner Farbe (🎨 Färben)' };
  const FX_EMO = { 'trail-stars': '✦', 'trail-clouds': '☁', 'trail-gold': '•', 'trail-hearts': '♥', 'trail-notes': '♪', 'trail-runes': 'ᚱ', 'trail-soul': '🔥', 'trail-cherry': '✿', 'trail-snow': '❄' };
  function petLvHtml(id) {
    const p = (shop.pets || {})[id] || { lv: 1, min: 0 }, st = shop.petSteps || [0, 60, 300, 900, 2400], nx = st[p.lv] ; const pct = nx ? Math.min(100, Math.round((p.min - st[p.lv - 1]) / (nx - st[p.lv - 1]) * 100)) : 100;
    return `<small class="petlv">⭐ ${L('Stufe')} ${p.lv}${nx ? ` · ${p.min}/${nx} min` : ' · MAX'}<span class="pbar"><i style="width:${pct}%"></i></span></small>`;
  }
  // Pet-Emotes in der Vorschau (z. B. Hund Steve): Knöpfe unter dem 3D-Bild; das Modell meldet seine Emotes über window.__petEmoteList
  window.cloudyPetEmote = (pet, id, snd) => { window.__petEmote = { pet, id, start: performance.now() }; if (snd) try { const a = new Audio('assets/sounds/' + snd + '.ogg'); a.volume = 0.7; a.play().catch(() => {}); } catch {} };
  function petEmoBar(eq, n) {
    const host = $('#shop3d'); if (!host) return; let b = $('#petEmo');
    const PL = eq.pet && window.__petEmoteList && window.__petEmoteList.pet === eq.pet ? window.__petEmoteList.list : null;
    if (!eq.pet) { if (b) b.remove(); return; }
    if (!PL) { if (b) b.remove(); if ((n || 0) < 8) setTimeout(() => petEmoBar(eqView(), (n || 0) + 1), 500); return; } // Modell lädt noch
    if (!b) { b = document.createElement('div'); b.id = 'petEmo'; b.className = 'petemo'; host.insertAdjacentElement('afterend', b); }
    if (b.dataset.pet === eq.pet) return; b.dataset.pet = eq.pet;
    b.innerHTML = `<small class="muted">🐾 ${L('Pet-Emotes – im Spiel: Taste B, dann Tab')}</small><div>${PL.map(e => `<button class="chip" data-pem="${e.id}" data-snd="${e.sound}">${e.sound ? '🔊 ' : ''}${escL(e.name)}</button>`).join('')}</div>`;
    b.querySelectorAll('[data-pem]').forEach(x => x.onclick = () => window.cloudyPetEmote(eq.pet, x.dataset.pem, x.dataset.snd));
  }
  function fxOverlay(eq) { // kleine Partikel in der Vorschau, wenn eine Spur angelegt/anprobiert ist
    const host = $('#shop3d'); if (!host) return; let o = $('#fxPrev'); const e = FX_EMO[eq.trail];
    if (!e) { if (o) o.remove(); return; }
    if (!o) { o = document.createElement('div'); o.id = 'fxPrev'; o.className = 'fxprev'; host.parentNode.style.position = 'relative'; host.parentNode.appendChild(o); }
    o.style.cssText = `top:${host.offsetTop}px;left:${host.offsetLeft}px;width:${host.offsetWidth}px;height:${host.offsetHeight}px;inset:auto`; o.innerHTML = Array.from({ length: 7 }, (_, k) => `<span style="left:${20 + k * 9}%;animation-delay:${(k * 0.37).toFixed(2)}s">${e}</span>`).join(''); o.dataset.k = eq.trail;
  }
  function dealsHtml() {
    const r = shop.rotation; if (!r || !r.offers || !r.offers.length) return '';
    const items = r.offers.map(o => shop.catalog.find(c => c.id === o.id)).filter(Boolean); if (!items.length) return '';
    return `<div class="deals"><div class="dealh"><b>${L('Tagesangebote')}</b><small class="muted">${L('Für alle gleich · wechseln in')} <span id="dealCd" data-end="${r.ends}"></span></small></div><div class="row shrow">${items.map(i => window.__shopCard(i, i.cat)).join('')}</div></div>`;
  }
  let cdT = 0; function cd() { const e = $('#dealCd'); if (!e) return; const ms = Math.max(0, +e.dataset.end - Date.now()), h = Math.floor(ms / 36e5), m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60; e.textContent = `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; if (ms <= 0 && !cd.re) { cd.re = 1; setTimeout(async () => { cd.re = 0; try { shop = await window.cloudy.shopState(); paintShop(); } catch {} }, 4000); } }
  function dyeBox(id) {
    const it = shop.catalog.find(c => c.id === id); if (!it) return; const cur = (shop.dye || {})[id] || { c: '', g: '' }; let d = $('#dyeBox'); if (d) d.remove();
    d = document.createElement('div'); d.id = 'dyeBox'; d.dataset.tab = shopTab; d.className = 'glass dyebox'; const pet = /^pet-/.test(id);
    const PRE = ['#ffffff', '#ff6b6b', '#ffa45c', '#ffe866', '#8cf5c8', '#4aa3ff', '#9fd3ff', '#c09cff', '#ff9ecf', '#1b2236'];
    const lv = ((shop.pets || {})[id] || {}).lv || 1, pal = (shop.petColors || []);
    d.innerHTML = `<b>🎨 ${escL(L(it.name))}</b>` + (pet ? `<small class="muted">${L('Pets schalten mit Spielzeit neue Farben frei.')}</small><div class="dyesw">${[['', L('Original'), 1], ...pal.map(p => [p[1], p[2], p[0]])].map(([c, n, need]) => `<button class="dsw ${cur.c === c ? 'on' : ''}" data-dc="${c}" ${lv < need ? 'disabled title="' + L('ab Stufe') + ' ' + need + '"' : ''} style="--c:${c || 'transparent'}">${lv < need ? '🔒' : ''}<span>${escL(n)}</span></button>`).join('')}</div>`
      : `<label>${L('Hauptfarbe')} <input type="color" id="dyC" value="${cur.c || '#ffffff'}"></label>${id !== 'foot-prints' ? `<label>${L('Leuchtfarbe')} <input type="color" id="dyG" value="${cur.g || '#ffffff'}"></label>` : ''}<div class="dyesw">${PRE.map(c => `<button class="dsw" data-pc="${c}" style="--c:${c}"></button>`).join('')}</div>`)
      + `<div class="tools"><button class="btn" id="dySave">${L('Speichern')}</button><button class="btn ghost" id="dyReset">${L('Original')}</button><button class="btn ghost" id="dyClose">${L('Schließen')}</button></div><small class="muted" id="dyMsg"></small>`;
    const host = $('#shop3d'); if (host) host.insertAdjacentElement('afterend', d); else document.body.appendChild(d);
    let val = { c: cur.c, g: cur.g }; const prev = () => { dyeTry = { [id]: val }; if (!tryOn || !Object.values(tryOn).includes(id)) startTry([id]); else paint3d(eqView()); };
    d.querySelectorAll('[data-dc]').forEach(b => b.onclick = () => { val = { c: b.dataset.dc, g: '' }; d.querySelectorAll('[data-dc]').forEach(x => x.classList.toggle('on', x === b)); prev(); });
    const ci = d.querySelector('#dyC'), gi = d.querySelector('#dyG'); if (ci) ci.oninput = () => { val.c = ci.value; prev(); }; if (gi) gi.oninput = () => { val.g = gi.value; prev(); };
    d.querySelectorAll('[data-pc]').forEach(b => b.onclick = () => { val.c = b.dataset.pc; if (ci) ci.value = val.c; prev(); });
    const done = () => { dyeTry = null; d.remove(); paint3d(eqView()); };
    d.querySelector('#dyClose').onclick = done;
    d.querySelector('#dyReset').onclick = async () => { const r = await window.cloudy.shopDye({ id, c: '', g: '' }); if (r && r.state) shop = r.state; done(); paintShop(); };
    d.querySelector('#dySave').onclick = async () => { const r = await window.cloudy.shopDye({ id, c: val.c, g: val.g }); if (r && r.ok) { if (r.state) shop = r.state; done(); paintShop(); } else d.querySelector('#dyMsg').textContent = L((r && r.error) || 'Fehler'); };
    prev();
  }
  { const pg = $('#p-shop'), h = pg && pg.querySelector('h2'), c = $('.coin'); if (h && c) { const hd = document.createElement('div'), l = document.createElement('div'), t = c.parentNode; hd.className = 'shhead'; h.before(hd); l.append(h, pg.querySelector('.shintro')); t.classList.add('shacts'); hd.append(l, t); hd.after($('#redeemCard')); const mini = document.createElement('div'); mini.className = 'shmini'; mini.append($('#shopPerf'), $('#shopFriends')); $('.shp').append(mini); } }
  // Halb getippte Codes, die Suche und das Limited-Formular überleben das Neuzeichnen
  function paintShop() {
    const S = '#p-shop [data-lim-code],#p-shop [data-bnd-code],#limForm input,#limForm select', K = e => e.id ? '#' + e.id : e.dataset.limCode ? `[data-lim-code="${e.dataset.limCode}"]` : `[data-bnd-code="${e.dataset.bndCode}"]`, act = document.activeElement, kept = $$(S).map(e => [K(e), e.type === 'checkbox' ? e.checked : e.value, e === act, e.selectionStart]), q = act && act.id === 'shopQ' ? act.selectionStart : -1, db = $('#dyeBox'); if (db && db.dataset.tab !== shopTab) { dyeTry = null; db.remove(); }
    if (paintShop.tab !== shopTab) { if (paintShop.tab) $('#shopMsg').textContent = ''; paintShop.tab = shopTab; }
    paintShop0();
    for (const [k, v, f, p] of kept) { const e = $(k); if (!e) continue; if (e.type === 'checkbox') e.checked = v; else e.value = v; if (f) { e.focus(); try { e.setSelectionRange(p, p); } catch {} } }
    if (q >= 0) { const n = $('#shopQ'); if (n) { n.focus(); n.setSelectionRange(q, q); } }
  }
  function paintShop0() {
    paintCoins(); paintCl(); const box = $('#shopItems'); if (!box || !shop) return; regCustom(); window.__shopAdmin = !!shop.admin; window.shopCatalog = shop.catalog;
    const adm = $('#shopAdmin'); if (adm) adm.style.display = shop.admin ? '' : 'none';
    paint3d(eqView()); loop3(); paintHero(); tryBar();
    // ---- Outfits (unter der 3D-Vorschau): anziehen, aktuelles Aussehen speichern, umbenennen, löschen ----
    { const host = $('#shop3d') && $('#shop3d').parentNode; if (host) { let ob = $('#shopOutfits'); if (!ob) { ob = document.createElement('div'); ob.id = 'shopOutfits'; ob.className = 'outfits'; host.appendChild(ob); }
      const of = shop.outfits || [], eqNow = JSON.stringify(['cape', 'hat', 'wings', 'shield', 'pet'].map(k => shop.equip[k] || ''));
      ob.innerHTML = `<div class="ofh"><b>Outfits</b><small class="muted">${L('Speichern = dein aktuelles Aussehen')}</small></div><div class="ofl">${[0, 1, 2, 3, 4].map(i => { const o = of[i]; const on = o && JSON.stringify(['cape', 'hat', 'wings', 'shield', 'pet'].map(k => o.equip[k] || '')) === eqNow;
        return `<div class="ofc ${o ? '' : 'empty'} ${on ? 'on' : ''}"><span class="ofn" ${o ? `data-ofr="${i}" title="${L('Klicken zum Umbenennen')}"` : ''}>${o ? escL(o.name) : L('Leer')}</span><span class="ofb">${o ? `<button class="btn" data-ofw="${i}">${on ? '✓' : L('Anziehen')}</button>` : ''}<button class="btn ghost" data-ofs="${i}" title="${L('Aktuelles Aussehen hier speichern')}">💾</button>${o ? `<button class="btn ghost" data-ofd="${i}" title="${L('Löschen')}">✕</button>` : ''}</span></div>`; }).join('')}</div>`;
      const after = async r => { await act(Promise.resolve(r || { ok: false })); try { paint3d(eqView()); } catch {} };
      ob.querySelectorAll('[data-ofw]').forEach(b => b.onclick = async () => after(await window.cloudy.outfitWear(+b.dataset.ofw)));
      ob.querySelectorAll('[data-ofs]').forEach(b => b.onclick = async () => after(await window.cloudy.outfitSave({ i: +b.dataset.ofs })));
      ob.querySelectorAll('[data-ofd]').forEach(b => b.onclick = async () => after(await window.cloudy.outfitDelete(+b.dataset.ofd)));
      ob.querySelectorAll('[data-ofr]').forEach(sp => sp.onclick = () => { const i = +sp.dataset.ofr, inp = document.createElement('input'); inp.className = 'field ofi'; inp.maxLength = 24; inp.value = sp.textContent; sp.replaceWith(inp); inp.focus(); inp.select(); let done = false; const fin = async ok => { if (done) return; done = true; if (ok) after(await window.cloudy.outfitRename({ i, name: inp.value })); else paintShop(); }; inp.onkeydown = e => { if (e.key === 'Enter') fin(true); if (e.key === 'Escape') fin(false); }; inp.onblur = () => fin(true); });
    } }
    // ---- Navigation: eine Kategorie auf einmal (statt alles untereinander), Suche, Filter ----
    let nav = $('#shopNav'); if (!nav) { nav = document.createElement('div'); nav.id = 'shopNav'; $('.shtop').before(nav); }
    const TI = {cape:'M7 3h10l3 17c-3-2-5 1-8 1s-5-3-8-1z',wings:'M12 20V9M12 9C9 4 5 3 2 4c0 6 4 10 10 11M12 9c3-5 7-6 10-5 0 6-4 10-10 11',hat:'M3 18c3 2.5 15 2.5 18 0M6 17l2-11h8l2 11',shield:'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z',pet:'M12 13c-3 0-5 2.5-5 5 0 3 10 3 10 0 0-2.5-2-5-5-5zM5 9.5h.01M9 6h.01M15 6h.01M19 9.5h.01',emote:'M12 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5 7l7 3 7-4M12 10v5M12 15l-4 6M12 15l5 5',fx:'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 16v4M17 18h4',bundles:'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7S9 2.5 7 4.5 12 7 12 7s3-4.5 5-2.5S12 7 12 7',lim:'M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9',plus:'M12 5v14M5 12h14',skins:'M8 3h8v6H8zM6 9h12v7h-3v5H9v-5H6z',quests:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM12 12h.01',owner:'M4 18h16M4 15l-1-9 5 4 4-6 4 6 5-4-1 9z'};
    const TABS = [['cape', L('Umhänge')], ['wings', L('Flügel')], ['hat', L('Hüte')], ['shield', L('Schilde')], ['pet', 'Pets'], ['emote', 'Emotes'], ['fx', L('Effekte')], ['bundles', L('Pakete')], ['lim', 'Limited'], ['plus', 'Cloudy+'], ['skins', 'Skins'], ['quests', 'Quests']].concat(shop.admin ? [['owner', 'Owner']] : []);
    if (!TABS.some(t => t[0] === shopTab)) shopTab = 'cape';
    const itemTab = ['cape', 'wings', 'hat', 'shield', 'pet', 'emote', 'fx', 'owner'].includes(shopTab), side = ['plus', 'skins', 'quests'].includes(shopTab);
    nav.innerHTML = `<div class="shnav">${TABS.map(([k, l]) => `<button class="shtab ${k === shopTab ? 'on' : ''}" data-stab="${k}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${TI[k]}"/></svg><span>${l}</span></button>`).join('')}</div>`; const sub = $('#shopSub') || Object.assign(document.createElement('div'), { id: 'shopSub' }); if (!sub.isConnected) box.before(sub); sub.innerHTML =
      (itemTab ? `<div class="shsub"><div class="seg">${[['all', L('Alle')], ['new', L('Nicht gekauft')], ['own', L('Gekauft')]].map(([k, l]) => `<button class="${shopFilt === k ? 'on' : ''}" data-sf2="${k}">${l}</button>`).join('')}</div><input class="field shq" id="shopQ" placeholder="${L('Suchen …')}" value="${escL(shopQ)}" autocomplete="off" spellcheck="false"></div>` : '');
    nav.querySelectorAll('[data-stab]').forEach(b => b.onclick = () => { shopTab = b.dataset.stab; try { localStorage.setItem('cloudy.shopTab', shopTab); } catch {} paintShop(); $('#p-shop').scrollTop = 0; });
    sub.querySelectorAll('[data-sf2]').forEach(b => b.onclick = () => { shopFilt = b.dataset.sf2; try { localStorage.setItem('cloudy.shopFilt', shopFilt); } catch {} paintShop(); });
    { const q = sub.querySelector('#shopQ'); if (q) { q.oninput = () => { shopQ = q.value; clearTimeout(q._t); q._t = setTimeout(() => { paintShop(); const n = $('#shopQ'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 180); }; } }
    try { window.shopOpenTab && window.shopOpenTab(side ? shopTab : null); } catch {}
    if (shopFilt !== 'all' && shopFilt !== 'new' && shopFilt !== 'own') shopFilt = 'all';
    const qq = shopQ.trim().toLowerCase();
    const fl = cat => shop.catalog.filter(i => (cat === 'owner' ? i.owner : (cat === 'fx' ? FX_CATS.includes(i.cat) : i.cat === cat) && !i.plus && !i.owner) && (shopFilt === 'all' || (shopFilt === 'own') === shop.owned.includes(i.id)) && (!qq || (i.name + ' ' + L(i.name)).toLowerCase().includes(qq)));
    const card = (i, cat) => {
      const own = shop.owned.includes(i.id), on = shop.equip[cat] === i.id;
      const col = (ITEMS[i.id] || {}).c || ['#7fb8ff', '#2a4a8a'], anim = window.Glb3d && Glb3d.isAnimated && Glb3d.isAnimated(i.id);
      const price = i.owner ? 'Owner' : i.plus ? L('Mit Cloudy+ inklusive') : i.cat === 'emote' && !i.price ? L('Für alle kostenlos') : shop.admin ? `<span contenteditable="plaintext-only" spellcheck="false" title="Admin: Preis anklicken und ändern (leer = Standardpreis)" data-pr="${i.id}" class="admprice">${i.was || i.price}</span> CC · gratis (Admin)` : i.excl && !own ? (i.excl === 'weekly' ? L('Belohnung der Wochenaufgabe') : L('Cloudy+-Monatsitem')) : own ? L('Gekauft') : i.deal ? `<s>${i.was}</s> <b class="pr">${cc(i.price)}</b>` : `<b class="pr">${cc(i.price)}</b>`;
      const main = own && i.cat === 'emote' ? `<button class="btn ghost" disabled title="${L('Im Spiel B gedrückt halten und das Emote wählen')}">${L('Im Spiel: Taste B')}</button>` : own ? `<button class="btn ${on ? 'ghost' : ''}" data-eq="${i.id}" data-cat="${i.cat}">${on ? 'Ablegen' : 'Anlegen'}</button>` : i.excl ? `<button class="btn ghost" disabled>${i.excl === 'weekly' ? L('Nur als Belohnung') : L('Nur mit Cloudy+')}</button>` : i.plus || i.owner ? `<button class="btn ghost" disabled>${i.plus ? L('Kommt mit Cloudy+') : 'Owner'}</button>` : canPay(i.price) ? `<button class="btn" data-buy="${i.id}">Kaufen</button>` : `<button class="btn ghost" disabled>${L('Dir fehlen')} ${i.price - shop.coins} CC</button>`;
      const ic = (attr, label, d) => `<button class="shic" ${attr} title="${label}" aria-label="${label}: ${escL(L(i.name))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></button>`;
      const tools = ic(`data-try="${i.id}"`, i.cat === 'emote' ? L('Ansehen') : L('Anprobieren'), 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z') + (own && i.dye ? ic(`data-dye="${i.id}"`, L('Färben'), 'M12 3c4 5 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 2-6 6-11z') : '') + (own && i.cat !== 'emote' && !shop.admin && !i.custom && !i.plus && !i.owner ? ic(`data-gift="${i.id}"`, L('Verschenken'), 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7S9 2.5 7 4.5 12 7 12 7s3-4.5 5-2.5S12 7 12 7') : '');
      return `<div class="glass shi ${on ? 'sel' : ''} ${own ? 'own' : ''}" data-card="${i.id}" style="--c1:${col[0]};--c2:${col[1]}"><div class="shtags">${i.deal && !own ? `<span class="dealtag">−${i.deal}%</span>` : ''}${on ? `<span class="shtag on">${L('Angelegt')}</span>` : ''}${anim ? `<span class="shtag">${L('Animiert')}</span>` : ''}</div><div class="shtools">${tools}</div><div class="i3h" data-i3="${i.id}"></div>
        <div class="shinfo"><b ${shop.admin ? `contenteditable="plaintext-only" spellcheck="false" title="Admin: Namen anklicken und ändern" data-rn="${i.id}"` : `title="${escL(L(i.name))}"`}>${shop.admin ? i.name : L(i.name)}</b><small>${price}</small>${FX_INFO[i.cat] ? `<small class="muted">${L(FX_INFO[i.cat])}</small>` : ''}${i.cat === 'pet' && own ? petLvHtml(i.id) : ''}</div>${main}
        ${shop.admin && !i.plus && !i.owner ? `<button class="btn ghost adm ${i.hidden ? 'tagon' : ''}" data-hide="${i.id}|${i.hidden ? 0 : 1}" title="Admin: ${i.hidden ? 'Wieder im Shop anzeigen' : 'Im Shop verstecken (niemand kann es mehr kaufen)'}">${i.hidden ? 'Versteckt – zeigen' : 'Verstecken'}</button>` : ''}${shop.admin && i.custom ? `<button class="btn ghost adm" data-ci-del="${i.id}">Löschen</button>` : ''}</div>`;
    };
    window.__shopCard = card;
    { let dl = $('#shopDeals'); if (!dl) { dl = document.createElement('div'); dl.id = 'shopDeals'; sub.before(dl); } dl.innerHTML = itemTab || shopTab === 'bundles' ? dealsHtml() : ''; cd(); clearInterval(cdT); if (dl.innerHTML) cdT = setInterval(() => { if (!document.hidden && $('#dealCd')) cd(); else if (!$('#dealCd')) clearInterval(cdT); }, 1000); }
    if (itemTab) { const L0 = fl(shopTab); box.innerHTML = L0.length ? `<div class="row shrow">${L0.map(i => card(i, i.cat)).join('')}</div>` : `<p class="muted shempty">${qq ? L('Nichts gefunden.') : shopFilt === 'own' ? L('Hier besitzt du noch nichts.') : shopFilt === 'new' ? L('Du hast schon alles aus dieser Kategorie 🎉') : L('Hier gibt es gerade nichts.')}</p>`; }
    else if (shopTab === 'bundles') box.innerHTML = bundlesHtml() || `<p class="muted shempty">${L('Gerade gibt es keine Pakete.')}</p>`;
    else if (shopTab === 'lim') box.innerHTML = limHtml();
    else box.innerHTML = '';
    if (shopTab === 'plus') { try { window.paintPlusTab && window.paintPlusTab(shop, card); } catch (e) { console.warn(e); } }
    wireLim();
    wireBundles();
    // 3D-Vorschauen erst bauen, wenn sie ins Bild scrollen (sonst hunderte 3D-Elemente auf einmal = Ruckeln)
    if (window._i3io) window._i3io.disconnect();
    const mk = h => { if (h._done) return; h._done = 1; try { const w = item3d(h.dataset.i3); h.appendChild(w); i3s.add(w.firstChild); } catch {} };
    if ('IntersectionObserver' in window) { const io = window._i3io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { mk(e.target); io.unobserve(e.target); } }), { root: null, rootMargin: '300px 0px' }); $$('#shopItems [data-i3], #shopPlus [data-i3], #shopDeals [data-i3]').forEach(h => io.observe(h)); }
    else $$('#shopItems [data-i3], #shopPlus [data-i3], #shopDeals [data-i3]').forEach(mk);
    $$('[data-pr]').forEach(b => { b.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); b.blur(); } }; b.onblur = async () => { const t = b.textContent.replace(/[^0-9]/g, ''), it = shop.catalog.find(c => c.id === b.dataset.pr); if (!it) return; if (t !== '' && +t === it.price) { b.textContent = it.price; return; } const r = await window.cloudy.shopPrice({ id: it.id, price: t === '' ? null : +t }); if (r.state) { shop = r.state; window.shopCatalog = shop.catalog; } $('#shopMsg').textContent = r.ok ? '' : L(r.error); paintShop(); }; });
    $$('[data-rn]').forEach(b => { b.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); b.blur(); } }; b.onblur = async () => { const n = b.textContent.trim(), it = shop.catalog.find(c => c.id === b.dataset.rn); if (!it || n === it.name) return; const r = await window.cloudy.shopRename({ id: it.id, name: n }); if (r.state) { shop = r.state; window.shopCatalog = shop.catalog; } $('#shopMsg').textContent = r.ok ? '' : L(r.error); paintShop(); }; });
    $$('[data-hide]').forEach(b => b.onclick = async () => { const [id, on] = b.dataset.hide.split('|'); const r = await window.cloudy.shopHide({ id, on: on === '1' }); if (r.state) { shop = r.state; window.shopCatalog = shop.catalog; } $('#shopMsg').textContent = r.ok ? '' : L(r.error); paintShop(); });
    $$('[data-ci-del]').forEach(b => b.onclick = async () => { if (confirm((shop.catalog.find(c => c.id === b.dataset.ciDel) || {}).name + ' – ' + L('Löschen') + '?')) { const r = await window.cloudy.itemDelete(b.dataset.ciDel); if (r.state) shop = r.state; paintShop(); } });
    $$('[data-gift]').forEach(b => b.onclick = async () => {
      const it = shop.catalog.find(c => c.id === b.dataset.gift); if (!it) return;
      const to = await askText(L('Wem möchtest du das schenken? (Benutzername)') + ' – ' + it.name); if (!to || !to.trim()) return;
      if (!confirm(L('Wirklich verschenken?') + ' ' + it.name + ' → ' + to.trim())) return;
      const r = await window.cloudy.shopGift({ to: to.trim(), id: it.id }); if (r.state) { shop = r.state; window.shopCatalog = shop.catalog; }
      $('#shopMsg').textContent = r.ok ? L('Geschenk gesendet an') + ' ' + r.to + ' 🎁' : L(r.error); paintShop();
    });
    $$('[data-buy]').forEach(b => b.onclick = async () => { if (b.disabled) return; b.disabled = true; const r = await act(window.cloudy.shopBuy(b.dataset.buy)); if (r && r.ok) buySound(); });
    $$('[data-try]').forEach(b => b.onclick = () => startTry([b.dataset.try]));
    $$('#p-shop [data-card]').forEach(c => c.onclick = e => { if (!e.target.closest('button,[contenteditable]')) startTry([c.dataset.card]); });
    $$('[data-dye]').forEach(b => b.onclick = () => dyeBox(b.dataset.dye));
    $$('[data-eq]').forEach(b => b.onclick = () => equip(b.dataset.cat, shop.equip[b.dataset.cat] === b.dataset.eq ? null : b.dataset.eq));
    if (window.setLang) window.setLang(document.documentElement.lang || 'de');
  }
  async function paintCl() {
    const el = $('#shopCl'); if (!el) return;
    const c = await window.cloudy.clientStatus(version), L2 = x => L(x); let msg, btn = '', cls = '';
    if (building || c.building) { msg = buildStatus || 'Die Client-Mod wird gebaut …'; }
    else if (!c.jar || !c.cosmetics) { // wird automatisch eingerichtet und aktuell gehalten – kein manuelles Herunterladen mehr
      if (c.src && c.supported.includes(bvr(version)) && !autoTried[version] && !buildLog) { autoTried[version] = true; setTimeout(buildCl, 300); }
      msg = buildLog ? 'Die Client-Mod konnte nicht automatisch eingerichtet werden.' : 'Die Client-Mod wird automatisch eingerichtet …';
      btn = buildLog ? '<button class="btn" id="clBuild">Erneut versuchen</button>' : (c.src ? '' : '<span class="muted">Quellen fehlen – installiere die komplette Cloudy-Version neu.</span>');
    }
    else if (!c.supported.includes(bvr(version))) { msg = `Für Minecraft ${version} gibt es im Spiel noch keine Cosmetics. Sie laufen in 1.21.4 und 26.1 bis 26.4.1.`; btn = `<button class="btn" id="clVer">Auf 1.21.4 wechseln</button>`; }
    else { msg = `✓ Cloudy Client ist installiert und wird automatisch aktuell gehalten. Deine Cosmetics erscheinen in Minecraft ${version}.`; cls = 'ok'; }
    el.style.display = cls === 'ok' ? 'none' : ''; // Alles in Ordnung: kein Client-Kasten im Shop. Updates laufen nur ueber das Update-System; hier erscheint nur noch ein Hinweis, wenn etwas nicht stimmt.
    el.innerHTML = `<div style="font-weight:700">${L2(msg)}</div>${buildLog ? `<small class="muted" style="white-space:pre-wrap;word-break:break-all">${esc(buildLog)}</small>` : ''}${btn}`;
    const b = $('#clBuild'); if (b) b.onclick = buildCl;
    const v = $('#clVer'); if (v) v.onclick = () => { version = '1.21.4'; st.set('version', version); paintVersion(); paintCl(); };
    if (window.setLang) window.setLang(document.documentElement.lang || 'de');
  }
  const autoTried = {}; let building = false, buildStatus = '', buildLog = '';
  async function buildCl() {
    building = true; buildLog = ''; buildStatus = 'Starte Bau …'; paintCl();
    const r = await window.cloudy.clientBuild(version); building = false; buildStatus = '';
    buildLog = r.ok ? '' : (r.error + '\n' + (r.log || '')); paintCl();
  }
  window.cloudy.on('clientBuild', d => { if (d.status) buildStatus = d.status; if (d.line) buildLog = d.line; paintCl(); });
  function buySound() { if (window.cloudySnd) window.cloudySnd('buy'); }
  async function act(p) { const r = await Promise.resolve(p).catch(() => null) || { ok: false, error: 'Das hat nicht geklappt.' }; if (r.state) { shop = r.state; window.shopCatalog = shop.catalog; } $('#shopMsg').textContent = r.ok ? '' : L(r.error); paintShop(); return r; }
  async function equip(cat, id) {
    const had = !!shop.equip.cape, r = await act(window.cloudy.shopEquip({ cat, id }));
    if (cat === 'cape' && r.ok) { if (id && ITEMS[id] && ITEMS[id].raw) await window.cloudy.capeSave(await rawCape(id), had ? 'shop' : 'first'); else if (id && ITEMS[id] && ITEMS[id].img) await window.cloudy.capeClear(had ? 'item' : 'first'); else if (id) await window.cloudy.capeSave(await capeTexHi(id), had ? 'shop' : 'first'); else await window.cloudy.capeClear('shop'); $('#shopMsg').textContent = L('Umhang gesetzt – gilt beim nächsten Spielstart (mit der Cloudy-Client-Mod).'); }
  }
  { const cat = $('#ciCat'), add = $('#ciAdd'); if (cat) {
    cat.onchange = () => { $('#ciSky').style.display = cat.value === 'sky' ? 'inline-flex' : 'none'; };
    add.onclick = async () => { const r = await window.cloudy.itemAdd({ name: $('#ciName').value, cat: cat.value, price: $('#ciPrice').value, sky: [$('#ciC1').value, $('#ciC2').value] }); $('#ciMsg').textContent = r.ok ? 'Item erstellt ✓' : (r.error || ''); if (r.ok) { $('#ciName').value = ''; if (r.state) shop = r.state; paintShop(); } };
  } }
  $('#shopFriends').onclick = () => { if (window.go) window.go('friends'); };
  $('#shopDaily').onclick = async () => { const r = await act(window.cloudy.shopDaily()); if (r.ok) $('#shopMsg').textContent = L('+50 CC Tagesbonus ✓'); };
  async function refresh() { shop = await window.cloudy.shopState(); if (shop) window.shopCatalog = shop.catalog; skins = await window.cloudy.skinList(); if (!skins.length) { try { const nm = (window.who && who()) || ''; if (nm) { await window.cloudy.skinAddName(nm); skins = await window.cloudy.skinList(); } } catch {} } sel = st.get('skinSel', sel); if (!skins.find(s => s.id === sel)) sel = skins[0] ? skins[0].id : ''; paintShop(); setTimeout(() => { try { window.pushHead(); } catch {} }, 1500); }
  // Kopf des gewählten Skins (32×32) – steht im Chat vor den Nachrichten; wird auch an den Konto-Server geschickt, damit Freunde ihn sehen
  window.cloudyHeadMine = () => {
    try { const c = st.get('chatPfp', ''); if (c) return c; } catch {}
    try { const sk = (skins || []).find(x => x.id === sel) || (skins || [])[0], im = sk && load(sk.data); if (!im || !im.complete || !im.naturalWidth) return null;
      const cv = document.createElement('canvas'); cv.width = cv.height = 32; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(im, 8, 8, 8, 8, 0, 0, 32, 32); if (im.naturalHeight >= 64) g.drawImage(im, 40, 8, 8, 8, 0, 0, 32, 32); return cv.toDataURL('image/png'); } catch { return null; }
  };
  let headSent = '';
  window.pushHead = () => { const h = window.cloudyHeadMine && window.cloudyHeadMine(); if (!h || h === headSent) return; headSent = h; try { window.cloudy.frApi({ method: 'POST', path: '/avatar', body: { img: h } }); } catch {} };
  window.paintAll = () => { setTimeout(() => { try { window.pushHead(); } catch {} }, 400); if (disc) paintDisc(); if (shop) { paint3d(eqView()); paintHero(); } $$('#skGrid .sk').forEach(el => { const s = skins.find(x => x.id === el.dataset.id); if (s) paintHead(el.querySelector('canvas'), s); }); };
  window.onLoggedIn = refresh;
  let lastShop = '';
  // Neues Limited (Item oder Paket) → Hinweis im Launcher (und Desktop-Benachrichtigung, wenn Cloudy nicht im Vordergrund ist)
  function limNews(n) {
    try {
      if (!n || n.admin) return;
      const cur = [...(n.limited || []).filter(l => l.over !== true && l.left !== 0).map(l => ({ k: 'i:' + l.id + ':' + (l.until || l.t || ''), name: l.name || l.id })),
        ...(n.bundles || []).filter(b => (b.stock || b.until) && !b.hidden && !b.over).map(b => ({ k: 'b:' + b.id + ':' + (b.until || ''), name: '🎁 ' + b.name }))];
      let seen = null; try { seen = JSON.parse(localStorage.getItem('cloudy.limSeen') || 'null'); } catch {}
      try { localStorage.setItem('cloudy.limSeen', JSON.stringify(cur.map(x => x.k))); } catch {}
      if (!Array.isArray(seen)) return;
      const fresh = cur.filter(x => !seen.includes(x.k)); if (!fresh.length || document.getElementById('limToast')) return;
      const names = fresh.map(x => x.name).join(', '), t = document.createElement('div'); t.id = 'limToast'; t.className = 'updt';
      t.innerHTML = `<span>⏳ ${L('Neues Limited im Shop')}: <b>${escL(names)}</b></span> <button class="btn" style="height:30px;padding:0 12px;margin-left:10px">${L('Zum Shop')}</button> <button class="btn ghost" style="height:30px;padding:0 10px">✕</button>`;
      document.body.appendChild(t); const bs = t.querySelectorAll('button');
      bs[0].onclick = () => { t.remove(); try { window.go('shop'); window.shopGoTab('lim'); } catch {} }; bs[1].onclick = () => t.remove(); setTimeout(() => t.remove(), 20000);
      if (!document.hasFocus() && window.cloudy.notify) window.cloudy.notify({ title: 'Cloudy', body: '⏳ ' + L('Neues Limited im Shop') + ': ' + names, kind: 'limited' });
    } catch {}
  }
  const pollShop = async () => { if (document.hidden) return; try { const n = await window.cloudy.shopState(); if (!n) return; limNews(n); const sig = JSON.stringify([n.coins, n.owned, n.equip, n.catalog.map(c => [c.name, c.price]), n.limited, n.bundles, n.dye]); shop = n; window.shopCatalog = n.catalog; if (sig !== lastShop) { lastShop = sig; if ($('#p-shop').classList.contains('on')) paintShop(); else paintCoins(); } else paintCoins(); } catch {} }; // alle 15 s: Coins, Items, Namen vom Server (Admin-Änderungen, Geschenke) ohne Neustart
  window.pollShop = pollShop;
  setInterval(pollShop, 15000); window.addEventListener('focus', pollShop);
  window.cloudy.on('coins', d => { shop = d.state; paintShop(); const m = $('#shopMsg'); if (m) m.textContent = `+${d.gain} CC ${L('fürs Spielen')} ✓`; });
  const ps = window.paintSub; window.paintSub = p => { if (ps) ps(p); if (p === 'shop') refresh(); if (p === 'skins') loadSkins(); }; // jedes Öffnen der Seiten lädt sie neu
  const iv = setInterval(() => { if (shop) paintCoins(); }, 5000); void iv;
  document.addEventListener('visibilitychange', () => { if (!document.hidden && shop) { loop3(); loopI3(); } });
})();
