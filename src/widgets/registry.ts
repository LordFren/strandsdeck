import clock from "./clock";
import embed from "./embed";
import links from "./links";
import news from "./news";
import notes from "./notes";
import search from "./search";
import type { WidgetDefinition } from "./types";
import { tOr } from "@/lib/i18n/core";

/** Every available widget type. Order is the order shown in the "Add widget" picker. */
export const widgets: WidgetDefinition[] = [links, search, clock, news, notes, embed];

const byType = new Map(widgets.map((w) => [w.type, w]));

export function getWidget(type: string): WidgetDefinition | undefined {
  return byType.get(type);
}

/** The widget type's name in the current language. */
export function widgetName(def: WidgetDefinition): string {
  return tOr(`widgets.${def.type}.name`, def.name);
}

/** The title to show on a widget: its own, else its type's name where the widget always has a header. */
export function widgetTitle(def: WidgetDefinition | undefined, title: string | undefined): string {
  return title ?? (def?.ownHeader ? widgetName(def) : "");
}

export function widgetDescription(def: WidgetDefinition): string {
  return tOr(`widgets.${def.type}.description`, def.description);
}

/** Parse stored settings with the widget's schema, falling back to defaults when they're broken. */
export function parseSettings(def: WidgetDefinition, raw: unknown): any {
  const r = def.settingsSchema.safeParse(raw ?? {});
  return r.success ? r.data : def.settingsSchema.parse({});
}
