import { describe, it, expect } from "vitest";
import { classify } from "../src/lib/negotiate";

/** Build a Request with the given headers for classification. */
function reqWith(headers: Record<string, string>): Request {
  return new Request("http://localhost/", { headers });
}

const CHROME_UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

describe("classify", () => {
  it("treats a real browser navigation as human", () => {
    const req = reqWith({
      "user-agent": CHROME_UA,
      accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "sec-fetch-mode": "navigate",
    });
    expect(classify(req)).toBe("human");
  });

  it("treats a browser with html Accept but no sec-fetch as human", () => {
    const req = reqWith({ "user-agent": CHROME_UA, accept: "text/html" });
    expect(classify(req)).toBe("human");
  });

  it("treats curl as a bot", () => {
    const req = reqWith({ "user-agent": "curl/8.7.1", accept: "*/*" });
    expect(classify(req)).toBe("bot");
  });

  it("treats known LLM / scraper agents as bots", () => {
    for (const ua of [
      "GPTBot/1.0",
      "python-requests/2.32.0",
      "ClaudeBot/1.0",
      "CCBot/2.0",
      "Bytespider",
    ]) {
      expect(classify(reqWith({ "user-agent": ua, accept: "*/*" }))).toBe("bot");
    }
  });

  it("treats search / social crawlers as crawlers", () => {
    for (const ua of [
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
      "Twitterbot/1.0",
      "facebookexternalhit/1.1",
      "LinkedInBot/1.0",
      "Slackbot-LinkExpanding 1.0",
    ]) {
      expect(classify(reqWith({ "user-agent": ua }))).toBe("crawler");
    }
  });

  it("prefers the crawler lane even when a crawler UA also contains Mozilla", () => {
    // Googlebot sends a Mozilla-family UA; it must still be a crawler, not human.
    const req = reqWith({
      "user-agent":
        "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      accept: "text/html",
    });
    expect(classify(req)).toBe("crawler");
  });

  it("defaults to bot when signals are missing or ambiguous", () => {
    expect(classify(reqWith({}))).toBe("bot");
    expect(classify(reqWith({ accept: "*/*" }))).toBe("bot");
    // html-accepting but no browser UA and no sec-fetch → still bot (unsure)
    expect(classify(reqWith({ accept: "text/html" }))).toBe("bot");
  });

  it("classifies a bot even if it forges an html Accept, when the UA is a known bot", () => {
    const req = reqWith({ "user-agent": "GPTBot/1.0", accept: "text/html" });
    expect(classify(req)).toBe("bot");
  });
});
