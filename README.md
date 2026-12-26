# Keynesian Thrift

A short browser game about Keynes's paradox of thrift. Five families run five stalls and buy from one another, so
each family's spending is another's income. What happens when everyone tries to save?

**Play: https://boyan-yanovski.github.io/keynesian-thrift/**

It runs in the browser on computers, tablets and phones held sideways. The game collects no data. Your game is kept in
your browser after every market day, and *Save game* writes it to a file that *Load game* opens again, also on another
device.

By Boyan Yanovski, for [Experiential Economics](https://experientialeconomics.substack.com), with the help of AI/SI
friends.

## What is here

- `docs/`: the game as it is on the web.
- `paper/`: the companion paper, which sets out the model behind the game
  ([PDF](https://boyan-yanovski.github.io/keynesian-thrift/keynesian-thrift-paper.pdf)).
- `source/`: what it is built from. `source/engine/` holds the rules, `source/game/` the page and its pictures, sounds
  and words.

## Building it

Python 3 is enough:

    cd source/game
    python3 -B build.py --web    # the version for the web, in source/game/web/
    python3 -B build.py          # one file that also plays offline, source/game/index.html

The one-file version also has the town's accounts and settings for the rules (debts, interest, the bank, how the
neighbours decide). `python3 -B play.py` opens it and keeps its saved games as files in `source/game/saves/`.

Only a new font copy or picture needs more: `fonttools` and `brotli`, or `Pillow`.

## Licence

You may share and change the game if you name it and its author, and not for commercial use: selling it, or a version of
it, needs my permission. Pictures, music, texts and the paper are under CC BY-NC-SA 4.0, the code under the PolyForm
Noncommercial License 1.0.0. See [LICENSE.md](LICENSE.md).

## Fonts

The typefaces are TeX Gyre Pagella and TeX Gyre Schola, under the
[GUST Font License](source/game/assets/fonts/GUST-FONT-LICENSE.txt); see the note beside it.
