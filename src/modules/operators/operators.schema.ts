import { z } from "zod";

export const VALID_OPERATOR_CLASSES = [
  "Vanguard",
  "Guard",
  "Defender",
  "Sniper",
  "Caster",
  "Medic",
  "Supporter",
  "Specialist",
] as const;

export const syncOperatorsSchema = z
  .object({
    forceRedownloadImages: z.boolean().optional().default(false),
  })
  .optional();

export const createOperatorSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  latinName: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  cnName: z.string().trim().min(1, "CN name is required").max(100),
  slug: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  rarity: z.coerce.number().int().min(1).max(6),
  operatorClass: z.enum(VALID_OPERATOR_CLASSES),
  branch: z.string().trim().min(1, "Branch is required").max(60),
  position: z
    .string()
    .trim()
    .max(20)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  tags: z.array(z.string().trim().min(1).max(40)).optional(),
  dpCost: z.coerce.number().int().min(0).max(999).optional(),
  blockCount: z.coerce.number().int().min(0).max(99).optional(),
  faction: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  gender: z
    .string()
    .trim()
    .max(30)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  race: z
    .string()
    .trim()
    .max(60)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  infectionStatus: z
    .string()
    .trim()
    .max(30)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  birthplace: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  height: z.coerce.number().int().min(1).max(9999).optional(),
  illustrator: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  releaseOrder: z.coerce.number().int().optional(),
  sourceImageUrl: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
});

export const updateOperatorSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100).optional(),
  latinName: z
    .string()
    .trim()
    .max(100)
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
  cnName: z.string().trim().min(1, "CN name is required").max(100).optional(),
  slug: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  rarity: z.coerce.number().int().min(1).max(6).optional(),
  operatorClass: z.enum(VALID_OPERATOR_CLASSES).optional(),
  branch: z.string().trim().min(1, "Branch is required").max(60).optional(),
  position: z
    .string()
    .trim()
    .max(20)
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
  tags: z.array(z.string().trim().min(1).max(40)).nullable().optional(),
  dpCost: z
    .union([z.number(), z.string(), z.null()])
    .optional()
    .transform((v) => {
      if (v === undefined) return undefined;
      if (v === null || v === "") return null;
      const n = Number(v);
      return Number.isInteger(n) ? n : undefined;
    }),
  blockCount: z
    .union([z.number(), z.string(), z.null()])
    .optional()
    .transform((v) => {
      if (v === undefined) return undefined;
      if (v === null || v === "") return null;
      const n = Number(v);
      return Number.isInteger(n) ? n : undefined;
    }),
  faction: z
    .string()
    .trim()
    .max(80)
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
  gender: z
    .string()
    .trim()
    .max(30)
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
  race: z
    .string()
    .trim()
    .max(60)
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
  infectionStatus: z
    .string()
    .trim()
    .max(30)
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
  birthplace: z
    .string()
    .trim()
    .max(80)
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
  height: z
    .union([z.number(), z.string(), z.null()])
    .optional()
    .transform((v) => {
      if (v === undefined) return undefined;
      if (v === null || v === "") return null;
      const n = Number(v);
      return Number.isInteger(n) ? n : undefined;
    }),
  illustrator: z
    .string()
    .trim()
    .max(120)
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
  releaseOrder: z
    .union([z.number(), z.string(), z.null()])
    .optional()
    .transform((v) => {
      if (v === undefined) return undefined;
      if (v === null || v === "") return null;
      const n = Number(v);
      return Number.isInteger(n) ? n : undefined;
    }),
  sourceImageUrl: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  isEnabled: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .optional()
    .transform((v) =>
      v === undefined ? undefined : typeof v === "boolean" ? v : v === "true",
    ),
});

export type CreateOperatorInput = z.infer<typeof createOperatorSchema>;
export type UpdateOperatorInput = z.infer<typeof updateOperatorSchema>;
