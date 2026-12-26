// Reads a Deep Rock Galactic save (Unreal GVAS format) in the browser and returns
// the set of unlock keys found in it. Nothing leaves the page.
// ids.chars: character id -> dwarf letter; ids.items: weapon/tool id -> dwarf letter ("A" for Bosco)
function readSave(buffer, ids) {
  const v = new DataView(buffer), b = new Uint8Array(buffer);
  let p = 0;
  const i32 = () => { const x = v.getInt32(p, true); p += 4; return x; };
  const size = () => { const x = v.getUint32(p, true); p += 8; return x; };
  const latin = new TextDecoder("latin1"), wide = new TextDecoder("utf-16le");
  const str = () => {
    const n = i32();
    if (!n) return "";
    const len = n < 0 ? -2 * n : n;
    if (len > b.length - p) throw new Error("The save ends unexpectedly.");
    const s = n < 0 ? wide.decode(b.subarray(p, p + len - 2)) : latin.decode(b.subarray(p, p + len - 1));
    p += len;
    return s;
  };
  const guid = () => { let s = ""; for (let i = 0; i < 16; i++) s += b[p + i].toString(16).padStart(2, "0"); p += 16; return s.toUpperCase(); };
  const isPropList = () => {
    const n = v.getInt32(p, true);
    return n > 1 && n < 100 && b[p + 3 + n] === 0 && b.subarray(p + 4, p + 3 + n).every(c => c > 31 && c < 127);
  };
  // Reads a property list. want: names to keep, or null for all. Unknown types are skipped by their size.
  const props = want => {
    const out = {};
    for (;;) {
      const name = str();
      if (!name || name === "None") return out;
      const type = str(), n = size();
      let sub, key;
      if (type === "StructProperty") { sub = str(); p += 17; }
      else if (type === "BoolProperty") { p += 2; continue; }
      else if (type === "ByteProperty" || type === "EnumProperty") { str(); p += 1; }
      else if (type === "ArrayProperty" || type === "SetProperty") { sub = str(); p += 1; }
      else if (type === "MapProperty") { key = str(); sub = str(); p += 1; }
      else p += 1;
      const end = p + n;
      if (end > b.length) throw new Error("The save ends unexpectedly.");
      if (!want || want.includes(name)) {
        if (type === "StructProperty") { if (sub === "Guid") out[name] = guid(); else if (n && isPropList()) out[name] = props(); }
        else if (type === "ArrayProperty" && sub === "StructProperty") {
          let c = i32(); str(); str(); size(); const st = str(); p += 17;
          if (st === "Guid" || isPropList()) { out[name] = []; while (c--) out[name].push(st === "Guid" ? guid() : props()); }
        } else if (type === "SetProperty" && sub === "StructProperty") {
          i32(); let c = i32(); out[name] = [];
          if (n === 8 + 16 * c) while (c--) out[name].push(guid());
        } else if (type === "MapProperty" && key === "StructProperty" && sub === "StructProperty") {
          i32(); let c = i32(); out[name] = {};
          while (c--) { if (isPropList()) break; const k = guid(); if (!isPropList()) break; out[name][k] = props(); }
        }
      }
      p = end;
    }
  };

  if (latin.decode(b.subarray(0, 4)) !== "GVAS") throw new Error("That isn't a Deep Rock Galactic save file.");
  p = 4 + 8 + 10; str(); i32();
  const versions = i32(); p += 20 * versions; str();
  const s = props(["CharacterSaves", "SchematicSave", "UnlockedItemSkins", "UnlockedPickaxeParts", "Drinks", "GameDLCSave"]);
  if (!s.CharacterSaves) throw new Error("No character data found. Pick the file ending in _Player.sav.");

  const keys = new Set(), add = (who, list) => (list || []).forEach(g => keys.add(who + g.slice(0, 12)));
  // Every unlock as [kind, owner, id, type]: V cosmetic, P victory move, K pickaxe part, R drink, S forged, U found, G weapon skin, L DLC pack.
  // A cosmetic's type is known only when it is worn in some loadout.
  const items = keys.items = [], note = (kind, who, list, type) => (list || []).forEach(g => /[1-9A-F]/.test(g) && items.push([kind, who, g.slice(0, 12), type?.get(g)].filter(Boolean)));
  const WORN = {EquippedHeadItemID:"Headwear", EquippedBeardItemID:"Beards", EquippedArmorItemID:"Armor", EquippedArmorMaterialID:"Armor paint jobs", EquippedBeardColorItemID:"Hair colors", EquippedSkinColorItemID:"Skin colors", EquippedEyebrowsItemID:"Eyebrows", EquippedMoustacheItemID:"Moustaches", EquippedSideburnsItemID:"Sideburns", EquippedTattooLeftArmItemID:"Tattoos", EquippedTattooRightArmItemID:"Tattoos"};
  for (const c of s.CharacterSaves) {
    const who = ids.chars[(c.SavegameID || "").slice(0, 12)];
    if (!who) continue;
    add(who, c.Vanity?.UnLockedVanityItemIDs);
    add(who, c.VictoryPose?.UnlockedVictoryPoses);
    const worn = new Map();
    for (const l of [c.Vanity?.RandomVanityLoadout, ...(c.Vanity?.Loadouts || [])]) for (const [k, g] of Object.entries(l || {})) if (WORN[k] && typeof g === "string") worn.set(g, WORN[k]);
    note("V", who, c.Vanity?.UnLockedVanityItemIDs, worn);
    note("P", who, c.VictoryPose?.UnlockedVictoryPoses);
  }
  note("K", "A", s.UnlockedPickaxeParts); note("R", "A", s.Drinks?.UnlockedDrinks); note("L", "A", s.GameDLCSave?.AnnouncedIDs);
  note("S", "A", s.SchematicSave?.ForgedSchematics); note("U", "A", s.SchematicSave?.OwnedSchematics);
  add("A", s.UnlockedPickaxeParts);
  add("A", s.Drinks?.UnlockedDrinks);
  add("A", s.SchematicSave?.ForgedSchematics);
  add("L", s.GameDLCSave?.AnnouncedIDs); // DLC packs
  add("U", s.SchematicSave?.OwnedSchematics);
  for (const [item, x] of Object.entries(s.UnlockedItemSkins || {})) {
    add(item.slice(0, 8), x.Skins); note("G", item.slice(0, 12), x.Skins);
    const who = ids.items[item.slice(0, 12)];
    if (who) add(who, x.Skins);
  }
  return keys;
}
if (typeof module !== "undefined") module.exports = readSave;
