# DRG Unlock Tracker

Live at https://drg-unlocks.com

A fan-made progress tracker for Deep Rock Galactic. Load a save file to see every overclock, cosmetic, pickaxe part and drink you have, and what's left.

Not made or endorsed by Ghost Ship Games. All game art belongs to them.

## Languages

The site is in English and the game's 26 other languages. Item names, descriptions, effects and most terms are the game's own translations. What the game leaves in English stays in English. The rest of the site's text was translated separately, so corrections are welcome: open an issue.

## Your files stay on your computer

Your save file is read inside your browser. It isn't uploaded, and it isn't changed. The same goes for the game file you can choose for 3D previews.

Visits to the site are counted with Cloudflare Web Analytics, which doesn't use cookies.

## Addresses

| Address | Shows |
|---|---|
| `/` | Overview |
| `/driller/`, `/engineer/`, `/gunner/`, `/scout/`, `/shared-gear/`, `/all/` | One dwarf, shared gear, or everything |
| `/scout/headwear/` | One type for one dwarf |
| `/unlocks/events/halloween/` | One unlock method |
| `/item/…/` | One item |
| `/de/`, `/ja/` | The overview in another language |

Every other address works for all languages and opens in the one your browser uses, or the one you picked in the menu.

Filters are added to the address, such as `/scout/headwear/?unlock=events.halloween&show=all`, so any view can be shared or bookmarked.

## What's in here

- `site/` is the website. `data.json` and `ids.json` are the catalog, and `s/` holds the still pictures.
- `site/l/` holds the other languages.
- `site/game/` reads 3D models from the visitor's own copy of the game, in their browser. No models are included here, and nothing a visitor chooses is uploaded.
- `site/plan.json` lists the names of the game files that make up each item.
- `build.mjs` turns `site/` into `dist/`, with a page for every address. To run it on your computer: `node build.mjs`, then `npx serve dist -l 8000`. GitHub builds and updates the live site after every change to `main`.
- Fonts are under the SIL Open Font License; see `site/f/OFL.txt`.
