# DRG Unlock Tracker

Live at https://drg-unlocks.com

A fan-made progress tracker for Deep Rock Galactic. Load a save file to see every overclock, cosmetic, pickaxe part and drink you have, and what's left.

Not made or endorsed by Ghost Ship Games. All game art belongs to them.

## Put it online

1. Create a new **public** repository on GitHub and upload everything in this folder to its `main` branch. There are about 2,000 small pictures, so use GitHub Desktop or `git`; the upload page on github.com takes only 100 files at a time.
2. In the repository, open **Settings > Pages** and set **Source** to **GitHub Actions**.
3. Open the **Actions** tab, choose **Publish the website**, and press **Run workflow**. It also runs by itself after every change.

The site is then at `https://YOUR-NAME.github.io/REPOSITORY/`.

## Use your own domain

1. In **Settings > Pages**, type the domain under **Custom domain** and press **Save**. Do this before changing anything at the domain's seller.
2. At the domain's seller, add these records:

   | Type | Name | Value |
   |---|---|---|
   | A | `@` | `185.199.108.153` |
   | A | `@` | `185.199.109.153` |
   | A | `@` | `185.199.110.153` |
   | A | `@` | `185.199.111.153` |
   | CNAME | `www` | `YOUR-NAME.github.io` |

3. When **Enforce HTTPS** can be ticked, tick it. This can take up to a day.
4. Run the workflow once more (**Actions > Publish the website > Run workflow**), so link previews use the new address.

No address is written anywhere in the code, so nothing needs editing.

## Addresses

| Address | Shows |
|---|---|
| `/` | Overview |
| `/driller/`, `/engineer/`, `/gunner/`, `/scout/`, `/shared-gear/`, `/all/` | One dwarf, shared gear, or everything |
| `/scout/headwear/` | One type for one dwarf |
| `/unlocks/events/halloween/` | One unlock method |
| `/item/…/` | One item |

Filters are added to the address, such as `/scout/headwear/?unlock=events.halloween&show=all`, so any view can be shared or bookmarked.

## What's in here

- `site/` is the website. `data.json` and `ids.json` are the catalog, and `s/` holds the still pictures.
- `site/game/` reads 3D models from the visitor's own copy of the game, in their browser. No models are included here, and nothing a visitor chooses is uploaded.
- `site/plan.json` lists the names of the game files that make up each item.
- `build.mjs` turns `site/` into `dist/`, with a page for every address. To try it on your computer: `node build.mjs`, then `npx serve dist -l 8000`.
- Fonts are under the SIL Open Font License; see `site/f/OFL.txt`.
