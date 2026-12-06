import { describe, expect, it } from "vitest";
import { cahierMaintenanceRequest, type WriteOperation } from "../../src/ecoledirecte/api/writes.js";

const base64 = (value: string) => Buffer.from(value, "utf8").toString("base64");

function maintenance(override: Record<string, unknown>): WriteOperation {
  return {
    kind: "manage_cahier_entry",
    accountId: 102,
    slot: { date: "2026-12-07", entityId: 24, entityType: "C", entityCode: "P5", subjectCode: "MATHS" },
    cahierId: 8950,
    side: "seance",
    change: { action: "edit", text: "Nouveau contenu" },
    ...override,
  } as unknown as WriteOperation;
}

function rawEntry(contenu: string | undefined, extra: Record<string, unknown> = {}) {
  return {
    idCDT: 8950,
    seance: { contenu: contenu === undefined ? "not-base64!!" : base64(contenu), idCDT: 0, documents: [] },
    ...extra,
  };
}

describe("cahierMaintenanceRequest edit guard", () => {
  it("rejects a guarded edit when expectedHtml is omitted without force", () => {
    expect(() =>
      cahierMaintenanceRequest(maintenance({}) as never, rawEntry("ancien"), "4.101.4"),
    ).toThrow("Provide the expected current HTML (expectedHtml) or set force: true");
  });

  it("accepts a guarded edit when expectedHtml matches the decoded content", () => {
    const mutation = cahierMaintenanceRequest(
      maintenance({ change: { action: "edit", expectedHtml: "<p>ancien</p>", text: "Nouveau contenu" } }) as never,
      rawEntry("<p>ancien</p>"),
      "4.101.4",
    );
    expect(mutation.url).toContain("cahierdetexte");
  });

  it("rejects a guarded edit when the content changed since preview", () => {
    expect(() =>
      cahierMaintenanceRequest(
        maintenance({ change: { action: "edit", expectedHtml: "<p>autre chose</p>", text: "Nouveau contenu" } }) as never,
        rawEntry("<p>ancien</p>"),
        "4.101.4",
      ),
    ).toThrow("The cahier text changed since preview");
  });

  it("forces an edit when force: true even with a mismatching expectedHtml", () => {
    const mutation = cahierMaintenanceRequest(
      maintenance({ change: { action: "edit", force: true, text: "Nouveau contenu" } }) as never,
      rawEntry("<p>ancien</p>"),
      "4.101.4",
    );
    expect(mutation.url).toContain("cahierdetexte");
  });

  it("refuses to edit blindly when the stored content cannot be decoded, even with force", () => {
    expect(() =>
      cahierMaintenanceRequest(
        maintenance({ change: { action: "edit", force: true, text: "Nouveau contenu" } }) as never,
        rawEntry(undefined),
        "4.101.4",
      ),
    ).toThrow("refusing to edit blindly");
  });

  it("still allows a forced delete when the content cannot be decoded", () => {
    const mutation = cahierMaintenanceRequest(
      maintenance({ change: { action: "delete", force: true } }) as never,
      rawEntry(undefined),
      "4.101.4",
    );
    expect(mutation.url).toContain("cahierdetexte/seance/8950");
  });
});
