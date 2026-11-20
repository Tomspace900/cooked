import {
  linkedFields,
  ownVariantKeys,
  unlinkedFields,
  variantKeysOf,
} from "../variants";

describe("variants", () => {
  it("reads the list and the old single field", () => {
    expect(
      ownVariantKeys({ key: "a", variantKeys: ["b"], variantKey: "c" }),
    ).toEqual(["b", "c"]);
    expect(ownVariantKeys({ key: "a", variantKey: "b" })).toEqual(["b"]);
    expect(ownVariantKeys({ key: "a" })).toEqual([]);
  });

  it("holds both ways, keeps only recipes that exist", () => {
    const recipes = [
      { key: "tiramisu", variantKeys: ["gone", "tiramisu"] },
      { key: "speculoos", variantKeys: ["tiramisu"] },
      { key: "matcha", variantKey: "tiramisu" },
      { key: "quiche" },
    ];
    expect(variantKeysOf(recipes[0]!, recipes)).toEqual([
      "speculoos",
      "matcha",
    ]);
    expect(variantKeysOf(recipes[1]!, recipes)).toEqual(["tiramisu"]);
    expect(variantKeysOf(recipes[3]!, recipes)).toEqual([]);
  });

  it("links once, and clears the old field", () => {
    expect(linkedFields({ key: "a", variantKey: "b" }, "c")).toEqual({
      variantKeys: ["b", "c"],
      variantKey: undefined,
    });
    expect(linkedFields({ key: "a", variantKeys: ["c"] }, "c")).toEqual({
      variantKeys: ["c"],
      variantKey: undefined,
    });
  });

  it("unlinks from the list and from the old field", () => {
    expect(unlinkedFields({ key: "a", variantKeys: ["b", "c"] }, "b")).toEqual({
      variantKeys: ["c"],
      variantKey: undefined,
    });
    expect(unlinkedFields({ key: "a", variantKey: "b" }, "b")).toEqual({
      variantKeys: [],
      variantKey: undefined,
    });
  });
});
