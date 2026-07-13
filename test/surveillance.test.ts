import { describe, it, expect } from "vitest";
import { trackingScript, TOAST_TEXT } from "../src/render/surveillance";

describe("trackingScript (surveillance theater)", () => {
  it("shows the suspicious toast headline", () => {
    expect(trackingScript()).toContain(TOAST_TEXT);
  });

  it("logs the harvested data as a real JS array via console.table", () => {
    const js = trackingScript();
    expect(js).toContain("console.table");
    expect(js).toContain("data.push"); // the array being built
    expect(js).toContain("referrer"); // the source/where-you-came-from signal
    expect(js).toContain("canvas fingerprint");
    expect(js).toContain("cross-site sessions");
  });

  it("embeds the server-known bits (IP / geo / ISP) when provided", () => {
    const js = trackingScript({
      ip: "203.0.113.7",
      city: "Budapest",
      country: "HU",
      isp: "Example Telecom",
    });
    expect(js).toContain("203.0.113.7");
    expect(js).toContain("Budapest");
    expect(js).toContain("Example Telecom");
  });

  it("escapes < in injected values so a value can't break out of <script>", () => {
    const js = trackingScript({ city: "<script>evil()</script>" });
    expect(js).not.toContain("<script>evil");
    expect(js).toContain("\\u003c"); // escaped form
  });

  it("NEVER exfiltrates anything – no network calls (the whole joke)", () => {
    const js = trackingScript({ ip: "203.0.113.7" });
    for (const forbidden of [
      "fetch(",
      "sendBeacon",
      "XMLHttpRequest",
      "WebSocket",
      "EventSource",
      "new Image(",
    ]) {
      expect(js).not.toContain(forbidden);
    }
  });

  it("uses first-person / impersonal voice – never the corporate 'we'", () => {
    const js = trackingScript();
    // no standalone "we" / "we're" / "our" (it's a personal site, not a company)
    expect(js).not.toMatch(/\bwe\b/i);
    expect(js).not.toMatch(/\bwe're\b/i);
    expect(js).not.toMatch(/\bour\b/i);
  });
});
