import { config } from "zod";

// Extension pages forbid eval, so zod shouldn't try it. It decides while the schemas are being created: import this first.
config({ jitless: true });
