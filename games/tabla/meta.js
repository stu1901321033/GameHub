Hub.add({
  id: 'tabla', name: 'Табла', text: 'Обикновена, гюлбара и тапа', color: '#a8541f', theme: '#170d09',
  css: 'games/tabla/tabla.css', files: ['games/tabla/engine.js', 'games/tabla/nets.js', 'games/tabla/bot.js', 'games/tabla/fx.js', 'games/tabla/app.js'],
  glass: ['#4a2210', '#6b3413', '#2e150b', '#824318', '#3a1a0d'], at: [100, 134],
  art: (() => {
    const K = Hub.lead, tri = (i, up) => `<path d="M${i * 33 + 1} ${up ? -6 : 262}h33l-16.500 ${up ? 122 : -108}z" fill="${(i + up) % 2 ? '#7d1127' : '#d2bd93'}"/>`;
    const pul = (x, y, w) => `<circle cx="${x}" cy="${y}" r="14" fill="${w ? '#e9dfcc' : '#17121b'}" stroke="${K}" stroke-width="3"/><circle cx="${x}" cy="${y}" r="8" fill="none" stroke="${w ? '#a8998a' : '#6a6175'}" stroke-width="2"/>`;
    const zar = (t, pips, c) => `<g transform="${t}"><rect x="-19" y="-19" width="38" height="38" rx="5" fill="#e9dfcc" stroke="${K}" stroke-width="3"/>${pips.map(([x, y]) => `<circle cx="${x * 10}" cy="${y * 10}" r="3.800" fill="${c}"/>`).join('')}</g>`;
    return `<g stroke="${K}" stroke-width="3" stroke-linejoin="round">${[0, 1, 2, 3, 4, 5].map(i => tri(i, 1) + tri(i, 0)).join('')}</g>${[[51, 246, 0], [51, 219, 0], [51, 192, 0], [117, 246, 1], [117, 219, 1], [150, 246, 0], [84, 52, 1], [117, 40, 0], [117, 67, 0]].map(a => pul(...a)).join('')}
      ${zar('translate(77 138) rotate(-14)', [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]], '#9e1128')}${zar('translate(126 142) rotate(11)', [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], '#17121b')}`;
  })()
});
