import { and, asc, desc, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { db, operators, type NewOperator } from "../../database";

export interface OperatorQueryFilter {
  search?: string;
  nameOnly?: boolean;
  operatorClass?: string;
  rarity?: number;
  rarities?: number[];
  classes?: string[];
  limit?: number;
  includeDisabled?: boolean;
}

function escapeLikePattern(value: string): string {
  return value.replace(/[!%_]/g, (ch) => `!${ch}`);
}

export const OperatorsRepository = {
  async findMany(filter: OperatorQueryFilter = {}) {
    const conditions = [];
    let searchOrderExpr: SQL<number> | null = null;

    if (!filter.includeDisabled) {
      conditions.push(eq(operators.isEnabled, true));
    }

    const trimmedSearch = filter.search?.trim();
    if (trimmedSearch) {
      const qLower = trimmedSearch.toLowerCase();
      const escaped = escapeLikePattern(qLower);
      const containsPattern = `%${escaped}%`;
      const prefixPattern = `${escaped}%`;
      const wordSpacePattern = `% ${escaped}%`;
      const wordHyphenPattern = `%-${escaped}%`;

      const nameConditions = [
        sql`LOWER(${operators.name}) LIKE ${containsPattern} ESCAPE '!'`,
        sql`LOWER(COALESCE(${operators.latinName}, '')) LIKE ${containsPattern} ESCAPE '!'`,
        sql`LOWER(${operators.cnName}) LIKE ${containsPattern} ESCAPE '!'`,
        sql`LOWER(${operators.slug}) LIKE ${containsPattern} ESCAPE '!'`,
      ];

      if (filter.nameOnly) {
        conditions.push(or(...nameConditions)!);
      } else {
        conditions.push(
          or(
            ...nameConditions,
            sql`LOWER(${operators.operatorClass}) LIKE ${containsPattern} ESCAPE '!'`,
            sql`LOWER(${operators.branch}) LIKE ${containsPattern} ESCAPE '!'`,
            sql`LOWER(COALESCE(${operators.position}, '')) LIKE ${containsPattern} ESCAPE '!'`,
            sql`LOWER(COALESCE(${operators.faction}, '')) LIKE ${containsPattern} ESCAPE '!'`,
            sql`LOWER(COALESCE(${operators.gender}, '')) LIKE ${containsPattern} ESCAPE '!'`,
            sql`LOWER(COALESCE(${operators.race}, '')) LIKE ${containsPattern} ESCAPE '!'`,
            sql`LOWER(COALESCE(${operators.infectionStatus}, '')) LIKE ${containsPattern} ESCAPE '!'`,
            sql`LOWER(COALESCE(${operators.birthplace}, '')) LIKE ${containsPattern} ESCAPE '!'`,
            sql`LOWER(COALESCE(${operators.illustrator}, '')) LIKE ${containsPattern} ESCAPE '!'`,
          )!,
        );
      }

      searchOrderExpr = sql<number>`CASE
        WHEN LOWER(${operators.name}) = ${qLower}
          OR LOWER(COALESCE(${operators.latinName}, '')) = ${qLower}
          OR LOWER(${operators.cnName}) = ${qLower}
          OR LOWER(${operators.slug}) = ${qLower} THEN 0
        WHEN LOWER(${operators.name}) LIKE ${prefixPattern} ESCAPE '!'
          OR LOWER(COALESCE(${operators.latinName}, '')) LIKE ${prefixPattern} ESCAPE '!'
          OR LOWER(${operators.cnName}) LIKE ${prefixPattern} ESCAPE '!'
          OR LOWER(${operators.slug}) LIKE ${prefixPattern} ESCAPE '!' THEN 1
        WHEN LOWER(${operators.name}) LIKE ${wordSpacePattern} ESCAPE '!'
          OR LOWER(${operators.name}) LIKE ${wordHyphenPattern} ESCAPE '!'
          OR LOWER(COALESCE(${operators.latinName}, '')) LIKE ${wordSpacePattern} ESCAPE '!'
          OR LOWER(COALESCE(${operators.latinName}, '')) LIKE ${wordHyphenPattern} ESCAPE '!' THEN 2
        WHEN LOWER(${operators.name}) LIKE ${containsPattern} ESCAPE '!'
          OR LOWER(COALESCE(${operators.latinName}, '')) LIKE ${containsPattern} ESCAPE '!'
          OR LOWER(${operators.cnName}) LIKE ${containsPattern} ESCAPE '!'
          OR LOWER(${operators.slug}) LIKE ${containsPattern} ESCAPE '!' THEN 3
        ELSE 4
      END`;
    }

    if (filter.operatorClass) {
      conditions.push(eq(operators.operatorClass, filter.operatorClass));
    }

    if (filter.rarity) {
      conditions.push(eq(operators.rarity, filter.rarity));
    }

    if (filter.rarities && filter.rarities.length > 0) {
      conditions.push(inArray(operators.rarity, filter.rarities));
    }

    if (filter.classes && filter.classes.length > 0) {
      conditions.push(inArray(operators.operatorClass, filter.classes));
    }

    const orderByClauses = searchOrderExpr
      ? [
          asc(searchOrderExpr),
          sql`CHAR_LENGTH(${operators.name}) ASC`,
          asc(operators.name),
          sql`${operators.releaseOrder} DESC NULLS LAST`,
        ]
      : [
          sql`${operators.releaseOrder} DESC NULLS LAST`,
          desc(operators.rarity),
          asc(operators.name),
        ];

    const query = db
      .select()
      .from(operators)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(...orderByClauses);

    if (filter.limit && filter.limit > 0) {
      return query.limit(filter.limit);
    }

    return query;
  },

  findBySlug(slug: string) {
    return db.query.operators.findFirst({
      where: and(eq(operators.slug, slug), eq(operators.isEnabled, true)),
    });
  },

  findBySlugAny(slug: string) {
    return db.query.operators.findFirst({
      where: eq(operators.slug, slug),
    });
  },

  findById(id: string) {
    return db.query.operators.findFirst({
      where: eq(operators.id, id),
    });
  },

  async create(data: NewOperator) {
    const [inserted] = await db.insert(operators).values(data).returning();
    return inserted!;
  },

  async update(id: string, data: Partial<NewOperator>) {
    const [updated] = await db
      .update(operators)
      .set(data)
      .where(eq(operators.id, id))
      .returning();
    return updated;
  },

  async removeOrDisable(id: string) {
    try {
      await db.delete(operators).where(eq(operators.id, id));
      return { deleted: true as const };
    } catch {
      // Operator is referenced by historical game_players rows — soft-disable instead
      await db
        .update(operators)
        .set({ isEnabled: false })
        .where(eq(operators.id, id));
      return { deleted: false as const };
    }
  },
};
