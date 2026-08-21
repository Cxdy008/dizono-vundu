import z from "zod";

export const tagSchema = z.object({
  name: z.string().trim().min(1),
  slug: z.string().trim().min(1),
});

export const updateTagSchema = tagSchema.partial();

export type CreateTag = z.infer<typeof tagSchema>;
export type UpdateTag = z.infer<typeof updateTagSchema>;
