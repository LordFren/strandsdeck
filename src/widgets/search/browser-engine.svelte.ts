import { browser } from "wxt/browser";

interface FirefoxSearch {
  get?: () => Promise<{ name: string; isDefault: boolean; favIconUrl?: string }[]>;
}

/** Name and icon of the browser's default search engine. Only Firefox tells; elsewhere both stay empty. */
class BrowserEngine {
  name = $state("");
  icon = $state("");
  #loaded: Promise<void> | undefined;

  load(): Promise<void> {
    return (this.#loaded ??= this.#read());
  }

  async #read() {
    try {
      const engines = await (browser.search as FirefoxSearch | undefined)?.get?.();
      const engine = engines?.find((e) => e.isDefault);
      this.name = engine?.name ?? "";
      this.icon = engine?.favIconUrl ?? "";
    } catch {
      // Searching works without it.
    }
  }
}

export const browserEngine = new BrowserEngine();
