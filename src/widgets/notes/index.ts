import { z } from "zod";
import { defineWidget } from "../types";
import Notes from "./Notes.svelte";

const NotesSettingsSchema = z.object({
  text: z.string().default(""),
  fontSize: z.number().min(10).max(32).default(15),
});

export default defineWidget({
  type: "notes",
  name: "Notes",
  description: "A scratchpad with Markdown. Double-click to edit.",
  icon: "note-pencil",
  defaultSize: { w: 6, h: 5 },
  minSize: { w: 2, h: 2 },
  settingsSchema: NotesSettingsSchema,
  component: Notes,
});
