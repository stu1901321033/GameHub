/* Рисунки за „Върколак“: портрет за всяка роля и къщите на селото. Всичко е рисувано за сайта. */
(function () {
  const P = (d, f, x = '') => `<path d="${d}" fill="${f}" ${x}/>`, C = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`, L = (d, c, w = 3) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const INK = '#07070f', GOLD = '#dba84a', RED = '#b3152f', LIN = '#ece2d0';
  // Тяло с риза и шевица, лице.
  const body = c => P('M12 120q0-34 26-40h24q26 6 26 40z', c) + P('M42 80h16l-3 40H45z', LIN) + [90, 100, 110].map(y => P(`M50 ${y - 4}l4 4-4 4-4-4z`, RED)).join('');
  const face = (sk = '#e4d0bd', eye = INK) => P('M43 66h14v18q-7 6-14 0z', '#b3988a') + `<ellipse cx="50" cy="54" rx="16" ry="19" fill="${sk}"/>` + C(44, 53, 1.9, eye) + C(56, 53, 1.9, eye) + L('M46 64q4 2.500 8 0', '#9c4a35', 1.8);
  const wolf = (f, e = GOLD) => P('M28 62l3-42 14 14h10l14-14 3 42q-2 16-22 26-20-10-22-26z', f) + P('M35 31l1 11 6-5zM65 31l-1 11-6-5z', '#4a2c58') + P('M37 51l9 4-8 3zM63 51l-9 4 8 3z', e) + P('M43 68q7-4 14 0l-7 7z', INK) + L('M41 78l3 4 3-4 3 4 3-4 3 4 3-4', LIN, 2);
  const HAT = {
    none: P('M34 52q-2-20 16-20t16 20q-4-10-16-10t-16 10z', '#5a3820'),
    scarf: c => P('M50 28q-23 2-20 34 3 8 8 10-6-28 12-30 18 2 12 30 5-2 8-10 3-32-20-34z', c) + P('M44 74l6 6 6-6 6 14-12-4-12 4z', c),
    kalpak: c => P('M31 46q-3-27 19-27t19 27q-19-7-38 0z', c),
    hood: c => P('M50 20Q22 24 26 70l10 12q-8-38 14-42 22 4 14 42l10-12Q78 24 50 20z', c),
    witch: c => P('M22 45q28-12 56 0-10-6-14-8L54 6 36 37q-8 3-14 8z', c) + P('M37 35q13-5 26 0l1 4q-14-4-28 0z', GOLD),
    top: c => P('M35 14h30v26H35z', c) + P('M26 38h48v6H26z', c) + P('M35 32h30v5H35z', RED),
    crown: c => P('M33 40l-2-20 10 9 9-13 9 13 10-9-2 20q-17-5-34 0z', c),
    straw: c => P('M20 44q30-14 60 0-30-6-60 0z', c) + P('M36 38q0-18 14-18t14 18q-14-4-28 0z', c),
    helmet: c => P('M33 45q-1-24 17-24t17 24q-17-5-34 0z', c) + C(50, 31, 5, '#fff3b0'),
    curls: c => [[34, 42], [40, 34], [50, 31], [60, 34], [66, 42], [33, 51], [67, 51]].map(([x, y]) => C(x, y, 7, c)).join(''),
    jest: c => P('M50 24Q36 14 24 34l10 14q16-8 32 0l10-14Q64 14 50 24z', c) + P('M50 24Q64 14 76 34L66 48q-8-4-16-4z', GOLD) + C(23, 35, 4, GOLD) + C(77, 35, 4, RED),
    slick: P('M34 52q-3-22 16-22t16 22q-5-10-10-13l-6 6-6-6q-6 3-10 13z', '#17131b')
  };
  const beard = c => P('M35 58q15 6 30 0 0 24-15 28-15-4-15-28z', c) + L('M45 66q5 3 10 0', '#8d4a38', 1.8);
  const fangs = P('M45 65l2 5 2-5zM51 65l2 5 2-5z', '#fff'), stache = c => P('M50 61q-8-3-13 3 8 4 13 0 5 4 13 0-5-6-13-3z', c);
  const PROP = {
    pitch: L('M82 118V52M74 40v10q0 5 8 5t8-5V40M82 40v14', '#a9672f', 3.5), orb: C(50, 103, 15, '#8fd3ff') + C(45, 98, 4, '#fff') + L('M35 118h30', GOLD, 4),
    scroll: P('M70 84h20v28H70z', LIN) + L('M74 91h12M74 97h12M74 103h8', '#8b8379', 2), eye: P('M66 100q12-13 24 0-12 13-24 0z', LIN) + C(78, 100, 5, '#23577d') + C(78, 100, 2, INK),
    lens: L('M84 104l8 10', '#a9672f', 5) + C(76, 95, 11, GOLD) + C(76, 95, 8, '#bfe6ff'), rose: L('M80 118V94', '#3f9b4f', 3) + C(80, 88, 8, RED) + L('M77 88q3-5 6 0t-6 2', '#7d0a1d', 1.6),
    flag: L('M82 118V70', '#a9672f', 3.5) + P('M82 70l-20 7 20 8z', RED), shield: P('M66 86q12 0 14-5 2 5 14 5 0 22-14 30-14-8-14-30z', '#5d7fa8') + P('M80 81q2 5 14 5 0 22-14 30z', '#466387'),
    herb: L('M80 118V88M80 104l-9-8M80 98l9-8', '#3f9b4f', 3) + C(70, 94, 5, '#58b368') + C(90, 88, 5, '#58b368') + C(80, 84, 6, '#58b368'), potion: P('M74 82h10v9l8 16q1 9-13 9t-13-9l8-16z', '#cfe9ff') + P('M69 102h20l3 6q1 8-13 8t-13-8z', '#b04ad8') + P('M73 78h12v5H73z', '#a9672f'),
    sword: P('M78 60h6v40h-6z', '#d7dde8') + P('M70 98h22v5H70zM78 103h6v12h-6z', GOLD), scales: L('M80 116V80M66 84h28M66 84l-5 14h10zM94 84l-5 14h10z', GOLD, 2.5), gun: P('M66 112l22-46 6 3-20 46z', '#7a4a22') + P('M80 82l12-26 3 2-10 27z', '#4b5160'),
    dog: P('M66 118V98l3-10 6 6h8l6-6 3 10v20z', '#a9672f') + C(75, 101, 1.8, INK) + C(84, 101, 1.8, INK) + C(79.5, 107, 2.6, INK), spots: C(40, 45, 2.6, '#7ba04a') + C(61, 60, 3, '#7ba04a') + C(57, 43, 2, '#7ba04a') + C(39, 62, 2, '#7ba04a'), cane: L('M82 118V84q0-9 8-9t8 8', '#7a4a22', 4),
    fan: P('M80 112L62 88q18-14 36 0z', '#ff9db4') + L('M80 112L70 86M80 112V82M80 112l10-26', '#c8506e', 1.6), pick: L('M80 118V80', '#a9672f', 4) + L('M64 90q16-16 32 0', '#8b93a7', 5), moon: P('M88 80a14 14 0 1 0 6 24 15 15 0 0 1-6-24z', '#ffe7a3'),
    heart: P('M80 112Q62 98 65 88q6-9 15 0 9-9 15 0 3 10-15 24z', '#ff5d7a'), broom: L('M82 60v36', '#a9672f', 3.5) + P('M75 94h14l5 24H70z', '#e0b04a'), sack: P('M66 94q-6 22 14 24 20-2 14-24-8-6-9-10H75q-1 4-9 10z', '#b88b52') + L('M73 86h14', '#6b4a22', 3), pliers: L('M72 116l14-32M90 116L76 84M76 84q-2-8 3-11M86 84q2-8-3-11', '#aeb7c8', 4),
    wheel: `<circle cx="80" cy="101" r="14" fill="none" stroke="#a9672f" stroke-width="4"/>` + L('M80 87v28M66 101h28M70 91l20 20M90 91l-20 20', '#a9672f', 2), monocle: `<circle cx="56" cy="53" r="6" fill="none" stroke="${GOLD}" stroke-width="2"/>` + L('M61 57l3 18', GOLD, 1.5), glove: P('M70 116V94l5-10 3 8 3-10 4 10 4-8 2 12-2 20z', LIN),
    mug: P('M68 88h18v28H68z', '#d99a55') + P('M66 84h22v8H66z', '#fff') + L('M87 95h7v13h-7', '#d99a55', 4), stone: P('M64 118V92q0-12 14-12t14 12v26z', '#8b93a7') + L('M78 88v14M72 93h12', '#5c6479', 3), knife: P('M76 62q10 10 8 34h-8z', '#d7dde8') + P('M75 96h10v18H75z', '#5a2509'),
    tray: P('M62 98h36v5H62z', '#d7dde8') + P('M74 78h10l-2 12h-2v7h-2v-7h-2z', RED), cleaver: P('M66 70h24v22H66z', '#d7dde8') + P('M84 92h6v24h-6z', '#5a2509'), bat: P('M80 96q-6-10-18-8 6 5 5 13 8-3 13 4 5-7 13-4-1-8 5-13-12-2-18 8z', '#3b2f52'),
    card: `<g transform="rotate(12 80 98)">` + P('M69 82h22v32H69z', LIN) + P('M80 90l5 8-5 8-5-8z', RED) + '</g>', gusla: P('M74 118q-10-8-2-18-4-9 6-12h4q10 3 6 12 8 10-2 18z', '#a9672f') + L('M80 88V62', '#7a4a22', 4) + L('M79 70v44M81.500 70v44', LIN, .9), claw: L('M72 84l-4 26M81 82l-2 30M90 84l1 26', RED, 4)
  };
  // роля: [дреха, шапка, цвят, предмет, добавка, кожа, очи]
  const H = (h, c) => typeof HAT[h] === 'function' ? HAT[h](c) : HAT[h];
  const WHO = {
    selyanin: ['#8a5a2b', 'straw', '#e3b84f', 'pitch'], yasnovidka: ['#5b3a9c', 'scarf', '#7f55d1', 'orb'], prorok: ['#7d6a4d', 'hood', '#a08a66', 'scroll', beard('#cfc8bc')], lovveshtitsi: ['#2f3d4f', 'top', '#1b2430', 'lens'], dete: ['#2c8c99', 'none', '', 'eye'],
    nablyudatel: ['#38506b', 'hood', '#4d6b8c', 'lens'], misrouz: ['#a3204c', 'curls', '#8c2f1c', 'rose'], vodach: ['#6a7a2f', 'kalpak', '#2b2430', 'flag', stache('#2b2430')], pazitel: ['#466387', 'helmet', '#7f93b3', 'shield'], lechitel: ['#2f7a45', 'straw', '#a8c070', 'herb', beard('#9a7b56')],
    magyosnitsa: ['#4b2a6e', 'curls', '#d8882a', 'potion'], spasitel: ['#b3862a', 'crown', '#d7dde8', 'sword'], advokat: ['#1d1a22', 'curls', '#e6e0d4', 'scales'], lovets: ['#46602c', 'kalpak', '#7a4a22', 'gun', stache('#5a3820')], kinolog: ['#7b4b2a', 'straw', '#c98d3c', 'dog'],
    prokazhen: ['#5c6b45', 'hood', '#7e8f61', '', PROP.spots, '#d9cf9a'], starets: ['#6e6257', 'none', '', 'cane', beard('#eee9df')], printsesa: ['#d05a86', 'crown', GOLD, 'fan'], minyor: ['#4e5463', 'helmet', '#e0a12a', 'pick'], syanka: ['#232845', 'hood', '#161a33', 'moon', '', '#59608a', '#ffe7a3'],
    tsiganka: ['#c2571a', 'scarf', '#e0342f', 'heart'], veshtitsa: ['#2f4a3a', 'witch', '#1c2f25', 'broom', '', '#b9cf8b'], kradets: ['#2b2e38', 'slick', '', 'sack', P('M33 48h34v10H33z', '#17131b') + C(44, 53, 2, LIN) + C(56, 53, 2, LIN)], zabolekar: ['#d9e6ea', 'none', '', 'pliers', P('M37 60h26v12q-13 8-26 0z', '#9fd0dc')], kolar: ['#80552e', 'straw', '#b9893f', 'wheel', beard('#7a4a22')],
    lentili: ['#254d72', 'top', '#17131b', 'glove', PROP.monocle], lord: ['#5a5f6b', 'top', '#3a3f4b', 'cane', stache('#cfc8bc')], hanjiya: ['#a8522a', 'none', '', 'mug', stache('#5a3820')], martvets: ['#6f8a7a', 'none', '', 'stone', '', '#a9c4b0'],
    varkolak: ['#3a4377', 'w', '#6973b0', 'claw'], cheren: ['#2a1838', 'w', '#4a2f63', 'orb', '', '', '#d58bff'], ubiets: ['#17131b', 'hood', '#2b2430', 'knife', '', '#e0b48c'], alfa: ['#5a0f1c', 'w', '#8b93a7', 'claw', H('crown', GOLD).replace('M33 40', 'M33 30').replace('l-2-20', 'l-3-18'), '', '#ff4a3d'],
    vampir: ['#17131b', 'slick', '', 'bat', fangs, '#e9e3ee', RED], ikonom: ['#1d1a22', 'slick', '', 'tray', stache('#17131b')], mesar: ['#e6ddd0', 'kalpak', '#d9d0c2', 'cleaver', stache('#5a3820')], nosferatu: ['#2b2f2a', '', '', 'bat', fangs + P('M34 52L22 38l12 6zM66 52l12-14-12 6z', '#cdd3b8'), '#cdd3b8', RED], zhoker: ['#6a1fa0', 'jest', RED, 'card'], bard: ['#1f7f7a', 'kalpak', '#c8102e', 'gusla']
  };
  const BG = { good: '#1f474d', wolf: '#5e0d1e', alfa: '#5e0d1e', vamp: '#331440', nosf: '#2c3622', joker: '#7a4a14', bard: '#7a4a14' };
  function portrait(r) {
    const [coat, hat, hc, prop, x = '', sk, eye] = WHO[r];
    return `<svg class="por" viewBox="0 0 100 120" aria-hidden="true"><path d="M0 0h100v120H0z" fill="${BG[Varkolak.team(r)]}"/><circle cx="50" cy="54" r="38" fill="#fff" opacity=".13"/>${body(coat)}${hat === 'w' ? wolf(hc, eye || GOLD) + x : face(sk || undefined, eye || undefined) + (hat === 'hood' || hat === 'scarf' ? x + H(hat, hc) : (hat ? H(hat, hc) : '') + x)}${PROP[prop] || ''}</svg>`;
  }
  /** Допълнителната карта „Кмет“: верига с медальон. */
  const mayor = `<svg class="por" viewBox="0 0 100 120" aria-hidden="true"><path d="M0 0h100v120H0z" fill="#17121b"/><path d="M6 6h88v108H6z" fill="none" stroke="${GOLD}" stroke-width="2"/>${[[24, 22], [27, 37], [33, 51], [41, 63], [76, 22], [73, 37], [67, 51], [59, 63]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="none" stroke="${GOLD}" stroke-width="3.500"/>`).join('')}${C(50, 82, 20, GOLD)}${C(50, 82, 16, RED)}${P('M50 69l3.800 8.600 9.200.8-7 6.200 2.100 9.100-8.100-4.800-8.100 4.800 2.100-9.100-7-6.200 9.200-.8z', LIN)}</svg>`;
  // Къща: четири покрива; лампата свети, докато играчът е жив.
  const WALL = ['#8f8794', '#7f7785', '#9a92a0', '#746c7a'], ROOF = ['#2c1f2e', '#3a1622', '#26202f', '#331b1b'];
  function house(i, st) {
    const k = i & 3, r = [`M4 34L40 6l36 28z`, `M2 36L18 10h44l16 26z`, `M6 34L30 8h20l24 26z`, `M2 35Q40-6 78 35z`][k], up = (i >> 2) & 1;
    if (st === 'dead') return `<svg viewBox="0 0 80 70" aria-hidden="true">${P('M10 70V36h60v34z', '#39406f')}${P(r, '#262c57')}${P('M30 70V52h16v18z', '#1a1f45')}${L('M17 44l12 11M29 44L17 55M51 44l12 11M63 44L51 55', '#5d66a3', 3)}</svg>`;
    const lamp = st === 'foe' ? '#ff4a3d' : st === 'day' ? '#3c4658' : GOLD;
    return `<svg viewBox="0 0 80 70" aria-hidden="true">${up ? P('M56 6h9v20h-9z', '#6b4a3a') : ''}${P('M10 70V34h60v36z', WALL[(i + (i >> 2)) & 3])}${P(r, ROOF[(i * 3 + (i >> 2)) & 3])}${P('M8 64h64v6H8z', '#4a4252')}${P('M32 70V50q8-7 16 0v20z', '#2a1a1c')}${C(45, 61, 1.4, GOLD)}<g class="lamp">${P('M16 42h12v13H16zM52 42h12v13H52z', lamp)}</g>${L('M22 42v13M16 48.500h12M58 42v13M52 48.500h12', '#2a1a1c', 1.6)}</svg>`;
  }
  const sky = `<svg class="hills" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true"><path class="h1" d="M0 60l50-26 44 22 60-40 58 34 70-30 54 28 64-24v96H0z"/><path class="h2" d="M0 84l40-14 60 18 70-26 66 24 74-20 90 22v32H0z"/></svg>`;
  window.VarkolakArt = { portrait, mayor, house, sky, WHO };
})();
