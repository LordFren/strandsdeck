import { browser } from "wxt/browser";
import { createDefaultDashboard, parseDashboard, type Dashboard } from "@/lib/schema";
import { orderWidgets } from "./layouts.ts";

export const DASHBOARD_KEY = "dashboard";

/**
 * Reading and writing the dashboard outside the new tab page (toolbar popup, background script),
 * where the reactive store isn't running.
 */
export async function readLocal(): Promise<Dashboard> {
  const got = await browser.storage.local.get(DASHBOARD_KEY);
  return fromStored(got[DASHBOARD_KEY]);
}

/** A stored value (from storage or a storage change event) as a dashboard. */
export function fromStored(value: unknown): Dashboard {
  const d = parseDashboard(value) ?? createDefaultDashboard();
  orderWidgets(d);
  return d;
}

/** Apply `fn` to the stored dashboard and save it; open new tabs pick it up. */
export async function mutateDashboard<R>(fn: (d: Dashboard) => R): Promise<R> {
  const d = await readLocal();
  const result = fn(d);
  d.updatedAt = Math.max(Date.now(), d.updatedAt + 1);
  await browser.storage.local.set({ [DASHBOARD_KEY]: d });
  return result;
}
