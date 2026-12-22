import { DashboardSchema, SearchConfigSchema, ThemeSchema, type Dashboard, type Page, type WidgetInstance } from "./schema.ts";

export function newId(prefix = ""): string {
  const rand = globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  return prefix ? `${prefix}_${rand}` : rand;
}

export function createDefaultDashboard(): Dashboard {
  const page: Page = {
    id: newId("page"),
    name: "Home",
    widgets: [
      { id: newId("w"), type: "clock", frameless: true, x: 8, y: 0, w: 8, h: 3, settings: {} },
      { id: newId("w"), type: "search", frameless: true, x: 5, y: 3, w: 14, h: 2, settings: {} },
      {
        id: newId("w"),
        type: "links",
        title: "Favourites",
        x: 5,
        y: 5,
        w: 14,
        h: 4,
        settings: {
          links: [
            { id: newId("l"), title: "GitHub", url: "https://github.com" },
            { id: newId("l"), title: "YouTube", url: "https://youtube.com" },
            { id: newId("l"), title: "Reddit", url: "https://reddit.com" },
            { id: newId("l"), title: "Wikipedia", url: "https://wikipedia.org" },
          ],
        },
      },
    ],
  };
  return {
    version: 1,
    updatedAt: 0,
    theme: ThemeSchema.parse({}),
    search: SearchConfigSchema.parse({}),
    pages: [page],
    startPage: "",
    language: "auto",
  };
}

/** Validate unknown input (from storage or an import file); returns null when invalid. */
export function parseDashboard(input: unknown): Dashboard | null {
  const result = DashboardSchema.safeParse(input);
  return result.success ? result.data : null;
}

export function findPage(d: Dashboard, id: string | undefined): Page | undefined {
  return d.pages.find((p) => p.id === id);
}

export function findWidget(d: Dashboard, pageId: string | undefined, widgetId: string | undefined): WidgetInstance | undefined {
  return findPage(d, pageId)?.widgets.find((w) => w.id === widgetId);
}
