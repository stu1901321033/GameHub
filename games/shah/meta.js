Hub.add({
  id: 'shah', name: 'Шах', text: 'С бот или с приятел', color: '#7a5fa8', theme: '#17131f',
  css: 'games/shah/shah.css', files: ['games/shah/engine.js', 'games/shah/bot.js', 'games/shah/sf.js', 'games/shah/fx.js', 'games/shah/app.js'],
  at: [100, 130],
  art: `<g stroke="${Hub.lead}" stroke-width="2.400">${Array.from({ length: 56 }, (_, n) => { const x = n % 7, y = n / 7 | 0; return `<path d="M${x * 32 - 12} ${y * 34 - 6}h32v34h-32z" fill="${(x + y) % 2 ? ['#3a2c5a', '#4b3a72', '#2c2147'][n % 3] : ['#b9aecb', '#d2c6da', '#9d90b5'][n % 3]}"/>`; }).join('')}</g>
    <path d="M0 0h200v268H0z" fill="url(#w-shahl)"/><g transform="translate(29 56) scale(1.640)"><path d="M26 112h56v-9l-8-7c5-28 5-52-12-66-5-5-9-7-13-8l-4-11-8 11C27 29 18 46 13 58c-2 6 4 11 9 9l14-7c4 0 8-1 10-4 1 14-13 24-15 40l-5 7z" fill="#0b090f" stroke="#e9dfcc" stroke-width="1.600" stroke-linejoin="round"/><path d="M62 30c17 14 17 38 12 66h-9c5-28 4-50-9-68z" fill="#3a3148"/><circle cx="37" cy="37" r="3.200" fill="#e0142f"/><path d="M29 99h47" stroke="#b3152f" stroke-width="3"/></g>`
});
