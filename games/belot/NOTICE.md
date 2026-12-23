# bids.bin и net.js

Мрежата, с която трудният бот обявява, е `BgBidNet` от [belote-bot](https://github.com/frigoow/belote-bot), издание `belot-models-v3`
(файл `belot_bid.bin`), Copyright 2026 Jonas (frigoow), лиценз [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) (текстът е в `LICENSE-belote-bot`).

This product includes software and trained neural network models developed by Jonas (https://github.com/frigoow/belote-bot).

Променено: теглата са свити от float32 до 8 бита с мащаб за всеки 64 (`bids.bin`), а смятането е преписано на JavaScript (`net.js`).
Позволените обяви минават първо през нашите правила в `bot.js`, а близо до края на играта решава нашата сметка.
