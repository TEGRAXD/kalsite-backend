import { mkdir, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { eq, notInArray, sql } from "drizzle-orm";
import sharp from "sharp";
import { db, operators, type OperatorSkin } from "../../database";

const __dirname = dirname(fileURLToPath(import.meta.url));

export const OPERATOR_UPLOADS_DIR = resolve(
  __dirname,
  "../../../uploads/operators",
);

export const FACTION_UPLOADS_DIR = resolve(
  __dirname,
  "../../../uploads/factions",
);

export const ART_UPLOADS_DIR = resolve(
  __dirname,
  "../../../uploads/art",
);

export const ICON_UPLOADS_DIR = resolve(
  __dirname,
  "../../../uploads/icons",
);

const ARKNIGHTS_ICON_BASES = [
  "https://raw.githubusercontent.com/PuppiizSunniiz/Arknight-Images/main",
  "https://raw.githubusercontent.com/Aceship/Arknight-Images/main",
];

const CAMPLOGO_FILENAME_OVERRIDES: Record<string, string> = {
  laterano: "logo_Laterano.png",
  leithanien: "logo_Leithanien.png",
};

export const ARKNIGHTS_RESOURCE_BASE = (
  process.env.ARKNIGHTS_RESOURCE_BASE_URL ||
  "https://raw.githubusercontent.com/fexli/ArknightsResource/main"
).replace(/\/+$/, "");

const NON_LATIN_SCRIPT_RE =
  /[\u0400-\u04FF\u0370-\u03FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/;

const GENDER_MAP: Record<string, string> = {
  男: "Male",
  女: "Female",
  女士: "Female",
  自称雌性: "Self-identified Female",
  断罪: "Conviction",
  未知: "Unknown",
  未录入: "Unknown",
  未公开: "Undisclosed",
};

const RACE_MAP: Record<string, string> = {
  菲林: "Feline",
  黎博利: "Liberi",
  萨卡兹: "Sarkaz",
  佩洛: "Perro",
  沃尔珀: "Vulpo",
  阿戈尔: "Aegir",
  库兰塔: "Kuranta",
  鲁珀: "Lupo",
  乌萨斯: "Ursus",
  卡特斯: "Cautus",
  札拉克: "Zalak",
  卡普里尼: "Caprinae",
  萨科塔: "Sankta",
  斐迪亚: "Pythia",
  丰蹄: "Forte",
  埃拉菲亚: "Elafia",
  瓦伊凡: "Vouivre",
  鬼: "Oni",
  萨弗拉: "Savra",
  杜林: "Durin",
  阿纳缇: "Anaty",
  阿达克利斯: "Archosauria",
  龙: "Lung",
  德拉克: "Draco",
  瑞柏巴: "Reproba",
  阿斯兰: "Aslan",
  麒麟: "Kylin",
  精灵: "Elf",
  曼提柯: "Manticore",
  依特拉: "Itra",
  安努拉: "Anura",
  匹特拉姆: "Petram",
  "卡特斯/奇美拉": "Cautus / Chimera",
  皮洛萨: "Pilosa",
  塞拉托: "Cerato",
  阿纳萨: "Anasa",
  "长身人（自称）": "Tall-man",
  "半身人（自称）": "Halfling",
  "矮人（自称）": "Dwarf",
  "佩洛兽亲（据称）": "Perro",
  "未知（疑似黎博利）": "Unknown (Liberi?)",
  未公开: "Undisclosed",
  因经纪公司要求不公开: "Undisclosed",
  未知: "Unknown",
  未录入: "Unknown",
  不明: "Unknown",
};

const POSITION_MAP: Record<string, string> = {
  MELEE: "Melee",
  RANGED: "Ranged",
};

const TAG_MAP: Record<string, string> = {
  支援机械: "Robot",
  治疗: "Healing",
  支援: "Support",
  爆发: "Nuker",
  控场: "Crowd-Control",
  防护: "Defense",
  元素: "Elemental",
  削弱: "Debuff",
  费用回复: "DP-Recovery",
  新手: "Starter",
  输出: "DPS",
  生存: "Survival",
  群攻: "AoE",
  减速: "Slow",
  召唤: "Summon",
  快速复活: "Fast-Redeploy",
  位移: "Shift",
  高空: "Aerial",
};

const BIRTHPLACE_MAP: Record<string, string> = {
  东国: "Higashi",
  玻利瓦尔: "Bolivar",
  卡西米尔: "Kazimierz",
  雷姆必拓: "Rim Billiton",
  维多利亚: "Victoria",
  莱塔尼亚: "Leithanien",
  谢拉格: "Kjerag",
  拉特兰: "Laterano",
  哥伦比亚: "Columbia",
  萨尔贡: "Sargon",
  卡兹戴尔: "Kazdel",
  乌萨斯: "Ursus",
  米诺斯: "Minos",
  瓦伊凡: "Vouivre",
  阿戈尔: "Aegir",
  阿戈尔地区: "Aegir",
  萨米: "Sami",
  叙拉古: "Siracusa",
  炎: "Yan",
  龙门: "Lungmen",
  汐斯塔: "Siesta",
  "汐斯塔（独立城邦）": "Siesta",
  伊比利亚: "Iberia",
  罗德岛: "Rhodes Island",
  杜林: "Durin",
  "北方大陆（自称）": "Northern Continent",
  "东方大陆（自称）": "Eastern Continent",
  "伊兹甘达（自称）": "Izganda",
  泰拉东部某处灌木林: "Eastern Terra",
  未公开: "Undisclosed",
  因经纪公司要求不公开: "Undisclosed",
  不明: "Unknown",
  未知: "Unknown",
  未录入: "Unknown",
};

interface HandbookOperatorMeta {
  releaseOrder: number;
  gender: string | null;
  race: string | null;
  infectionStatus: string | null;
  birthplace: string | null;
  height: number | null;
}

function parseHandbookGender(story: string): string | null {
  const match = story.match(/【(?:设定)?性别】\s*([^\n\r]+)/);
  if (!match) return null;
  const raw = match[1]!.trim();
  return GENDER_MAP[raw] ?? raw.slice(0, 30);
}

function parseHandbookRace(story: string): string | null {
  const match = story.match(/【种族】\s*([^\n\r]+)/);
  if (match) {
    const raw = match[1]!.trim();
    return RACE_MAP[raw] ?? raw.slice(0, 60);
  }
  if (/【(?:出厂|型号|产地)】/.test(story)) {
    return "Robot";
  }
  return null;
}

function parseHandbookInfection(story: string): string | null {
  const match = story.match(/【矿石病感染情况】\s*([^\n\r]+)/);
  if (!match) return null;
  const raw = match[1]!.trim();
  if (raw.includes("非感染者")) return "Non-Infected";
  if (raw.includes("感染者")) return "Infected";
  if (raw.includes("未公开") || raw.includes("涂改")) return "Undisclosed";
  return "Unknown";
}

function parseHandbookBirthplace(story: string): string | null {
  const match = story.match(/【(?:出身地|产地)】\s*([^\n\r]+)/);
  if (!match) return null;
  const raw = match[1]!.trim();
  return BIRTHPLACE_MAP[raw] ?? raw.slice(0, 80);
}

function parseHandbookHeight(story: string): number | null {
  const match = story.match(/【(?:身高|高度)】\s*([^\n\r]+)/);
  if (!match) return null;
  const numMatch = match[1]!.match(/(\d+(?:\.\d+)?)\s*cm/i);
  if (!numMatch) return null;
  const val = Math.round(Number(numMatch[1]));
  return Number.isFinite(val) && val > 0 ? val : null;
}

async function fetchHandbookMetaMap(): Promise<
  Record<string, HandbookOperatorMeta>
> {
  const url = `${ARKNIGHTS_RESOURCE_BASE}/gamedata/excel/handbook_info_table.json`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "kalsite-operator-sync" },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return {};
    const data = (await res.json()) as {
      handbookDict?: Record<
        string,
        {
          storyTextAudio?: Array<{
            stories?: Array<{ storyText?: string }>;
          }>;
        }
      >;
    };
    const entries = Object.entries(data.handbookDict ?? {});
    const map: Record<string, HandbookOperatorMeta> = {};
    entries.forEach(([charId, entry], idx) => {
      const story = entry?.storyTextAudio?.[0]?.stories?.[0]?.storyText ?? "";
      map[charId] = {
        releaseOrder: idx + 1,
        gender: parseHandbookGender(story),
        race: parseHandbookRace(story),
        infectionStatus: parseHandbookInfection(story),
        birthplace: parseHandbookBirthplace(story),
        height: parseHandbookHeight(story),
      };
    });
    return map;
  } catch (err) {
    console.warn("[operators:sync] handbook_info_table fetch skipped:", err);
    return {};
  }
}

const EN_SKIN_TABLE_URLS = [
  "https://raw.githubusercontent.com/Kengxxiao/ArknightsGameData_YoStar/main/en_US/gamedata/excel/skin_table.json",
  "https://raw.githubusercontent.com/ArknightsAssets/ArknightsGamedata/master/en/gamedata/excel/skin_table.json",
];

async function fetchEnSkinNameMap(): Promise<Record<string, string>> {
  for (const url of EN_SKIN_TABLE_URLS) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "kalsite-operator-sync" },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) continue;
      const data = (await res.json()) as {
        charSkins?: Record<
          string,
          { displaySkin?: { skinName?: string | null } | null }
        >;
      };
      const names: Record<string, string> = {};
      for (const [skinId, skin] of Object.entries(data.charSkins ?? {})) {
        const enName = skin.displaySkin?.skinName?.trim();
        if (enName) names[skinId] = enName;
      }
      return names;
    } catch {
      // try next mirror
    }
  }
  return {};
}

async function fetchSkinTableData(): Promise<{
  illustratorMap: Record<string, string>;
  skinsMap: Record<string, OperatorSkin[]>;
}> {
  const url = `${ARKNIGHTS_RESOURCE_BASE}/gamedata/excel/skin_table.json`;
  try {
    const [res, enSkinNames] = await Promise.all([
      fetch(url, {
        headers: { "User-Agent": "kalsite-operator-sync" },
        signal: AbortSignal.timeout(25000),
      }),
      fetchEnSkinNameMap(),
    ]);
    if (!res.ok) return { illustratorMap: {}, skinsMap: {} };
    const data = (await res.json()) as {
      brandList?: Record<
        string,
        {
          brandName?: string;
          brandCapitalName?: string;
          groupList?: Array<{ skinGroupId?: string }>;
        }
      >;
      charSkins?: Record<
        string,
        {
          skinId?: string;
          charId?: string;
          portraitId?: string;
          dynIllustId?: string | null;
          displaySkin?: {
            skinName?: string | null;
            skinGroupId?: string | null;
            skinGroupName?: string | null;
            drawerList?: string[] | null;
            getTime?: number | null;
            sortId?: number | null;
          } | null;
        }
      >;
    };

    const groupToBrand: Record<string, string> = {};
    for (const brand of Object.values(data.brandList ?? {})) {
      const label = (brand.brandCapitalName || brand.brandName || "").trim();
      if (!label) continue;
      for (const g of brand.groupList ?? []) {
        if (g?.skinGroupId) {
          groupToBrand[g.skinGroupId] = label;
        }
      }
    }

    const illustratorMap: Record<string, string> = {};
    const rawSkinsByChar: Record<
      string,
      Array<{ skin: OperatorSkin; sortKey: number }>
    > = {};

    for (const [skinId, skin] of Object.entries(data.charSkins ?? {})) {
      const charId = skin.charId || skinId.split(/[@#]/)[0] || "";
      if (!charId) continue;

      const drawers = (skin.displaySkin?.drawerList ?? [])
        .map((d) => d.trim())
        .filter(Boolean);
      const illustrator =
        drawers.length > 0 ? drawers.join(", ").slice(0, 120) : null;

      if (skinId.endsWith("#1") && !skinId.includes("@")) {
        if (illustrator) {
          illustratorMap[charId] = illustrator;
        }
        continue;
      }

      if (!skinId.includes("@")) continue;
      const rawPortrait = (skin.portraitId || "").trim();
      if (!rawPortrait) continue;

      const fileStem = rawPortrait.replace(/#/g, "_");
      if (!/^char_[a-z0-9_+-]+$/i.test(fileStem)) continue;

      const groupId = skin.displaySkin?.skinGroupId || "";
      const brand =
        (groupId && groupToBrand[groupId]) ||
        skin.displaySkin?.skinGroupName?.trim() ||
        null;
      const name =
        enSkinNames[skinId] ||
        skin.displaySkin?.skinName?.trim() ||
        skin.displaySkin?.skinGroupName?.trim() ||
        skinId;

      const entry: OperatorSkin = {
        id: skinId,
        name,
        brand,
        illustrator,
        imageUrl: `/uploads/art/${fileStem}.png`,
        avatarUrl: `/uploads/operators/${fileStem}.png`,
        isDynamic: Boolean(skin.dynIllustId),
      };

      const sortKey =
        typeof skin.displaySkin?.getTime === "number" &&
          skin.displaySkin.getTime > 0
          ? skin.displaySkin.getTime
          : (skin.displaySkin?.sortId ?? 0);

      if (!rawSkinsByChar[charId]) {
        rawSkinsByChar[charId] = [];
      }
      rawSkinsByChar[charId]!.push({ skin: entry, sortKey });
    }

    const skinsMap: Record<string, OperatorSkin[]> = {};
    for (const [charId, items] of Object.entries(rawSkinsByChar)) {
      items.sort((a, b) => a.sortKey - b.sortKey);
      skinsMap[charId] = items.map((x) => x.skin);
    }

    return { illustratorMap, skinsMap };
  } catch (err) {
    console.warn("[operators:sync] skin_table fetch skipped:", err);
    return { illustratorMap: {}, skinsMap: {} };
  }
}

async function fetchHandbookTeamMap(): Promise<Record<string, string>> {
  const url = `${ARKNIGHTS_RESOURCE_BASE}/gamedata/excel/handbook_team_table.json`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "kalsite-operator-sync" },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return {};
    const data = (await res.json()) as Record<
      string,
      { powerCode?: string; powerName?: string }
    >;
    const map: Record<string, string> = {};
    for (const [id, entry] of Object.entries(data)) {
      const label = (entry?.powerCode || entry?.powerName || "").trim();
      if (label && id !== "none") {
        map[id] = label;
      }
    }
    return map;
  } catch (err) {
    console.warn("[operators:sync] handbook_team_table fetch skipped:", err);
    return {};
  }
}

interface RawCharacter {
  name: string;
  appellation: string;
  rarity: number | string;
  profession: string;
  subProfessionId: string;
  position?: string | null;
  tagList?: string[] | null;
  phases?: Array<{
    attributesKeyFrames?: Array<{
      data?: {
        cost?: number;
        blockCnt?: number;
      };
    }>;
  }> | null;
  isNotObtainable: boolean;
  nationId?: string | null;
  groupId?: string | null;
  teamId?: string | null;
  mainPower?: {
    nationId?: string | null;
    groupId?: string | null;
    teamId?: string | null;
  } | null;
}

export const PROFESSION_MAP: Record<string, string> = {
  PIONEER: "Vanguard",
  WARRIOR: "Guard",
  TANK: "Defender",
  SNIPER: "Sniper",
  CASTER: "Caster",
  MEDIC: "Medic",
  SUPPORT: "Supporter",
  SPECIAL: "Specialist",
};

export const BRANCH_MAP: Record<string, string> = {
  // Vanguard
  pioneer: "Pioneer",
  charger: "Charger",
  tactician: "Tactician",
  bearer: "Standard Bearer",
  agent: "Agent",
  // Guard
  centurion: "Centurion",
  fighter: "Fighter",
  artsfghter: "Arts Fighter",
  instructor: "Instructor",
  lord: "Lord",
  sword: "Swordmaster",
  musha: "Soloblade",
  fearless: "Dreadnought",
  reaper: "Reaper",
  librator: "Liberator",
  crusher: "Crusher",
  hammer: "Earthshaker",
  primguard: "Primal Guard",
  mercenary: "Mercenary",
  // Defender
  protector: "Protector",
  guardian: "Guardian",
  unyield: "Juggernaut",
  artsprotector: "Arts Protector",
  duelist: "Duelist",
  fortress: "Fortress",
  shotprotector: "Sentinel Protector",
  primprotector: "Primal Protector",
  // Sniper
  fastshot: "Marksman",
  closerange: "Heavyshooter",
  aoesniper: "Artilleryman",
  longrange: "Deadeye",
  reaperrange: "Spreadshooter",
  siegesniper: "Besieger",
  bombarder: "Flinger",
  hunter: "Hunter",
  loopshooter: "Loopshooter",
  skybreaker: "Skybreaker",
  // Caster
  corecaster: "Core Caster",
  splashcaster: "Splash Caster",
  funnel: "Mech-Accord Caster",
  phalanx: "Phalanx Caster",
  mystic: "Mystic Caster",
  chain: "Chain Caster",
  blastcaster: "Blast Caster",
  primcaster: "Primal Caster",
  soulcaster: "Shaper Caster",
  // Medic
  physician: "Medic",
  ringhealer: "Multi-target Medic",
  healer: "Therapist",
  wandermedic: "Wandering Medic",
  incantationmedic: "Incantation Medic",
  chainhealer: "Chain Medic",
  // Supporter
  slower: "Decel Binder",
  underminer: "Hexer",
  bard: "Bard",
  blessing: "Abjurer",
  summoner: "Summoner",
  craftsman: "Artificer",
  ritualist: "Ritualist",
  counsellor: "Strategist",
  watchman: "Watchman",
  dispatcher: "Dispatcher",
  supportiveranger: "Supportive Ranger",
  // Specialist
  executor: "Executor",
  pusher: "Push Stroker",
  stalker: "Ambusher",
  hookmaster: "Hookmaster",
  geek: "Geek",
  merchant: "Merchant",
  traper: "Trapmaster",
  dollkeeper: "Dollkeeper",
  alchemist: "Alchemist",
  skywalker: "Skyranger",
};

const CYRILLIC_TO_LATIN: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "yo",
  ж: "zh",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "kh",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "shch",
  ъ: "",
  ы: "y",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
};

export function transliterateCyrillicToLatin(text: string): string {
  return text
    .split("")
    .map((ch) => {
      const lower = ch.toLowerCase();
      const mapped = CYRILLIC_TO_LATIN[lower];
      if (mapped === undefined) return ch;
      if (!mapped) return "";
      if (ch !== lower) {
        return mapped[0]!.toUpperCase() + mapped.slice(1);
      }
      return mapped;
    })
    .join("");
}

export function resolveLatinName(displayName: string): string | null {
  if (!NON_LATIN_SCRIPT_RE.test(displayName)) {
    return null;
  }

  const transliterated = transliterateCyrillicToLatin(displayName).trim();
  if (
    transliterated &&
    !NON_LATIN_SCRIPT_RE.test(transliterated) &&
    transliterated !== displayName
  ) {
    return transliterated.slice(0, 100);
  }

  return null;
}

export function parseRarity(raw: number | string): number {
  if (typeof raw === "number") {
    return Math.max(1, Math.min(6, raw + 1));
  }
  const match = String(raw).match(/(\d+)/);
  if (match) {
    const n = Number.parseInt(match[1]!, 10);
    return String(raw).toUpperCase().startsWith("TIER_")
      ? Math.max(1, Math.min(6, n))
      : Math.max(1, Math.min(6, n + 1));
  }
  return 1;
}

export function slugifyOperatorName(name: string, fallbackId = "op"): string {
  const transliterated = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/gi, "l")
    .replace(/²/g, "2")
    .toLowerCase()
    .split("")
    .map((ch) => CYRILLIC_TO_LATIN[ch] ?? ch)
    .join("");

  const slug = transliterated
    .replace(/['"`’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return (slug || fallbackId.toLowerCase().replace(/[^a-z0-9]+/g, "-")).slice(
    0,
    90,
  );
}

export function resolveBranchName(subProfessionId: string): string {
  const mapped = BRANCH_MAP[subProfessionId];
  if (mapped) return mapped;
  return subProfessionId
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

async function fileExistsNonEmpty(filePath: string): Promise<boolean> {
  try {
    const info = await stat(filePath);
    return info.isFile() && info.size > 0;
  } catch {
    return false;
  }
}

async function downloadFactionLogoToLocal(
  powerId: string,
  forceRedownload = false,
): Promise<string | null> {
  await mkdir(FACTION_UPLOADS_DIR, { recursive: true });
  const localFilename = `logo_${powerId.toLowerCase()}.png`;
  const targetPath = join(FACTION_UPLOADS_DIR, localFilename);

  if (!forceRedownload && (await fileExistsNonEmpty(targetPath))) {
    return `/uploads/factions/${localFilename}`;
  }

  const primaryRemote =
    CAMPLOGO_FILENAME_OVERRIDES[powerId.toLowerCase()] ?? `logo_${powerId}.png`;
  const capitalizedRemote = `logo_${powerId[0]!.toUpperCase()}${powerId.slice(1)}.png`;
  const candidates = Array.from(new Set([primaryRemote, capitalizedRemote]));

  for (const remoteName of candidates) {
    try {
      const res = await fetch(
        `${ARKNIGHTS_RESOURCE_BASE}/camplogo/${remoteName}`,
        {
          headers: { "User-Agent": "kalsite-operator-sync" },
        },
      );
      if (!res.ok) continue;
      const bytes = await res.arrayBuffer();
      if (bytes.byteLength === 0) continue;
      await Bun.write(targetPath, bytes);
      return `/uploads/factions/${localFilename}`;
    } catch {
      // try next candidate
    }
  }

  return null;
}

export async function ensureIconCached(
  filename: string,
): Promise<string | null> {
  const isClass = /^class_[a-z]+\.png$/i.test(filename);
  const isBranch = /^sub_[a-z0-9_]+_icon\.png$/i.test(filename);
  if (!isClass && !isBranch) {
    return null;
  }

  await mkdir(ICON_UPLOADS_DIR, { recursive: true });
  const targetPath = join(ICON_UPLOADS_DIR, filename);

  if (await fileExistsNonEmpty(targetPath)) {
    return targetPath;
  }

  const subPath = isClass ? `classes/${filename}` : `ui/subclass/${filename}`;
  for (const base of ARKNIGHTS_ICON_BASES) {
    try {
      const res = await fetch(`${base}/${subPath}`, {
        headers: { "User-Agent": "kalsite-operator-sync" },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) continue;
      const bytes = await res.arrayBuffer();
      if (bytes.byteLength === 0) continue;
      await Bun.write(targetPath, bytes);
      return targetPath;
    } catch {
      // try next mirror
    }
  }

  return null;
}

async function downloadIconToLocal(
  filename: string,
  forceRedownload = false,
): Promise<string | null> {
  const isClass = /^class_[a-z]+\.png$/i.test(filename);
  const isBranch = /^sub_[a-z0-9_]+_icon\.png$/i.test(filename);
  if (!isClass && !isBranch) return null;

  await mkdir(ICON_UPLOADS_DIR, { recursive: true });
  const targetPath = join(ICON_UPLOADS_DIR, filename);

  if (!forceRedownload && (await fileExistsNonEmpty(targetPath))) {
    return `/uploads/icons/${filename}`;
  }

  const subPath = isClass ? `classes/${filename}` : `ui/subclass/${filename}`;
  for (const base of ARKNIGHTS_ICON_BASES) {
    try {
      const res = await fetch(`${base}/${subPath}`, {
        headers: { "User-Agent": "kalsite-operator-sync" },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) continue;
      const bytes = await res.arrayBuffer();
      if (bytes.byteLength === 0) continue;
      await Bun.write(targetPath, bytes);
      return `/uploads/icons/${filename}`;
    } catch {
      // try next mirror
    }
  }

  return null;
}

const ART_MAX_WIDTH = 1600;
const ART_WEBP_QUALITY = 85;
const inFlightFullArt = new Map<string, Promise<string | null>>();

function parseFullArtStem(filename: string): string | null {
  const match = filename.match(/^(char_[a-z0-9_+-]+)\.(png|webp)$/i);
  return match?.[1] ?? null;
}

async function encodeFullArtWebp(input: Buffer | Uint8Array): Promise<Buffer> {
  return sharp(input)
    .resize({ width: ART_MAX_WIDTH, withoutEnlargement: true })
    .webp({ quality: ART_WEBP_QUALITY, effort: 2 })
    .toBuffer();
}

export async function ensureFullArtCached(
  filename: string,
): Promise<string | null> {
  const stem = parseFullArtStem(filename);
  if (!stem) {
    return null;
  }

  await mkdir(ART_UPLOADS_DIR, { recursive: true });
  const webpPath = join(ART_UPLOADS_DIR, `${stem}.webp`);

  if (await fileExistsNonEmpty(webpPath)) {
    return webpPath;
  }

  const existing = inFlightFullArt.get(stem);
  if (existing) {
    return existing;
  }

  const task = (async (): Promise<string | null> => {
    const pngPath = join(ART_UPLOADS_DIR, `${stem}.png`);

    // Generate WebP from any previously cached PNG in uploads/art/ (keeping original PNG)
    if (await fileExistsNonEmpty(pngPath)) {
      try {
        const pngBytes = Buffer.from(await Bun.file(pngPath).arrayBuffer());
        const webpBytes = await encodeFullArtWebp(pngBytes);
        await Bun.write(webpPath, webpBytes);
        return webpPath;
      } catch {
        return pngPath;
      }
    }

    try {
      const res = await fetch(
        `${ARKNIGHTS_RESOURCE_BASE}/charpack/${stem}.png`,
        {
          headers: { "User-Agent": "kalsite-operator-sync" },
          signal: AbortSignal.timeout(30000),
        },
      );
      if (!res.ok) return null;
      const rawBytes = Buffer.from(await res.arrayBuffer());
      if (rawBytes.byteLength === 0) return null;

      const webpBytes = await encodeFullArtWebp(rawBytes);
      await Bun.write(webpPath, webpBytes);
      return webpPath;
    } catch {
      return null;
    }
  })().finally(() => {
    inFlightFullArt.delete(stem);
  });

  inFlightFullArt.set(stem, task);
  return task;
}

export async function ensureOperatorAvatarCached(
  filename: string,
): Promise<string | null> {
  if (!/^char_[a-z0-9_+-]+\.png$/i.test(filename)) {
    return null;
  }

  await mkdir(OPERATOR_UPLOADS_DIR, { recursive: true });
  const targetPath = join(OPERATOR_UPLOADS_DIR, filename);

  if (await fileExistsNonEmpty(targetPath)) {
    return targetPath;
  }

  try {
    const res = await fetch(
      `${ARKNIGHTS_RESOURCE_BASE}/avatar/ASSISTANT/${filename}`,
      {
        headers: { "User-Agent": "kalsite-operator-sync" },
      },
    );
    if (!res.ok) return null;
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength === 0) return null;
    await Bun.write(targetPath, bytes);
    return targetPath;
  } catch {
    return null;
  }
}

async function downloadFullArtToLocal(
  filename: string,
  forceRedownload = false,
): Promise<
  | { status: "downloaded" }
  | { status: "skipped" }
  | { status: "failed"; reason: string }
> {
  const stem = parseFullArtStem(filename);
  if (!stem) {
    return { status: "failed", reason: "invalid filename" };
  }

  const webpPath = join(ART_UPLOADS_DIR, `${stem}.webp`);
  const pngPath = join(ART_UPLOADS_DIR, `${stem}.png`);

  if (!forceRedownload && (await fileExistsNonEmpty(webpPath))) {
    return { status: "skipped" };
  }

  // Convert existing local PNGs offline into WebP (keeping original PNGs intact)
  if (!forceRedownload && (await fileExistsNonEmpty(pngPath))) {
    try {
      const pngBytes = Buffer.from(await Bun.file(pngPath).arrayBuffer());
      const webpBytes = await encodeFullArtWebp(pngBytes);
      await Bun.write(webpPath, webpBytes);
      return { status: "downloaded" };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { status: "failed", reason: `webp convert failed: ${message}` };
    }
  }

  try {
    const res = await fetch(
      `${ARKNIGHTS_RESOURCE_BASE}/charpack/${stem}.png`,
      {
        headers: { "User-Agent": "kalsite-operator-sync" },
        signal: AbortSignal.timeout(30000),
      },
    );
    if (!res.ok) {
      return { status: "failed", reason: `HTTP ${res.status}` };
    }
    const rawBytes = Buffer.from(await res.arrayBuffer());
    if (rawBytes.byteLength === 0) {
      return { status: "failed", reason: "empty response" };
    }
    const webpBytes = await encodeFullArtWebp(rawBytes);
    await Bun.write(webpPath, webpBytes);
    return { status: "downloaded" };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { status: "failed", reason: message };
  }
}

export interface FullArtSyncSummary {
  total: number;
  downloaded: number;
  skipped: number;
  failed: number;
  failedItems: Array<{ filename: string; reason: string }>;
  durationMs: number;
}

let activeArtSyncPromise: Promise<FullArtSyncSummary> | null = null;

export function syncAllOperatorFullArt(options?: {
  forceRedownload?: boolean;
  concurrency?: number;
}): Promise<FullArtSyncSummary> {
  if (activeArtSyncPromise) {
    return activeArtSyncPromise;
  }

  activeArtSyncPromise = runSyncAllOperatorFullArt(options).finally(() => {
    activeArtSyncPromise = null;
  });
  return activeArtSyncPromise;
}

async function runSyncAllOperatorFullArt(options?: {
  forceRedownload?: boolean;
  concurrency?: number;
}): Promise<FullArtSyncSummary> {
  const startedAt = Date.now();
  const forceRedownload = Boolean(options?.forceRedownload);
  const concurrency = Math.max(1, Math.min(options?.concurrency ?? 12, 24));

  await mkdir(ART_UPLOADS_DIR, { recursive: true });

  const rows = await db
    .select({
      e1ImageUrl: operators.e1ImageUrl,
      e2ImageUrl: operators.e2ImageUrl,
      skins: operators.skins,
    })
    .from(operators)
    .where(eq(operators.isEnabled, true));

  const filenames: string[] = [];
  for (const row of rows) {
    const urls = [
      row.e1ImageUrl,
      row.e2ImageUrl,
      ...(row.skins ?? []).map((s) => s.imageUrl),
    ];
    for (const url of urls) {
      if (!url) continue;
      const match = url.match(/\/uploads\/art\/(char_[a-z0-9_+-]+\.png)$/i);
      if (match?.[1]) {
        filenames.push(match[1]);
      }
    }
  }

  console.log(
    `[operators:art] Syncing ${filenames.length} E1/E2 & skin full art files into uploads/art/ (skipping cached)...`,
  );

  let downloaded = 0;
  let skipped = 0;
  let failed = 0;
  const failedItems: Array<{ filename: string; reason: string }> = [];

  for (let i = 0; i < filenames.length; i += concurrency) {
    const chunk = filenames.slice(i, i + concurrency);
    const results = await Promise.all(
      chunk.map(async (fn) => ({
        filename: fn,
        result: await downloadFullArtToLocal(fn, forceRedownload),
      })),
    );
    for (const { filename, result } of results) {
      if (result.status === "downloaded") downloaded++;
      else if (result.status === "skipped") skipped++;
      else {
        failed++;
        failedItems.push({ filename, reason: result.reason });
        console.warn(`[operators:art] Failed: ${filename} (${result.reason})`);
      }
    }

    const done = Math.min(i + chunk.length, filenames.length);
    if (done === filenames.length || done % 96 < concurrency) {
      console.log(
        `[operators:art] Progress: ${done}/${filenames.length} (${downloaded} downloaded, ${skipped} cached, ${failed} failed)`,
      );
    }
  }

  const summary: FullArtSyncSummary = {
    total: filenames.length,
    downloaded,
    skipped,
    failed,
    failedItems,
    durationMs: Date.now() - startedAt,
  };

  console.log(
    `[operators:art] Done in ${summary.durationMs}ms: ${summary.downloaded} downloaded, ${summary.skipped} cached, ${summary.failed} failed.`,
  );
  if (failedItems.length > 0) {
    console.warn(
      `[operators:art] Failed files (${failedItems.length}):\n` +
      failedItems.map((f) => `  - ${f.filename} (${f.reason})`).join("\n"),
    );
  }
  if (failedItems.length > 0) {
    console.warn(
      `[operators:art] Failed files (${failedItems.length}):\n` +
      failedItems.map((f) => `  - ${f.filename} (${f.reason})`).join("\n"),
    );
  }

  return summary;
}

export async function downloadOperatorImageToLocal(
  remoteUrl: string,
  filename: string,
  forceRedownload = false,
): Promise<"downloaded" | "skipped" | "failed"> {
  await mkdir(OPERATOR_UPLOADS_DIR, { recursive: true });
  const targetPath = join(OPERATOR_UPLOADS_DIR, filename);

  if (!forceRedownload && (await fileExistsNonEmpty(targetPath))) {
    return "skipped";
  }

  try {
    const res = await fetch(remoteUrl, {
      headers: { "User-Agent": "kalsite-operator-sync" },
    });
    if (!res.ok) {
      return "failed";
    }
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength === 0) {
      return "failed";
    }
    await Bun.write(targetPath, bytes);
    return "downloaded";
  } catch {
    return "failed";
  }
}

export interface OperatorSyncSummary {
  source: string;
  totalFetched: number;
  inserted: number;
  updated: number;
  imagesDownloaded: number;
  imagesSkipped: number;
  imagesFailed: number;
  durationMs: number;
}

let activeSyncPromise: Promise<OperatorSyncSummary> | null = null;

export function syncOperatorsFromGitHub(options?: {
  forceRedownloadImages?: boolean;
}): Promise<OperatorSyncSummary> {
  if (activeSyncPromise) {
    return activeSyncPromise;
  }

  activeSyncPromise = runSyncOperatorsFromGitHub(options).finally(() => {
    activeSyncPromise = null;
  });
  return activeSyncPromise;
}

async function runSyncOperatorsFromGitHub(options?: {
  forceRedownloadImages?: boolean;
}): Promise<OperatorSyncSummary> {
  const startedAt = Date.now();
  const forceRedownload = Boolean(options?.forceRedownloadImages);

  const charTableUrl = `${ARKNIGHTS_RESOURCE_BASE}/gamedata/excel/character_table.json`;
  console.log(`[operators:sync] Fetching ${charTableUrl}...`);

  const [res, handbookMetaMap, teamMap, skinTableData] = await Promise.all([
    fetch(charTableUrl, {
      headers: { "User-Agent": "kalsite-operator-sync" },
    }),
    fetchHandbookMetaMap(),
    fetchHandbookTeamMap(),
    fetchSkinTableData(),
  ]);
  const { illustratorMap, skinsMap } = skinTableData;
  if (!res.ok) {
    throw new Error(
      `Failed to fetch character_table.json (${res.status} ${res.statusText})`,
    );
  }

  const charTable = (await res.json()) as Record<string, RawCharacter>;

  const playableEntries = Object.entries(charTable).filter(([charId, char]) => {
    if (!charId.startsWith("char_")) return false;
    if (char.isNotObtainable) return false;
    return Boolean(PROFESSION_MAP[char.profession]);
  });

  await mkdir(OPERATOR_UPLOADS_DIR, { recursive: true });
  await mkdir(FACTION_UPLOADS_DIR, { recursive: true });
  await mkdir(ART_UPLOADS_DIR, { recursive: true });
  await mkdir(ICON_UPLOADS_DIR, { recursive: true });

  const uniqueClasses = Array.from(
    new Set(
      playableEntries
        .map(([, char]) => PROFESSION_MAP[char.profession]?.toLowerCase())
        .filter((c): c is string => Boolean(c)),
    ),
  );
  const uniqueSubProfs = Array.from(
    new Set(
      playableEntries
        .map(([, char]) => char.subProfessionId?.trim().toLowerCase())
        .filter((s): s is string => Boolean(s)),
    ),
  );

  const classIconMap: Record<string, string> = {};
  const branchIconMap: Record<string, string> = {};
  await Promise.all([
    ...uniqueClasses.map(async (cls) => {
      const url = await downloadIconToLocal(`class_${cls}.png`, forceRedownload);
      if (url) classIconMap[cls] = url;
    }),
    ...uniqueSubProfs.map(async (sub) => {
      const url = await downloadIconToLocal(
        `sub_${sub}_icon.png`,
        forceRedownload,
      );
      if (url) branchIconMap[sub] = url;
    }),
  ]);

  const uniquePowerIds = Array.from(
    new Set(
      playableEntries
        .map(([, char]) => {
          const powerId =
            char.mainPower?.nationId ||
            char.nationId ||
            char.mainPower?.groupId ||
            char.groupId ||
            char.mainPower?.teamId ||
            char.teamId ||
            null;
          return powerId && powerId !== "none" ? powerId : null;
        })
        .filter((id): id is string => Boolean(id)),
    ),
  );

  const factionLogoMap: Record<string, string> = {};
  await Promise.all(
    uniquePowerIds.map(async (powerId) => {
      const localUrl = await downloadFactionLogoToLocal(
        powerId,
        forceRedownload,
      );
      if (localUrl) {
        factionLogoMap[powerId] = localUrl;
      }
    }),
  );

  const usedSlugs = new Set<string>();
  const prepared = playableEntries.map(([charId, char]) => {
    const name = (char.appellation || char.name || charId).trim().slice(0, 100);
    const latinName = resolveLatinName(name);
    const cnName = (char.name || name).trim().slice(0, 100);
    let slug = slugifyOperatorName(latinName || name, charId);
    if (usedSlugs.has(slug)) {
      slug = `${slug}-${charId.replace(/^char_/, "")}`.slice(0, 100);
    }
    usedSlugs.add(slug);

    const powerId =
      char.mainPower?.nationId ||
      char.nationId ||
      char.mainPower?.groupId ||
      char.groupId ||
      char.mainPower?.teamId ||
      char.teamId ||
      null;
    const faction =
      powerId && powerId !== "none"
        ? (teamMap[powerId] ?? powerId).slice(0, 80)
        : null;
    const factionLogoUrl =
      powerId && powerId !== "none" ? (factionLogoMap[powerId] ?? null) : null;

    const filename = `${charId}.png`;
    const rarity = parseRarity(char.rarity);
    const position = char.position
      ? (POSITION_MAP[char.position] ?? char.position.slice(0, 20))
      : null;
    const tags = Array.from(
      new Set(
        (char.tagList ?? [])
          .map((t) => t.trim())
          .filter(Boolean)
          .map((t) => TAG_MAP[t] ?? t),
      ),
    );
    const lastPhase =
      char.phases && char.phases.length > 0
        ? char.phases[char.phases.length - 1]
        : null;
    const baseData = lastPhase?.attributesKeyFrames?.[0]?.data;
    const dpCost =
      typeof baseData?.cost === "number" && Number.isFinite(baseData.cost)
        ? Math.round(baseData.cost)
        : null;
    const blockCount =
      typeof baseData?.blockCnt === "number" &&
        Number.isFinite(baseData.blockCnt)
        ? Math.round(baseData.blockCnt)
        : null;
    const hb = handbookMetaMap[charId];

    return {
      charId,
      rarity,
      row: {
        id: charId.slice(0, 36),
        name,
        latinName,
        cnName,
        slug,
        rarity,
        operatorClass: PROFESSION_MAP[char.profession]!,
        branch: resolveBranchName(char.subProfessionId).slice(0, 60),
        classIconUrl:
          classIconMap[PROFESSION_MAP[char.profession]!.toLowerCase()] ?? null,
        branchIconUrl:
          branchIconMap[char.subProfessionId?.trim().toLowerCase() ?? ""] ??
          null,
        position,
        tags: tags.length > 0 ? tags : null,
        dpCost,
        blockCount,
        faction,
        factionLogoUrl,
        gender: hb?.gender ?? null,
        race: hb?.race ?? null,
        infectionStatus: hb?.infectionStatus ?? null,
        birthplace: hb?.birthplace ?? null,
        height: hb?.height ?? null,
        illustrator: illustratorMap[charId] ?? null,
        imageUrl: `/uploads/operators/${filename}`,
        e1ImageUrl: `/uploads/art/${charId}_1.png`,
        e2ImageUrl: rarity >= 4 ? `/uploads/art/${charId}_2.png` : null,
        skins: skinsMap[charId] ?? [],
        releaseOrder: hb?.releaseOrder ?? null,
        isEnabled: true,
      },
      filename,
      remoteImageUrl: `${ARKNIGHTS_RESOURCE_BASE}/avatar/ASSISTANT/${filename}`,
    };
  });

  // Download operator avatar PNGs into local uploads/operators in bounded batches
  // (Full E1/E2 splash art in uploads/art/ is cached on-demand via GET /uploads/art/:filename to keep sync fast)
  let imagesDownloaded = 0;
  let imagesSkipped = 0;
  let imagesFailed = 0;
  const DOWNLOAD_CONCURRENCY = 16;

  for (let i = 0; i < prepared.length; i += DOWNLOAD_CONCURRENCY) {
    const chunk = prepared.slice(i, i + DOWNLOAD_CONCURRENCY);
    const results = await Promise.all(
      chunk.map((item) =>
        downloadOperatorImageToLocal(
          item.remoteImageUrl,
          item.filename,
          forceRedownload,
        ),
      ),
    );
    for (const status of results) {
      if (status === "downloaded") imagesDownloaded++;
      else if (status === "skipped") imagesSkipped++;
      else imagesFailed++;
    }
  }

  // Track existing IDs so we can report inserted vs updated accurately
  const existingRows = await db
    .select({ id: operators.id })
    .from(operators);
  const existingIds = new Set(existingRows.map((r) => r.id));

  let inserted = 0;
  let updated = 0;
  for (const item of prepared) {
    if (existingIds.has(item.row.id)) updated++;
    else inserted++;
  }

  // Batch upsert into PostgreSQL
  const BATCH_SIZE = 50;
  for (let i = 0; i < prepared.length; i += BATCH_SIZE) {
    const batch = prepared.slice(i, i + BATCH_SIZE).map((p) => p.row);
    await db
      .insert(operators)
      .values(batch)
      .onConflictDoUpdate({
        target: operators.id,
        set: {
          name: sql`excluded.name`,
          latinName: sql`excluded.latin_name`,
          cnName: sql`excluded.cn_name`,
          slug: sql`excluded.slug`,
          rarity: sql`excluded.rarity`,
          operatorClass: sql`excluded.class`,
          branch: sql`excluded.branch`,
          classIconUrl: sql`COALESCE(excluded.class_icon_url, ${operators.classIconUrl})`,
          branchIconUrl: sql`COALESCE(excluded.branch_icon_url, ${operators.branchIconUrl})`,
          position: sql`COALESCE(excluded.position, ${operators.position})`,
          tags: sql`COALESCE(excluded.tags, ${operators.tags})`,
          dpCost: sql`COALESCE(excluded.dp_cost, ${operators.dpCost})`,
          blockCount: sql`COALESCE(excluded.block_count, ${operators.blockCount})`,
          faction: sql`COALESCE(excluded.faction, ${operators.faction})`,
          factionLogoUrl: sql`COALESCE(excluded.faction_logo_url, ${operators.factionLogoUrl})`,
          gender: sql`COALESCE(excluded.gender, ${operators.gender})`,
          race: sql`COALESCE(excluded.race, ${operators.race})`,
          infectionStatus: sql`COALESCE(excluded.infection_status, ${operators.infectionStatus})`,
          birthplace: sql`COALESCE(excluded.birthplace, ${operators.birthplace})`,
          height: sql`COALESCE(excluded.height, ${operators.height})`,
          illustrator: sql`COALESCE(excluded.illustrator, ${operators.illustrator})`,
          imageUrl: sql`excluded.image_url`,
          e1ImageUrl: sql`COALESCE(excluded.e1_image_url, ${operators.e1ImageUrl})`,
          e2ImageUrl: sql`COALESCE(excluded.e2_image_url, ${operators.e2ImageUrl})`,
          skins: sql`excluded.skins`,
          releaseOrder: sql`COALESCE(excluded.release_order, ${operators.releaseOrder})`,
          isEnabled: true,
        },
      });
  }

  // Disable stale GitHub-synced entries no longer in character_table (preserve manual_* entries)
  const syncedSlugs = prepared.map((p) => p.row.slug);
  if (syncedSlugs.length > 0) {
    await db
      .update(operators)
      .set({ isEnabled: false })
      .where(
        sql`${notInArray(operators.slug, syncedSlugs)} AND ${operators.id} NOT LIKE 'manual_%'`,
      );
  }

  const summary: OperatorSyncSummary = {
    source: charTableUrl,
    totalFetched: prepared.length,
    inserted,
    updated,
    imagesDownloaded,
    imagesSkipped,
    imagesFailed,
    durationMs: Date.now() - startedAt,
  };

  console.log(
    `[operators:sync] Done in ${summary.durationMs}ms: ${summary.totalFetched} ops (${summary.inserted} new, ${summary.updated} updated), images: ${summary.imagesDownloaded} downloaded, ${summary.imagesSkipped} cached, ${summary.imagesFailed} failed.`,
  );

  return summary;
}

export async function saveManualOperatorImage(
  file: File,
  slug: string,
): Promise<string> {
  await mkdir(OPERATOR_UPLOADS_DIR, { recursive: true });
  const extMatch = file.name.toLowerCase().match(/\.(png|jpg|jpeg|webp)$/);
  const ext = extMatch ? extMatch[1] : "png";
  const safeSlug = slug.replace(/[^a-z0-9_-]/gi, "-").slice(0, 64) || "operator";
  const filename = `manual_${safeSlug}_${Date.now()}.${ext}`;
  const targetPath = join(OPERATOR_UPLOADS_DIR, filename);
  await Bun.write(targetPath, await file.arrayBuffer());
  return `/uploads/operators/${filename}`;
}

export async function ensureManualOperatorNotDisabled(id: string) {
  await db
    .update(operators)
    .set({ isEnabled: true })
    .where(eq(operators.id, id));
}
