import { browser } from "wxt/browser";

/** Mozilla doesn't allow add-ons to store data from private windows, so nothing may be saved there on its own. */
export const inPrivateWindow = () => !!browser.extension?.inIncognitoContext;
