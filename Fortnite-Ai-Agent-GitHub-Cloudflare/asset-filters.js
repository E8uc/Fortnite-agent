/* Type / mode filtering for manual search. Used by the page and the database worker.
 * The index only has paths, so everything here is decided from the path itself.
 */
(() => {
  "use strict";

  const TYPES = Object.freeze([
    ["all", "All"],
    ["mesh", "Static Mesh & Static"],
    ["audio", "Sound & Audio"],
    ["blueprint", "Blueprints"],
    ["cosmetic", "Cosmetics"],
    ["texture", "Textures"],
    ["material", "Materials"],
    ["item", "Items"]
  ]);

  const MODES = Object.freeze([
    ["all", "All"],
    ["stw", "Save The World"],
    ["br", "Battle Royale"],
    ["lego", "LEGO"]
  ]);

  const ADVANCED = Object.freeze([
    ["staticmesh", "Static Mesh"],
    ["static", "Static"],
    ["sound", "Sound"],
    ["audio", "Audio"]
  ]);

  // Checked in order: a LEGO or STW folder inside BR content belongs to that mode.
  const modeRules = [
    ["lego", /\/(?:juno[^/]*|lego[^/]*)\//],
    ["stw", /\/(?:savetheworld|stw[^/]*)\//],
    ["br", /\/(?:brcosmetics|athena|battleroyale[^/]*)\//]
  ];

  const modeNames = { lego: "LEGO", stw: "Save The World", br: "Battle Royale" };

  // What the item is, from Epic's definition prefixes. First match wins.
  const itemKinds = [
    [/^(?:character_|cid_)/, "Outfit"],
    [/^(?:backpack_|bid_)/, "Back Bling"],
    [/^(?:pickaxe_id_|pickaxe_)/, "Pickaxe"],
    [/^(?:eid_|emote_)/, "Emote"],
    [/^glider_/, "Glider"],
    [/^wrap_/, "Wrap"],
    [/^wid_/, "Weapon"],
    [/^agid_/, "Gadget"],
    [/^hid_/, "Hero"],
    [/^sid_/, "Schematic"],
    [/^did_/, "Defender"],
    [/^tid_/, "Trap"],
    [/^jbpid_/, "LEGO Build"],
    [/^jbid_/, "LEGO Building Prop"]
  ];

  function modeOf(path) {
    const lower = `/${String(path || "").toLowerCase()}`;
    return modeRules.find(([, rule]) => rule.test(lower))?.[0] || "";
  }

  // Only what the path states: no guessing of release dates or map positions.
  function tags(path) {
    const raw = String(path || "");
    const name = raw.split("/").pop().toLowerCase();
    const mode = modeOf(raw);
    const kind = itemKinds.find(([rule]) => rule.test(name))?.[1];
    const plugin = raw.match(/Plugins\/(?:GameFeatures\/)?([^/]+)\//i)?.[1];
    const season = raw.match(/(?:^|[/_])(ch\d+s\d+|s\d{2}|season\d{1,2})(?=[/_.])/i)?.[1];

    return [
      kind,
      mode && modeNames[mode],
      season && `Season ${season.toUpperCase().replace("SEASON", "")}`,
      plugin ? `In ${plugin}` : /^(?:FortniteGame|Engine)\/Content\//i.test(raw) && "In base game"
    ].filter(Boolean);
  }

  const soundCue = /^(?:sc_|soundcue_|mss_|ms_|metasound_|sfx_)/;
  const soundWave = /^(?:sw_|usw_|soundwave_|vo_|mus_|music_|foley_)/;
  const cosmeticName = /^(?:cid_|bid_|eid_|character_|backpack_|pickaxe_id_|glider_id_|wrap_|spid_|emoji_|loadingscreen_|musicpack_|trails_id_)/;
  const itemName = /^(?:wid_|agid_|aid_|ammo|ingredient_|sid_|tid_|did_|hid_)/;

  function describe(path) {
    const lower = String(path || "").toLowerCase();
    const name = lower.split("/").pop().replace(/\.(?:uasset|umap)$/, "").split(".")[0];
    let kind = globalThis.FNAAAssetDiagnosis.diagnosePath(path).kind;

    // MS_ is also used for material sets, so only trust it inside audio folders.
    const inAudioFolder = /\/(?:audio|sounds?|metasounds?|music|vo)\//.test(lower);
    const isCue = soundCue.test(name) && (!name.startsWith("ms_") || inAudioFolder);
    const isWave = soundWave.test(name);

    if (kind === "other" && (isCue || isWave) && lower.endsWith(".uasset")) kind = "audio";

    return { lower, name, kind, isCue };
  }

  const advancedRules = {
    staticmesh: ({ kind }) => kind === "staticmesh",
    static: ({ name, lower, kind }) =>
      /^(?:s_|static_)/.test(name) && kind !== "audio" ||
      kind === "other" && /\/static(?:s|_?mesh(?:es)?)?\//.test(lower),
    // Sound: cues and MetaSounds. Audio: the recorded waves they play.
    sound: ({ kind, isCue }) => kind === "audio" && isCue,
    audio: ({ kind, isCue }) => kind === "audio" && !isCue
  };

  const typeRules = {
    mesh: info => advancedRules.staticmesh(info) || advancedRules.static(info),
    audio: ({ kind }) => kind === "audio",
    blueprint: ({ kind }) => kind === "blueprint",
    texture: ({ kind }) => kind === "texture",
    material: ({ kind }) => kind === "material",
    cosmetic: ({ kind, name, lower }) =>
      kind === "cosmetic" ||
      cosmeticName.test(name) ||
      (kind === "other" || kind === "data") && /\/cosmetics\/(?:characters|backpacks|pickaxes|dances|gliders|wraps|contrails)\//.test(lower),
    item: ({ kind, name, lower }) =>
      !cosmeticName.test(name) &&
      !/^(?:ge_|ga_|gab_|gat_|gc_|gcn_)/.test(name) &&
      (itemName.test(name) ||
        (kind === "other" || kind === "data") && /\/items\//.test(lower))
  };

  const keys = list => new Set(list.map(([key]) => key));
  const typeKeys = keys(TYPES);
  const modeKeys = keys(MODES);
  const advancedKeys = keys(ADVANCED);

  function normalize(value) {
    const advanced = Array.isArray(value?.advanced) ? value.advanced : [];

    return {
      type: typeKeys.has(value?.type) ? value.type : "all",
      mode: modeKeys.has(value?.mode) ? value.mode : "all",
      advanced: [...new Set(advanced)].filter(key => advancedKeys.has(key)).sort()
    };
  }

  // Advanced picks are more specific, so they take over from the type row.
  function matcher(value) {
    const { type, mode, advanced } = normalize(value);

    if (type === "all" && mode === "all" && !advanced.length) return null;

    return path => {
      if (mode !== "all" && modeOf(path) !== mode) return false;
      if (advanced.length) {
        const info = describe(path);
        return advanced.some(key => advancedRules[key](info));
      }
      return type === "all" || typeRules[type](describe(path));
    };
  }

  globalThis.FNAAAssetFilters = Object.freeze({ TYPES, MODES, ADVANCED, normalize, matcher, modeOf, tags });
})();
