# Сантасе

- `engine.js`: правилата. `bot.js`: ботът. `net.js`: невронна мрежа, която само силният бот пита. `app.js`: екраните.

## Мрежата

Теглата (`Neural/weights.bin`) и описанието на позицията (`NeuralFeatureEncoder`) са от
[SantaseGameEngine](https://github.com/NikolayIT/SantaseGameEngine) на Николай Костов. Кодът е пренаписан на JavaScript,
а теглата са закръглени до 16-битови цели числа. Мрежата е 128 → 128 → 128 → 24: по една оценка за всяка карта.

Силният бот си остава с нашето доиграване наум. Към средния резултат на всяка карта се добавя
`TRUST * ln(вероятността от мрежата + 0,01)`. Затварянето, смяната на деветката и краят с празен талон не минават през нея.
Мрежата получава само своята ръка, изиграните карти, откритата карта, точките и обявите.

## Лиценз на мрежата

The MIT License (MIT)

Copyright (c) 2015-2017 Nikolay Kostov

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
