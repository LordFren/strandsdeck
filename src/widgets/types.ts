import type { Component } from "svelte";
import type { z } from "zod";
import type { WidgetInstance } from "@/lib/schema";
import type { IconName } from "@/lib/icons.generated";

export interface WidgetProps<S> {
  instance: WidgetInstance;
  /** The page this widget is on. */
  pageId: string;
  settings: S;
  editing: boolean;
  /** Persist new settings for this widget instance. */
  update: (settings: S) => void;
}

interface SettingsProps<S> {
  /** A mutable draft; the dialog saves it when the user clicks Save. */
  settings: S;
}

/**
 * Everything the dashboard needs to know about a widget type.
 * To add a widget: create `widgets/<name>/` with a definition like this and register it in `registry.ts`.
 */
export interface WidgetDefinition<S = any> {
  type: string;
  name: string;
  description: string;
  /** A Phosphor icon (see Icon.svelte). */
  icon: IconName;
  defaultSize: { w: number; h: number };
  minSize?: { w: number; h: number };
  /** Should apply defaults for every field so old/partial settings still parse. */
  settingsSchema: z.ZodType<S>;
  component: Component<WidgetProps<S>>;
  settingsComponent?: Component<SettingsProps<S>>;
  /** Height follows the content (every item shown, no inner scrolling); the user sets only the width. */
  fitContent?: boolean;
  /** A widget people adjust often: a settings button in its title row, so it needs no edit mode. */
  quickSettings?: boolean;
  /**
   * The component draws its own header (title, settings button) with its other actions, so the frame doesn't.
   * Its title is the widget's name until the user changes it; an empty one hides it.
   */
  ownHeader?: boolean;
}

export function defineWidget<S>(def: WidgetDefinition<S>): WidgetDefinition<S> {
  return def;
}
