import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// The unit vitest config has no "@/..." alias, so the two modules that import each other
// through it are given stub partners here. Each test file imports the real module under test.
vi.mock("@/lib/api", () => ({ getApiBaseUrl: () => "/api" }));
vi.mock("@/lib/perf", () => ({ recordSample: () => {}, normalizePath: (p: string) => p }));

import { cn } from "../../src/lib/utils";
import { normalizePath } from "../../src/lib/perf";
import { getApiBaseUrl, setApiBaseUrl, getToken, saveToken, removeToken } from "../../src/lib/api";

describe("cn - Tailwind class merging", () => {
  const cases: [string, unknown[], string][] = [
    ["later padding wins", ["p-2", "p-4"], "p-4"],
    ["full padding overrides an earlier axis padding", ["px-2", "p-4"], "p-4"],
    ["axis padding after full padding is kept", ["p-4", "px-2"], "p-4 px-2"],
    ["later text colour wins", ["text-red-500", "text-blue-500"], "text-blue-500"],
    ["text size and text colour don't conflict", ["text-sm", "text-red-500"], "text-sm text-red-500"],
    ["falsy values are dropped", ["bg-red-500", false, null, undefined, ""], "bg-red-500"],
    ["object syntax keeps only truthy keys", [{ "font-bold": true, italic: false }], "font-bold"],
    ["arrays are flattened", [["a", "b"], ["c"]], "a b c"],
    ["no input gives an empty string", [], ""],
    ["same variant, later wins", ["hover:bg-red-500", "hover:bg-blue-500"], "hover:bg-blue-500"],
    ["different variants don't conflict", ["hover:bg-red-500", "bg-blue-500"], "hover:bg-red-500 bg-blue-500"],
    ["negative margin conflicts with margin", ["m-2", "-m-2"], "-m-2"],
    ["later width wins", ["w-full", "w-1/2"], "w-1/2"],
    ["later display wins", ["flex", "block"], "block"],
    ["later border radius wins", ["rounded", "rounded-lg"], "rounded-lg"],
    ["later border width wins", ["border", "border-2"], "border-2"],
    ["border colour and width don't conflict", ["border-red-500", "border-2"], "border-red-500 border-2"],
    ["same breakpoint, later wins", ["md:p-2", "md:p-4"], "md:p-4"],
    ["breakpoint and base don't conflict", ["md:p-2", "p-4"], "md:p-2 p-4"],
    ["dark variant, later wins", ["dark:text-white", "dark:text-black"], "dark:text-black"],
    ["arbitrary padding is overridden by a scale value", ["p-[10px]", "p-4"], "p-4"],
    ["arbitrary font size is overridden by a scale size", ["text-[14px]", "text-lg"], "text-lg"],
  ];
  for (const [label, input, expected] of cases) {
    it(`${label}: cn(${input.map((v) => JSON.stringify(v)).join(", ")}) = "${expected}"`, () => {
      expect(cn(...(input as Parameters<typeof cn>))).toBe(expected);
    });
  }
});

describe("normalizePath - grouping URLs for the perf dashboard", () => {
  const ID = "6ac1b2c3d4e5f6a7b8c9d0e1";
  const cases: [string, string][] = [
    [`/dentists/${ID}`, "/dentists/:id"],
    [`/dentists/${ID}?tab=reviews`, "/dentists/:id"],
    ["/a/123", "/a/:n"],
    ["/a/123/b", "/a/:n/b"],
    ["/a/12a", "/a/12a"],
    [`/dentists/${ID.toUpperCase()}`, "/dentists/:id"],
    [`/x/${"a".repeat(23)}`, `/x/${"a".repeat(23)}`],
    [`/x/${"1".repeat(24)}`, "/x/:id"],
    ["/", "/"],
    ["", ""],
    [`/api/children/${ID}/habits`, "/api/children/:id/habits"],
    [`/api/children/${ID}/habits/${ID}`, "/api/children/:id/habits/:id"],
    [`/page?id=${ID}`, "/page"],
    ["/v2/x", "/v2/x"],
    ["/2026/06", "/:n/:n"],
    ["GET /api/tips", "GET /api/tips"],
  ];
  for (const [input, expected] of cases) {
    it(`normalizes ${JSON.stringify(input)} to ${JSON.stringify(expected)}`, () => {
      expect(normalizePath(input)).toBe(expected);
    });
  }
});

describe("API base URL and token storage (browser globals stubbed)", () => {
  let store: Record<string, string>;
  beforeEach(() => {
    store = {};
    vi.stubGlobal("window", {});
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => (k in store ? store[k] : null),
      setItem: (k: string, v: string) => { store[k] = String(v); },
      removeItem: (k: string) => { delete store[k]; },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  const setCases: [string, string][] = [
    ["localhost:3001", "http://localhost:3001/api"],
    ["https://x.com", "https://x.com/api"],
    ["http://x.com/", "http://x.com/api"],
    ["http://x.com/api", "http://x.com/api"],
    ["  http://x.com  ", "http://x.com/api"],
    ["http://x.com///", "http://x.com/api"],
  ];
  for (const [input, stored] of setCases) {
    it(`setApiBaseUrl(${JSON.stringify(input)}) stores ${stored}`, () => {
      setApiBaseUrl(input);
      expect(store.denti_api_url).toBe(stored);
    });
  }
  it("setApiBaseUrl('') clears a previously stored URL", () => {
    store.denti_api_url = "http://old/api";
    setApiBaseUrl("");
    expect(store).not.toHaveProperty("denti_api_url");
  });
  it("setApiBaseUrl of whitespace clears a previously stored URL", () => {
    store.denti_api_url = "http://old/api";
    setApiBaseUrl("   ");
    expect(store).not.toHaveProperty("denti_api_url");
  });
  it("getApiBaseUrl strips trailing slashes from a stored URL", () => {
    store.denti_api_url = "http://x.com/api//";
    expect(getApiBaseUrl()).toBe("http://x.com/api");
  });
  it("getApiBaseUrl prefers a stored custom URL", () => {
    store.denti_api_url = "http://y.com/api";
    expect(getApiBaseUrl()).toBe("http://y.com/api");
  });
  it("getApiBaseUrl trims whitespace around a stored URL", () => {
    store.denti_api_url = "  http://z.com/api  ";
    expect(getApiBaseUrl()).toBe("http://z.com/api");
  });
  it("getApiBaseUrl ignores a whitespace-only stored URL", () => {
    store.denti_api_url = "   ";
    expect(getApiBaseUrl()).not.toBe("   ");
  });
  it("saveToken then getToken returns the token", () => {
    saveToken("abc.def.ghi");
    expect(getToken()).toBe("abc.def.ghi");
  });
  it("removeToken makes getToken return null", () => {
    saveToken("t");
    removeToken();
    expect(getToken()).toBeNull();
  });
  it("getToken returns null outside a browser (no window)", () => {
    vi.unstubAllGlobals();
    expect(getToken()).toBeNull();
  });
});
