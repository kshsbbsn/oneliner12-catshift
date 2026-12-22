# One Image: A Cat Working the Night Shift at a Convenience Store

[![make.fun bounty](https://make.fun/badge/u-gemsen-one-image-a-cat-working-the-night-shift-at-a-025e94c5.svg)](https://make.fun/bounty/u-gemsen-one-image-a-cat-working-the-night-shift-at-a-025e94c5)
[![rank](https://make.fun/badge/u-gemsen-one-image-a-cat-working-the-night-shift-at-a-025e94c5/kshsbbsn/oneliner12-catshift/rank.svg)](https://make.fun/bounty/u-gemsen-one-image-a-cat-working-the-night-shift-at-a-025e94c5/leaderboard)
[![reward](https://make.fun/badge/u-gemsen-one-image-a-cat-working-the-night-shift-at-a-025e94c5/kshsbbsn/oneliner12-catshift/reward.svg)](https://make.fun/bounty/u-gemsen-one-image-a-cat-working-the-night-shift-at-a-025e94c5)

A make.fun bounty entry: one square 1024×1024 picture of a cat working the
night shift as a convenience-store cashier.

Miso, a small orange tabby in a teal staff vest and cap with a "MISO" name
tag, sits behind the checkout counter at 3 a.m. — the wall clock and its
"3 AM" sign say so, and the window behind him is dark except for a crescent
moon and a pink neon OPEN sign. One paw rests on a noodle cup on the glowing
red scanner pad, barcode facing out, next to a till reading 3.00 with an
absurdly long receipt curling out of it. The other paw grips a steaming
coffee (not his first tonight), three coins wait on the conveyor belt, and
shelves of colourful snack bags fill the wall behind him. The counter front
carries the store's fish logo: OPEN 24H. Half-mast eyes, eye bags, one tiny
fang — a tired professional who has done this job for years.

The picture is drawn entirely by `main.ts` in this repository: pure Node
stdlib (`node:zlib`, `node:fs`), a hand-written PNG encoder (IHDR/IDAT/IEND,
CRC32, zlib deflate), vector-style shape helpers (rounded rects, ellipses,
polygons, thick lines) and a tiny 5×7 pixel font, rendered at 2× and
downsampled for anti-aliasing. No external images, fonts or libraries.

## Run

```sh
node main.ts
```

Writes the 1024×1024 PNG to `/output/entry.png` (falling back to
`./entry.png` if `/output` is not writable). Set `ENTRY_OUT` to override the
output path. Requires Node 22.18 or later (runs TypeScript as-is).

## License

MIT — see [LICENSE](LICENSE).
