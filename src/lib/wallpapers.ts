import type { Theme } from "@/lib/schema";

/** A photo bundled in public/wallpapers/ (downloaded by scripts/fetch-wallpapers.mjs). */
export interface Wallpaper {
  id: string;
  /** Path inside the extension; stored as `theme.background.value` with type "image". */
  file: string;
  thumb: string;
  title: string;
  author: string;
  authorUrl: string;
  photoUrl: string;
  /** Bright enough that text drawn straight on it should be dark. */
  light: boolean;
}

// Unsplash asks for these on attribution links.
const UTM = "utm_source=strandsdeck&utm_medium=referral";
export const UNSPLASH_URL = `https://unsplash.com/?${UTM}`;

function photo(slug: string, unsplashId: string, title: string, author: string, username: string, light = false): Wallpaper {
  return {
    id: slug,
    file: `/wallpapers/${slug}.jpg`,
    thumb: `/wallpapers/thumbs/${slug}.jpg`,
    title,
    author,
    authorUrl: `https://unsplash.com/@${username}?${UTM}`,
    photoUrl: `https://unsplash.com/photos/${unsplashId}?${UTM}`,
    light,
  };
}

export const WALLPAPERS: readonly Wallpaper[] = [
  photo(
    "aytac-metallic-curves",
    "eWH3JWOBzIo",
    "Abstract metallic curves with colorful reflections on a dark background",
    "Veli Batuhan Aytaç",
    "onesegsub",
  ),
  photo("wesfly-iridescent", "Fhst2cXwQXQ", "Abstract dark background with iridescent light reflections", "wesfly", "blender_person"),
  photo("planet-volumes-blue-yellow", "ZNSUJ-JQP-c", "A blurry image of a blue and yellow object", "Planet Volumes", "planetvolumes"),
  photo("fakurian-cd-disc", "j2rYlCTZZ4g", "A close up of a CD disc on a black background", "Milad Fakurian", "fakurian"),
  photo("codioful-purple-orange", "DKDFBtmZSz8", "Purple, yellow and orange color", "Codioful (Formerly Gradienta)", "codioful"),
  photo("cohen-white-blue", "EJhtDSR-ghc", "A close up of a white and blue object", "Noam Cohen", "semineural"),
  photo("kliatskyi-four-curves", "mRY6jbGTjYg", "A black background with four curved objects", "Andrew Kliatskyi", "kirp"),
];

/** The bundled wallpaper currently used as the background, if any. */
export function wallpaperFor(theme: Theme): Wallpaper | undefined {
  const { type, value } = theme.background;
  return type === "image" ? WALLPAPERS.find((w) => w.file === value) : undefined;
}
