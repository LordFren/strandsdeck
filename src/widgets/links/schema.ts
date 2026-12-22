import { z } from "zod";

const LinkSchema = z.object({
  id: z.string(),
  title: z.string().default(""),
  url: z.string(),
  /** Emoji or image URL; empty = favicon. */
  icon: z.string().optional(),
  /** Tile background behind the logo (CSS colour); unset = automatic (dark for light logos, else white). */
  bg: z.string().optional(),
});
export type Link = z.infer<typeof LinkSchema>;

export const LinksSettingsSchema = z.object({
  links: z.array(LinkSchema).default([]),
  layout: z.enum(["tiles", "list"]).default("tiles"),
  iconSize: z.number().min(16).max(96).default(40),
  newTab: z.boolean().default(false),
  /** Show a "+" tile for adding favourites straight from the page. */
  showAdd: z.boolean().default(true),
});
export type LinksSettings = z.infer<typeof LinksSettingsSchema>;
