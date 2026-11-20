import {
  linkedFields,
  ownVariantKeys,
  unlinkedFields,
  variantKeysOf,
} from "../variants";

describe("variants", () => {
  it("reads the recipe's own list", () => {
    expect(ownVariantKeys({ key: "a", variantKeys: ["b"] })).toEqual(["b"]);
    expect(ownVariantKeys({ key: "a" })).toEqual([]);
  });

  it("holds both ways, keeps only recipes that exist", () => {
    const recipes = [
      { key: "tiramisu", variantKeys: ["gone", "tiramisu"] },
      { key: "speculoos", variantKeys: ["tiramisu"] },
      { key: "matcha", variantKeys: ["tiramisu"] },
      { key: "quiche" },
    ];
    expect(variantKeysOf(recipes[0]!, recipes)).toEqual([
      "speculoos",
      "matcha",
    ]);
    expect(variantKeysOf(recipes[1]!, recipes)).toEqual(["tiramisu"]);
    expect(variantKeysOf(recipes[3]!, recipes)).toEqual([]);
  });

  it("links once", () => {
    expect(linkedFields({ key: "a", variantKeys: ["b"] }, "c")).toEqual({
      variantKeys: ["b", "c"],
    });
    expect(linkedFields({ key: "a", variantKeys: ["c"] }, "c")).toEqual({
      variantKeys: ["c"],
    });
  });

  it("unlinks from the list", () => {
    expect(unlinkedFields({ key: "a", variantKeys: ["b", "c"] }, "b")).toEqual({
      variantKeys: ["c"],
    });
  });
});
