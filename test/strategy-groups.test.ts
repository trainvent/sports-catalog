import { expect, it } from "vitest";
import { readGroups, splitNames } from "../lib/workbook/xlsx/strategy-groups.ts";

const location = "Strategie!G7";

it("keeps the typed group and progression order across spreadsheet line endings", () => {
  const groups = readGroups(" Zug: \r\n Klimmzug \r\nHoher Klimmzug\r\n \r\nDips:\r\nBarrendip", location);
  expect(groups).toEqual([
    { name: "Zug", exercises: ["Klimmzug", "Hoher Klimmzug"], location },
    { name: "Dips", exercises: ["Barrendip"], location },
  ]);
  expect(readGroups("", location)).toEqual([]);
  expect(splitNames("Dips, Zug\nBeine", location)).toEqual(["Dips", "Zug", "Beine"]);
});

it.each(["Zug", "Zug:", "Zug:\nKlimmzug\nDips:\nBarrendip", "Zug:\nKlimmzug\nklimmzug", "A,B:\nKlimmzug"])(
  "reports the draft cell for malformed groups %s",
  (text) => {
    expect(() => readGroups(text, location)).toThrow(location);
  },
);

it.each(["A, a", "Zug,,Dips", ""])("rejects duplicate or empty references %s", (text) => {
  expect(() => splitNames(text, location)).toThrow(location);
});
