Hub.add({
  id: 'shah', name: 'Шах', text: 'С бот или с приятел', color: '#f0b429', theme: '#f0b429', dark: true,
  css: 'games/shah/shah.css', files: ['games/shah/engine.js', 'games/shah/bot.js', 'games/shah/app.js'],
  art: Hub.svg(`${Array.from({ length: 12 * 34 }, (_, n) => { const r = n / 34 | 0, k = n % 34; return (r + k) % 2 ? '' : `<path d="M${(k - 14) * 34 - 2} ${108 - r * 34}h34v34h-34z" fill="#fff3cf"/>`; }).join('')}
    <ellipse cx="106" cy="135" rx="50" ry="6" fill="#a06f05" opacity=".7"/><g transform="translate(46 4) scale(1.150)"><path d="M26 112h56v-9l-8-7c5-28 5-52-12-66-5-5-9-7-13-8l-4-11-8 11C27 29 18 46 13 58c-2 6 4 11 9 9l14-7c4 0 8-1 10-4 1 14-13 24-15 40l-5 7z" fill="#1d1a22"/><path d="M62 30c17 14 17 38 12 66h-9c5-28 4-50-9-68z" fill="#4a4354"/><circle cx="37" cy="37" r="3" fill="#f0b429"/><path d="M29 99h47" stroke="#f0b429" stroke-width="2.500"/></g>`)
});
