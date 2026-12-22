import { z } from "zod";

export const ClockSettingsSchema = z.object({
  hour12: z.boolean().default(false),
  showSeconds: z.boolean().default(false),
  showDate: z.boolean().default(true),
  greeting: z.boolean().default(false),
  name: z.string().default(""),
  /** IANA zone, e.g. "America/New_York"; empty = local. */
  timeZone: z.string().default(""),
  label: z.string().default(""),
});
export type ClockSettings = z.infer<typeof ClockSettingsSchema>;
