Hub.add({
  id: 'varkolak', name: 'Върколак', text: 'Селото срещу глутницата', color: '#0b0e29', theme: '#0b0e29',
  css: 'games/varkolak/varkolak.css', files: ['engine', 'bot', 'art', 'tajna', 'app'].map(f => `games/varkolak/${f}.js`),
  art: Hub.svg(`<path d="M-600-300h1400v460H-600z" fill="#1c2560"/><circle cx="132" cy="50" r="40" fill="#ffe7a3"/><circle cx="118" cy="36" r="6" fill="#f2d384"/><circle cx="153" cy="66" r="9" fill="#f2d384"/>
    <path d="M-600 96l80-30 60 26 80-34 70 30 90-26 60 24 60-22 70 26 60-28 60 30 60-26 60 24 80-30 90 34 90-28 100 30v60H-600z" fill="#151b49"/>
    <path d="M62 142l5-34-12-46 25 17q9-6 20-6t20 6l25-17-12 46 5 34z" fill="#0b0e29"/><path d="M61 69l5 21 10-12zM139 69l-5 21-10-12z" fill="#4a2c58"/>
    <path d="M78 96l14 5-12 4zM122 96l-14 5 12 4z" fill="#ffc22e"/><path d="M91 119q9-5 18 0l-9 9z" fill="#4b5396"/><path d="M84 131l4 6 4-6 4 6 4-6 4 6 4-6 4 6 4-6" fill="none" stroke="#fff8ec" stroke-width="2.500" stroke-linejoin="round"/>
    <path d="M2 142v-26l18-15 18 15v26zM160 142v-24l17-14 17 14v24z" fill="#0b0e29"/><path d="M15 120h10v11H15zM172 122h10v11h-10z" fill="#ffc22e"/>`)
});
