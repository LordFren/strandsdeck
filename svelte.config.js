/** Svelte 5.63 marks these as old style. They keep working in Svelte 5, so they're left for a separate change. */
const LATER = new Set(["class_directive_deprecated", "action_deprecated", "const_tag_deprecated"]);

export default {
  compilerOptions: {
    warningFilter: (warning) => !LATER.has(warning.code),
  },
};
