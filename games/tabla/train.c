/* Обучение на ботовете за табла: малка невронна мрежа играе сама срещу себе си (TD(λ), по идеята на TD-Gammon).
   Правилата и входът на мрежата трябва да съвпадат с engine.js и bot.js. Не се зарежда от сайта.
   gcc -O3 -march=native -ffast-math train.c -lm -o train && ./train tabla 300000 tabla.txt   (също gul и tapa) */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <stdint.h>
enum { TABLA, GUL, TAPA };
#define SIDE 124
#define IN (SIDE * 2)
#define H 40
#define MAXL 6000
typedef struct { int8_t p[2][26], z[2][26]; } B;
typedef struct { float w[IN][H], b[H], v[H][3], c[3]; } Net;
static int T; static uint64_t R = 88172645463325252ull;
static inline uint32_t rnd(void) { R ^= R << 13; R ^= R >> 7; R ^= R << 17; return (R * 0x2545F4914F6CDD1Dull) >> 32; }
static inline int die(void) { return 1 + (int)(((uint64_t)rnd() * 6) >> 32); }
static inline int opp(int i) { return T == GUL ? (i > 12 ? i - 12 : i + 12) : 25 - i; }
static void start(B *b) { memset(b, 0, sizeof *b); for (int s = 0; s < 2; s++) if (T == TABLA) { b->p[s][24] = 2; b->p[s][13] = 5; b->p[s][8] = 3; b->p[s][6] = 5; } else b->p[s][24] = 15; }
static inline int canland(const B *b, int s, int q) { int n = b->p[1 - s][opp(q)]; return T == GUL ? n == 0 : n < 2 && !b->z[s][q]; }
static int singles(const B *b, int s, int d, int *out) {
  const int8_t *p = b->p[s]; int k = 0, top = 24;
  if (p[25]) { if (canland(b, s, 25 - d)) out[k++] = 25; return k; }
  while (top && !p[top]) top--;
  for (int i = top; i > 0; i--) { if (!p[i] || b->z[s][i]) continue; if (i > d ? canland(b, s, i - d) : top <= 6 && (i == d || i == top)) out[k++] = i; }
  return k;
}
static inline void apply(B *b, int s, int f, int d) {
  int to = f > d ? f - d : 0, o = 1 - s;
  if (!--b->p[s][f] && f < 25 && T == TAPA) b->z[o][opp(f)] = 0;
  b->p[s][to]++;
  if (to && T != GUL) { int j = opp(to); if (b->p[o][j] == 1) { if (T == TABLA) { b->p[o][j] = 0; b->p[o][25]++; } else b->z[o][j] = 1; } }
}
/* Стойност за s, ако играта е свършила; иначе 0. *k: 1 победа, 2 марс, 3 равенство */
static int verdict(const B *b, int s, int *w) {
  int o = 1 - s;
  if (T == TAPA) { if (b->z[0][24] && b->z[1][24]) { *w = s; return 3; }
    if (b->z[o][24] && !b->p[s][24]) { *w = s; return 2; } if (b->z[s][24] && !b->p[o][24]) { *w = o; return 2; } }
  if (b->p[s][0] == 15) { *w = s; return b->p[o][0] ? 1 : 2; }
  return 0;
}
static int encode(const B *b, const int *rolls, int s, int *ix, float *x) {
  int k = 0;
  for (int h = 0; h < 2; h++) { int q = h ? 1 - s : s, o = h * SIDE, pip = b->p[q][25] * 25;
    #define PUT(i, val) (ix[k] = o + (i), x[k++] = (val))
    for (int i = 1; i <= 24; i++) { int n = b->p[q][i], j = (i - 1) * 5; if (!n) continue; pip += n * i;
      PUT(j, 1); if (n > 1) PUT(j + 1, 1); if (n > 2) PUT(j + 2, 1); if (n > 3) PUT(j + 3, (n - 3) / 2.f); if (b->z[q][i]) PUT(j + 4, 1); }
    if (b->p[q][25]) PUT(120, b->p[q][25] / 2.f);
    if (b->p[q][0]) PUT(121, b->p[q][0] / 15.f);
    PUT(122, (rolls[q] > 3 ? 3 : rolls[q]) / 3.f); PUT(123, pip / 150.f); }
  return k;
}
static inline float sg(float x) { return 1 / (1 + expf(-x)); }
static void fwd(const Net *n, const int *ix, const float *x, int k, float *h, float *y) {
  float a[H]; memcpy(a, n->b, sizeof a);
  for (int i = 0; i < k; i++) { const float *w = n->w[ix[i]]; float v = x[i]; for (int j = 0; j < H; j++) a[j] += v * w[j]; }
  for (int j = 0; j < H; j++) h[j] = sg(a[j]);
  for (int m = 0; m < 3; m++) { float t = n->c[m]; for (int j = 0; j < H; j++) t += h[j] * n->v[j][m]; y[m] = sg(t); }
}
/* Очаквани точки за s, когато другият е на ход да хвърля. y: победа, победа с марс, загуба с марс */
static float equity(const Net *n, const B *b, const int *rolls, int s) { int ix[IN]; float x[IN], h[H], y[3]; int k = encode(b, rolls, s, ix, x); fwd(n, ix, x, k, h, y); return 2 * y[0] - 1 + y[1] - y[2]; }
static B L[5][MAXL]; static uint64_t K[MAXL * 4]; static int tag[MAXL * 4], stamp;
static inline uint64_t hash(const B *b) { uint64_t h = 1469598103934665603ull, w[13]; memcpy(w, b, 104); for (int i = 0; i < 13; i++) { h ^= w[i]; h *= 0x9E3779B97F4A7C15ull; h ^= h >> 29; } return h; }
static int add(B *l, int n, const B *b) {
  if (n >= MAXL) return n; uint64_t h = hash(b); uint32_t i = h % (MAXL * 4);
  while (tag[i] == stamp) { if (K[i] == h) return n; i = (i + 1) % (MAXL * 4); }
  tag[i] = stamp; K[i] = h; l[n] = *b; return n + 1;
}
static int layer(const B *a, int na, B *l, int nl, int s, int d) { int f[26], w; for (int i = 0; i < na; i++) { if (verdict(&a[i], s, &w)) continue; int k = singles(&a[i], s, d, f); for (int j = 0; j < k; j++) { B c = a[i]; apply(&c, s, f[j], d); nl = add(l, nl, &c); } } return nl; }
static float val(const Net *n, const B *b, const int *rolls, int s, int again) { int w, k = verdict(b, s, &w); if (k) return k == 3 ? 0 : (w == s ? 1 : -1) * (k == 2 ? 2 : 1); return again ? -equity(n, b, rolls, 1 - s) : equity(n, b, rolls, s); }
static void pick(const Net *n, B *b, const B *l, int k, const int *rolls, int s, int again) { float best = -9; int bi = 0; for (int i = 0; i < k; i++) { float v = n ? val(n, &l[i], rolls, s, again) : rnd() * 1e-9f; if (v > best) { best = v; bi = i; } } *b = l[bi]; }
/* Играе четири (или left) еднакви зара; връща колко остават неизиграни. */
static int same(const Net *n, B *b, const int *rolls, int s, int d, int left, int again) {
  L[0][0] = *b; int c = 1, i = 0, k = 0;
  while (i < left) { stamp++; k = layer(L[i], c, L[i + 1], 0, s, d); if (!k) break; c = k; i++; int w; if (verdict(&L[i][0], s, &w) && T != TAPA) break; }
  if (i) pick(n, b, L[i], c, rolls, s, again); return left - i;
}
static void two(const Net *n, B *b, const int *rolls, int s, int a, int c) {
  int hi = a > c ? a : c, lo = a + c - hi, x, y, z;
  stamp++; x = layer(b, 1, L[0], 0, s, hi); stamp++; y = layer(b, 1, L[1], 0, s, lo);
  stamp++; z = layer(L[0], x, L[2], 0, s, lo); z = layer(L[1], y, L[2], z, s, hi);
  int w, t = 0; for (int i = 0; i < x && !t; i++) t = verdict(&L[0][i], s, &w); for (int i = 0; i < y && !t; i++) t = verdict(&L[1][i], s, &w);
  if (t) { stamp++; int m = 0; for (int i = 0; i < z; i++) m = add(L[3], m, &L[2][i]); for (int i = 0; i < x; i++) if (verdict(&L[0][i], s, &w)) m = add(L[3], m, &L[0][i]); for (int i = 0; i < y; i++) if (verdict(&L[1][i], s, &w)) m = add(L[3], m, &L[1][i]); pick(n, b, L[3], m, rolls, s, 0); }
  else if (z) pick(n, b, L[2], z, rolls, s, 0); else if (x) pick(n, b, L[0], x, rolls, s, 0); else if (y) pick(n, b, L[1], y, rolls, s, 0);
}
typedef struct { int k, s, ix[IN]; float x[IN]; } Pos;
static Pos G[1200]; static int gn, gk, gw;
/* Цяла игра. Записва всяка позиция преди хвърляне, гледана от този, който не хвърля. */
static int game(const Net *n0, const Net *n1, int rec) {
  const Net *N[2] = { n0, n1 }; B b; int rolls[2] = { 0, 0 }, s = rnd() & 1, first = 1; start(&b); gn = 0;
  for (int turn = 0; turn < 1200; turn++) {
    int a = die(), c = die(); if (first) while (a == c) c = die(); first = 0;
    if (rec) { Pos *p = &G[gn++]; p->s = 1 - s; p->k = encode(&b, rolls, 1 - s, p->ix, p->x); }
    rolls[s]++; int who = s, next = 1 - s;
    if (a != c) two(N[s], &b, rolls, s, a, c);
    else { int big = T == GUL && rolls[s] > 3, end = big ? 6 : a, d, left = 0;
      for (d = a; d <= end; d++) { left = same(N[s], &b, rolls, s, d, 4, 0); if ((gk = verdict(&b, s, &gw))) return 1; if (left) break; }
      if (big && left) { int o = 1 - s; who = o; for (; d <= 6; d++) { left = same(N[o], &b, rolls, o, d, left ? left : 4, 1); if ((gk = verdict(&b, o, &gw))) return 1; if (left) break; } } }
    if ((gk = verdict(&b, who, &gw))) return 1;
    s = next;
  }
  return 0;
}
static void learn(Net *n, float lr, float lam) {
  float t[3], y[3], h[H]; int nx = -1;
  for (int g = gn - 1; g >= 0; g--) { Pos *p = &G[g]; fwd(n, p->ix, p->x, p->k, h, y);
    if (nx < 0) { int win = gw == p->s; t[0] = gk == 3 ? .5f : win; t[1] = gk == 2 && win; t[2] = gk == 2 && !win; }
    else if (nx != p->s) { t[0] = 1 - t[0]; float q = t[1]; t[1] = t[2]; t[2] = q; }
    float dh[H] = { 0 };
    for (int m = 0; m < 3; m++) { float e = lr * (t[m] - y[m]); n->c[m] += e; for (int j = 0; j < H; j++) { dh[j] += e * n->v[j][m]; n->v[j][m] += e * h[j]; } }
    for (int j = 0; j < H; j++) { dh[j] *= h[j] * (1 - h[j]); n->b[j] += dh[j]; }
    for (int i = 0; i < p->k; i++) { float v = p->x[i], *w = n->w[p->ix[i]]; for (int j = 0; j < H; j++) w[j] += v * dh[j]; }
    for (int m = 0; m < 3; m++) t[m] = lam * t[m] + (1 - lam) * y[m]; nx = p->s; }
}
static double match(const Net *a, const Net *b, int g, int *won) { double pts = 0; *won = 0; for (int i = 0; i < g; i++) { int sw = i & 1; if (!(sw ? game(b, a, 0) : game(a, b, 0))) continue; if (gk == 3) continue; int w = gw == sw; *won += w; pts += (w ? 1 : -1) * (gk == 2 ? 2 : 1); } return pts / g; }
int main(int c, char **v) {
  T = !strcmp(v[1], "gul") ? GUL : !strcmp(v[1], "tapa") ? TAPA : TABLA; int games = atoi(v[2]); static Net n, old; R += T * 7919;
  for (int i = 0; i < IN; i++) for (int j = 0; j < H; j++) n.w[i][j] = (rnd() * 2.3283e-10f - .5f) * .2f;
  for (int j = 0; j < H; j++) for (int m = 0; m < 3; m++) n.v[j][m] = (rnd() * 2.3283e-10f - .5f) * .2f;
  int bad = 0; long pl = 0;
  for (int g = 0; g < games; g++) { float f = (float)g / games; if (game(&n, &n, 1)) learn(&n, .1f * powf(.03f, f), .7f); else bad++; pl += gn;
    if ((g + 1) % (games / 5) == 0) { int w, w2; double e = match(&n, 0, 1000, &w), e2 = match(&n, &old, 4000, &w2); printf("%s %d: наслуки %d/1000 (%.2f), предишна %d/4000 (%.3f); ходове %.0f; прекъснати %d\n", v[1], g + 1, w, e, w2, e2, (double)pl / (g + 1), bad); fflush(stdout); old = n; } }
  B b; int r[2] = { 0, 0 }; start(&b); printf("начало %.4f\n", equity(&n, &b, r, 0));
  FILE *o = fopen(v[3], "w"); float *q = (float *)&n; for (size_t i = 0; i < sizeof n / 4; i++) fprintf(o, "%.4f\n", q[i]); fclose(o); return 0;
}
