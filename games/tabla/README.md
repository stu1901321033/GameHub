# Табла: откъде са мрежите на ботовете

- `nets.js`: наши мрежи за трите вида, обучени с `train.c` и свити с `pack.js`. Лесният и средният бот ползват само тях.
- `nets2.js`: втора мрежа за тапа. Взета е от [BackgammonGameEngine](https://github.com/NikolayIT/BackgammonGameEngine)
  (комит `5bf0b74`, файл `tapa.bin`) и е свита до int8 с `pack2.js`. Силният бот взима средното от двете оценки.
  Файлът се тегли чак при първата игра на тапа срещу силния бот. Ако го няма, ботът играе само с нашата мрежа.
- За обикновената табла тяхната мрежа загуби от нашата, а при гюлбара не даде сигурна полза с погледа напред, затова не са включени.

Правилата остават нашите. Входът на втората мрежа (`other` и `hits` в `bot.js`) е пренаписан по `FeatureEncoder.cs` от същия проект.

## Лиценз на BackgammonGameEngine

```
MIT License

Copyright (c) 2026 Nikolay Kostov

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
```
