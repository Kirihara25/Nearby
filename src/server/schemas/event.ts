import { z } from "zod";

export const categorySchema = z.enum(["event", "music", "food", "exhibition", "traffic", "other"]);
const longitude = z.number().min(-180).max(180);
const latitude = z.number().min(-90).max(90);
const isoDate = z.iso.datetime({ offset: true });

const eventFields = {
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(2000),
  category: categorySchema,
  location: z.object({ longitude, latitude }),
  addressLabel: z.string().trim().max(200).nullable().optional(),
  startAt: isoDate,
  endAt: isoDate.nullable().optional(),
  imagePaths: z.array(z.string().min(1).max(500)).max(1),
};

function validTime(data: { startAt?: string; endAt?: string | null }) {
  return !data.startAt || !data.endAt || new Date(data.endAt) > new Date(data.startAt);
}

export const createEventSchema = z.object({
  ...eventFields,
  imagePaths: eventFields.imagePaths.default([]),
}).refine(validTime, {
  path: ["endAt"], message: "结束时间必须晚于开始时间",
});

export const updateEventSchema = z.object({
  title: eventFields.title.optional(),
  description: eventFields.description.optional(),
  category: eventFields.category.optional(),
  location: eventFields.location.optional(),
  addressLabel: eventFields.addressLabel,
  startAt: eventFields.startAt.optional(),
  endAt: eventFields.endAt,
  imagePaths: eventFields.imagePaths.optional(),
}).refine((value) => Object.keys(value).length > 0, "至少提供一个要更新的字段")
  .refine(validTime, { path: ["endAt"], message: "结束时间必须晚于开始时间" });

export const eventIdSchema = z.uuid();

export const nearbyQuerySchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  radius: z.coerce.number().min(50).max(50_000).default(500),
  categories: z.string().optional().transform((value, ctx) => {
    if (!value) return undefined;
    const result = z.array(categorySchema).safeParse(value.split(","));
    if (!result.success) { ctx.addIssue({ code: "custom", message: "分类不合法" }); return z.NEVER; }
    return result.data;
  }),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const mapQuerySchema = z.object({
  bbox: z.string().transform((value, ctx) => {
    const values = value.split(",").map(Number);
    if (values.length !== 4 || values.some(Number.isNaN)) {
      ctx.addIssue({ code: "custom", message: "bbox 必须为 minLng,minLat,maxLng,maxLat" });
      return z.NEVER;
    }
    const [minLng, minLat, maxLng, maxLat] = values;
    if (minLng < -180 || maxLng > 180 || minLat < -90 || maxLat > 90 || minLng >= maxLng || minLat >= maxLat || maxLng - minLng > 10 || maxLat - minLat > 10) {
      ctx.addIssue({ code: "custom", message: "bbox 范围不合法或跨度超过 10 度" });
      return z.NEVER;
    }
    return { minLng, minLat, maxLng, maxLat };
  }),
  categories: z.string().optional().transform((value, ctx) => {
    if (!value) return undefined;
    const result = z.array(categorySchema).safeParse(value.split(","));
    if (!result.success) { ctx.addIssue({ code: "custom", message: "分类不合法" }); return z.NEVER; }
    return result.data;
  }),
  q: z.string().trim().min(1).max(50).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});
