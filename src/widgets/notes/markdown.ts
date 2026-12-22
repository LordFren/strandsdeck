import DOMPurify from "dompurify";
import { marked } from "marked";

const purify = DOMPurify();
// The only form control Markdown makes is a task list's checkbox (read-only).
purify.addHook("uponSanitizeElement", (node, { tagName }) => {
  if (tagName === "input" && (node as Element).getAttribute("type")?.toLowerCase() !== "checkbox") (node as Element).remove();
});

/**
 * A note's Markdown as safe HTML. Notes can come from someone else's backup, so besides scripts this
 * drops whatever could make one look like part of the app: styles, our class names, form controls, dialogs.
 */
export function renderMarkdown(text: string): string {
  return purify.sanitize(marked.parse(text, { async: false, breaks: true, gfm: true }), {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["style", "form", "button", "select", "option", "textarea", "dialog"],
    FORBID_ATTR: ["style", "class", "id", "name", "popover"],
  });
}
