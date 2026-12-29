import {
  pgTable,
  varchar,
  text,
  integer,
  boolean,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export interface OperatorSkin {
  id: string;
  name: string;
  brand: string | null;
  illustrator: string | null;
  imageUrl: string;
  avatarUrl: string;
  isDynamic: boolean;
}

export const operators = pgTable(
  "operators",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    name: varchar("name", { length: 100 }).notNull(),
    latinName: varchar("latin_name", { length: 100 }),
    cnName: varchar("cn_name", { length: 100 }).notNull(),
    slug: varchar("slug", { length: 100 }).notNull(),
    rarity: integer("rarity").notNull(),
    operatorClass: varchar("class", { length: 40 }).notNull(),
    branch: varchar("branch", { length: 60 }).notNull(),
    classIconUrl: varchar("class_icon_url", { length: 500 }),
    branchIconUrl: varchar("branch_icon_url", { length: 500 }),
    position: varchar("position", { length: 20 }),
    tags: text("tags").array(),
    dpCost: integer("dp_cost"),
    blockCount: integer("block_count"),
    faction: varchar("faction", { length: 80 }),
    factionLogoUrl: varchar("faction_logo_url", { length: 500 }),
    gender: varchar("gender", { length: 30 }),
    race: varchar("race", { length: 60 }),
    infectionStatus: varchar("infection_status", { length: 30 }),
    birthplace: varchar("birthplace", { length: 80 }),
    height: integer("height"),
    illustrator: varchar("illustrator", { length: 120 }),
    imageUrl: varchar("image_url", { length: 500 }).notNull(),
    e1ImageUrl: varchar("e1_image_url", { length: 500 }),
    e2ImageUrl: varchar("e2_image_url", { length: 500 }),
    skins: jsonb("skins").$type<OperatorSkin[]>().default([]).notNull(),
    releaseOrder: integer("release_order"),
    isEnabled: boolean("is_enabled").default(true).notNull(),
  },
  (table) => [
    uniqueIndex("operators_slug_unique").on(table.slug),
    index("operators_class_idx").on(table.operatorClass),
    index("operators_rarity_idx").on(table.rarity),
    index("operators_position_idx").on(table.position),
    index("operators_faction_idx").on(table.faction),
    index("operators_gender_idx").on(table.gender),
    index("operators_race_idx").on(table.race),
    index("operators_infection_idx").on(table.infectionStatus),
    index("operators_birthplace_idx").on(table.birthplace),
    index("operators_release_order_idx").on(table.releaseOrder),
  ],
);

export type Operator = typeof operators.$inferSelect;
export type NewOperator = typeof operators.$inferInsert;
