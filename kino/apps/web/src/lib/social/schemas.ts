import { z } from "zod";

export const titleSchema = z.object({
  tmdbId: z.number().int().positive(),
  mediaType: z.enum(["movie", "tv"]),
  title: z.string().trim().min(1).max(500),
  posterPath: z
    .string()
    .regex(/^\/[\w.-]+$/)
    .nullable(),
});
