import { describe, expect, it } from "vitest";
import { encodePlainText, markdownCahierToHtml, normalizeExpectedHtml } from "../../src/ecoledirecte/api/writes.js";

describe("ÉcoleDirecte cahier Markdown conversion", () => {
  it("converts list items, bold, and inline/display LaTeX to CKEditor HTML", () => {
    expect(markdownCahierToHtml("Réviser **les fractions**\n- **Exercice 1**\n* Résoudre \\(x_1^2 + x_2^2\\)\n\\[\n\\frac{a}{b}\n\\]\n$$x^2$$\n$x_3$"))
      .toBe('<p>Réviser <strong>les fractions</strong></p><ul><li><strong>Exercice 1</strong></li><li>Résoudre <span class="math-tex">\\(x_1^2 + x_2^2\\)</span></li></ul><p><span class="math-tex">\\[\n\\frac{a}{b}\n\\]</span><br><span class="math-tex">\\[x^2\\]</span><br><span class="math-tex">\\(x_3\\)</span></p>');
  });

  it("escapes ordinary HTML and keeps non-cahier message encoding unchanged", () => {
    expect(Buffer.from(encodePlainText("<x> & **not bold**", false), "base64").toString("utf8"))
      .toBe("<p>&lt;x&gt; &amp; <strong>not bold</strong></p>");
    expect(Buffer.from(encodePlainText("École $x$", true), "base64").toString("utf8"))
      .toBe("<p>&#201;cole &#36;x&#36;</p>");
  });

  it("normalizes only outer and line-ending differences for expectedHtml guards", () => {
    expect(normalizeExpectedHtml("\r\n<p>texte</p>\r\n")).toBe("<p>texte</p>");
    expect(normalizeExpectedHtml("<p> texte </p>")).not.toBe(normalizeExpectedHtml("<p>texte</p>"));
  });
});
