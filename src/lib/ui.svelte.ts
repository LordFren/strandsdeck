import type { LinkRef } from "./favourites.ts";
import { inPrivateWindow } from "./private.ts";
import type { IconName } from "./icons.generated.ts";
import type { LayoutSize } from "./layouts.ts";

export type SettingsTab = "general" | "appearance" | "pages" | "search" | "backup";

export type LinkEditorState =
  | { mode: "add"; target?: { pageId: string; widgetId?: string }; initial?: { url?: string; title?: string } }
  | { mode: "edit"; ref: LinkRef };

export interface MenuItem {
  label: string;
  run: () => void;
  icon?: IconName;
  danger?: boolean;
  /** Draw a divider above this item. */
  divider?: boolean;
}

const PAGE_KEY = "strandsdeck.activePage";

function readActivePage(): string {
  try {
    return localStorage.getItem(PAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

/** UI state shared between components. */
class Ui {
  activePageId = $state(readActivePage());
  editing = $state(false);
  /** Edit mode: the smaller window size being previewed; null = the real one. */
  previewSize = $state<LayoutSize | null>(null);
  settingsOpen = $state(false);
  settingsTab = $state<SettingsTab | undefined>(undefined);
  addWidgetOpen = $state(false);
  configuringId = $state<string | null>(null);
  linkEditor = $state<LinkEditorState | null>(null);
  /** Create a page, or edit the page with this id. */
  pageEditor = $state<{ mode: "new" } | { mode: "edit"; id: string } | null>(null);
  contextMenu = $state<{ x: number; y: number; items: MenuItem[] } | null>(null);

  selectPage(id: string) {
    this.activePageId = id;
    if (inPrivateWindow()) return;
    try {
      localStorage.setItem(PAGE_KEY, id);
    } catch {
      /* private window */
    }
  }

  openSettings(tab?: SettingsTab) {
    this.settingsTab = tab;
    this.settingsOpen = true;
  }

  /** True while any dialog, panel or menu is open (Escape shouldn't also leave edit mode). */
  get overlayOpen() {
    return !!(this.settingsOpen || this.addWidgetOpen || this.configuringId || this.linkEditor || this.pageEditor || this.contextMenu);
  }
}

export const ui = new Ui();
