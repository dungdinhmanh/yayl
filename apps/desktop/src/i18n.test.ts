import { describe, expect, it } from "vitest";
import { I18N } from "./i18n";

function placeholders(value: string): string[] {
  return [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
}

describe("i18n", () => {
  it("keeps the vi and en key sets identical", () => {
    expect(Object.keys(I18N.en).sort()).toEqual(Object.keys(I18N.vi).sort());
  });

  it("has no empty strings and matching placeholders", () => {
    for (const key of Object.keys(I18N.vi)) {
      expect(I18N.vi[key].trim(), key).not.toBe("");
      expect(I18N.en[key]?.trim(), key).not.toBe("");
      expect(placeholders(I18N.en[key] ?? ""), key).toEqual(placeholders(I18N.vi[key]));
    }
  });
});
