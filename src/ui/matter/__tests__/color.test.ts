import { atLeastLight, lighter } from "../color";

describe("lighter", () => {
  it("mixes a hex color toward white by the given share", () => {
    expect(lighter("#000000", 0.5)).toBe("rgba(128,128,128,1)");
  });

  it("accepts an opaque rgba() color, as shade() returns it", () => {
    expect(lighter("rgba(100,50,0,1)", 0.5)).toBe("rgba(178,153,128,1)");
  });

  it("keeps the color at 0 and reaches white at 1", () => {
    expect(lighter("#336699", 0)).toBe("rgba(51,102,153,1)");
    expect(lighter("#336699", 1)).toBe("rgba(255,255,255,1)");
  });
});

describe("atLeastLight", () => {
  it("lightens a dark color toward white just enough to reach the minimum lightness", () => {
    expect(atLeastLight("#000000", 0.5, 1)).toBe("rgba(128,128,128,1)");
  });

  it("keeps a color that is already light enough", () => {
    expect(atLeastLight("#E9C27A", 0.5, 0.8)).toBe("rgba(233,194,122,0.8)");
  });
});
