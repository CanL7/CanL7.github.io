import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const posts = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/posts" }),
  schema: z.object({
    title: z.string(),
    published: z.coerce.date(),
    description: z.string().optional().default(""),
    category: z.string().optional().default("随笔"),
    tags: z.array(z.string()).optional().default([]),
    draft: z.boolean().optional().default(false),
    featured: z.boolean().optional().default(false),
  }),
});

const notes = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/notes" }),
  schema: z.object({
    title: z.string(),
    published: z.coerce.date(),
    description: z.string().optional().default(""),
    group: z.string().optional().default("Java 核心"),
    tags: z.array(z.string()).optional().default([]),
    draft: z.boolean().optional().default(false),
  }),
});

const moments = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/moments" }),
  schema: z.object({
    date: z.coerce.date(),
    tag: z.string().optional().default("日常"),
  }),
});

export const collections = { posts, notes, moments };
