# Нивото „Майстори“

Картите избира ботът на [belote-bot](https://github.com/frigoow/belote-bot), Copyright 2026 Jonas (frigoow), лиценз Apache 2.0
(текстът е в `../LICENSE-belote-bot`, бележката на автора в `../NOTICE.md`). Правилата му следват
[BelotGameEngine](https://github.com/NikolayIT/BelotGameEngine) на Николай Костов.

- `engine.wasm`, `engine.js`: неговият C++ (`cpp/bg`, `cpp/belote`, `app/cpp/belot_api.cpp`, `cardbot-framework`) през Emscripten 7.0.5, с нашия вход `web.cpp`.
  Променено: в `cardbot/search.h` `std::exception_ptr` е заменен, защото тук няма нишки. Флагове: `-O3 -std=c++17 -msimd128 -mavx2 -mfma -fwasm-exceptions`.
- `nets.bin`: мрежите `fast` и `belief` за боя, без коз и всичко коз от `belot-models-v3`, свити до 8 бита с `pack.py`. Мрежата `q` я няма: 7 MB за малка разлика.
- `worker.js` върти всичко във фонова нишка, `../top.js` говори с нея. 64 измислени раздавания на ход.
- Знаците между партньори (хвърлена най-силна = играй ми я, изчистена боя) са наши: `pick` в `../top.js` избира карта със знак само ако губи под половин точка
  по сметката на програмата. 1191 раздавания срещу същия бот без знаци: +0,10 ± 0,09 точки на раздаване.
