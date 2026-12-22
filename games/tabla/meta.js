Hub.add({
  id: 'tabla', name: 'Табла', text: 'Обикновена, гюлбара и тапа', color: '#5a2509', theme: '#5a2509',
  css: 'games/tabla/tabla.css', files: ['games/tabla/engine.js', 'games/tabla/nets.js', 'games/tabla/bot.js', 'games/tabla/app.js'],
  art: (() => {
    const pul = (x, y, w) => `<ellipse cx="${x}" cy="${y + 4}" rx="14" ry="13" fill="#3b1604" opacity=".5"/><circle cx="${x}" cy="${y}" r="13.500" fill="${w ? '#fff8ec' : '#1d1a22'}"/><circle cx="${x}" cy="${y}" r="8" fill="none" stroke="${w ? '#d8c4a2' : '#57505f'}" stroke-width="2"/>`;
    const zar = (t, col, pips) => `<g transform="${t}"><rect width="32" height="32" rx="5" fill="#fff" stroke="#e6d8c0"/>${pips.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.200" fill="${col}"/>`).join('')}</g>`;
    return Hub.svg(`<path d="M-600-300h1400v460H-600z" fill="#d99a55"/>${Array.from({ length: 34 }, (_, i) => `<path d="M${(i - 14) * 34 - 2} 142h34l-17-98z" fill="${i % 2 ? '#fbe6c0' : '#8a4117'}"/>`).join('')}
      ${[[15, 128, 0], [15, 102, 0], [15, 76, 0], [83, 128, 1], [83, 102, 1], [185, 128, 1], [185, 102, 1], [185, 76, 1], [185, 50, 1]].map(a => pul(...a)).join('')}
      ${zar('translate(98 20) rotate(-14)', '#c8102e', [[8, 8], [24, 8], [8, 16], [24, 16], [8, 24], [24, 24]])}${zar('translate(136 26) rotate(12)', '#1d1a22', [[8, 8], [24, 8], [16, 16], [8, 24], [24, 24]])}`);
  })()
});
