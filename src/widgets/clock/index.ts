import { defineWidget } from "../types";
import Clock from "./Clock.svelte";
import ClockSettings from "./ClockSettings.svelte";
import { ClockSettingsSchema } from "./schema";

export default defineWidget({
  type: "clock",
  name: "Clock",
  description: "Time and date, in any time zone, with an optional greeting.",
  icon: "clock",
  defaultSize: { w: 6, h: 3 },
  minSize: { w: 2, h: 1 },
  settingsSchema: ClockSettingsSchema,
  component: Clock,
  settingsComponent: ClockSettings,
});
