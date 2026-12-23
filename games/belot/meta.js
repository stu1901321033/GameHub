Hub.add({
  id: 'belot', name: 'Белот', text: 'С ботове или онлайн с приятели', color: '#b3152f', theme: '#17060b', big: true,
  css: 'games/belot/belot.css', files: ['games/belot/engine.js', 'games/belot/net.js', 'games/belot/bot.js', 'games/belot/top.js', 'games/belot/fx.js', 'games/belot/cloth.js', 'games/belot/app.js'],
  glass: ['#5e0d1e', '#7d1127', '#9e1128', '#430a17', '#b3152f', '#2c0911'], at: [100, 142],
  // Четирилистник с четирите бои.
  art: `<g stroke="${Hub.lead}" stroke-width="4"><circle cx="100" cy="98" r="33" fill="#120d17"/><circle cx="100" cy="186" r="33" fill="#120d17"/><circle cx="56" cy="142" r="33" fill="#d9ccb4"/><circle cx="144" cy="142" r="33" fill="#d9ccb4"/><path d="M100 116l26 26-26 26-26-26z" fill="#dba84a"/></g>
    <g fill="none" stroke="#6a6175" stroke-width="1.500"><circle cx="100" cy="98" r="28"/><circle cx="100" cy="186" r="28"/></g>${Hub.suit(3, 100, 97, 34, '#e9dfcc')}${Hub.suit(0, 100, 185, 34, '#e9dfcc')}${Hub.suit(2, 55, 143, 34, '#9e1128')}${Hub.suit(1, 145, 142, 34, '#9e1128')}<path d="M100 126l3.500 12.500L116 142l-12.500 3.500L100 158l-3.500-12.500L84 142l12.500-3.500z" fill="#fff3d2"/>`
});
