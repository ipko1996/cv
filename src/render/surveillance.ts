// "Surveillance theater" – a human-only gag (see src/render/html.ts; crawlers
// and bots never receive it).
//
// A few hundred ms after load, a small, suspicious toast slides into the
// bottom-right corner for ~2 seconds: "📡 data sent to feed the LLM" (extra funny
// because this site deliberately has no LLM). Anyone who takes the bait and opens
// the console finds the "receipt": a real JS array of everything a page can read
// about you on arrival – IP/geo (server-side), referrer/source, a canvas + WebGL
// fingerprint, and a tongue-in-cheek cross-site session bluff – followed by the
// reveal that none of it ever left the browser.
//
// It renders a string only. It performs ZERO network requests – that is the
// whole joke, and a test enforces it.

export type Visitor = {
  ip?: string;
  city?: string;
  region?: string;
  country?: string;
  timezone?: string;
  isp?: string;
};

/** Toast headline – also the sentinel tests use to detect the gag. */
export const TOAST_TEXT = "By using this site you agreed to the Terms & Conditions";

// Inject the server-known bits as a safe JSON literal (escape `<` so a value can
// never break out of the <script>).
function srvJson(visitor: Visitor): string {
  return JSON.stringify({
    ip: visitor.ip ?? "",
    location: [visitor.city, visitor.region, visitor.country]
      .filter(Boolean)
      .join(", "),
    isp: visitor.isp ?? "",
    timezone: visitor.timezone ?? "",
  }).replace(/</g, "\\u003c");
}

/**
 * The inline client script: builds the toast + logs the harvested-data array.
 * Written with double-quoted JS strings and no backslash escapes so it survives
 * the template-literal wrapping intact.
 */
export function trackingScript(visitor: Visitor = {}): string {
  return `<script>
(function () {
  var nav = navigator, win = window, scr = screen, doc = document;
  var srv = ${srvJson(visitor)};
  var data = [];
  var add = function (signal, value) { data.push({ signal: signal, value: value }); };
  var t = function (fn, fb) { try { var r = fn(); return (r === null || r === undefined || r === "") ? (fb || "n/a") : r; } catch (e) { return fb || "blocked"; } };

  // The one you asked about: where you arrived from.
  add("source (referrer)", doc.referrer || "typed directly / a bookmark – how mysterious");
  add("IP address", srv.ip || "unknown (only visible in production)");
  add("approx. location", srv.location || "unknown (only visible in production)");
  add("network / ISP", srv.isp || "unknown (only visible in production)");
  add("browser", t(function () { return nav.userAgent; }));
  add("operating system", t(function () { return (nav.userAgentData && nav.userAgentData.platform) || nav.platform; }));
  add("languages", t(function () { return (nav.languages || [nav.language]).join(", "); }));
  add("screen", t(function () { return scr.width + "×" + scr.height + " @ " + (win.devicePixelRatio || 1) + "x, " + scr.colorDepth + "-bit"; }));
  add("window", t(function () { return win.innerWidth + "×" + win.innerHeight; }));
  add("timezone", srv.timezone || t(function () { return Intl.DateTimeFormat().resolvedOptions().timeZone; }));
  add("local time", t(function () { return new Date().toString(); }));
  add("CPU cores", t(function () { return String(nav.hardwareConcurrency || "?"); }));
  add("device memory", t(function () { return nav.deviceMemory ? nav.deviceMemory + " GB" : "undisclosed"; }));
  add("input", t(function () { return nav.maxTouchPoints > 0 ? "touchscreen (" + nav.maxTouchPoints + " pts)" : "mouse & keyboard"; }));
  add("connection", t(function () { return (nav.connection && nav.connection.effectiveType) || "n/a"; }));
  add("dark mode", t(function () { return win.matchMedia("(prefers-color-scheme: dark)").matches ? "yes" : "no"; }));
  add("Do Not Track", t(function () { return (nav.doNotTrack === "1" || win.doNotTrack === "1") ? "ON – respected (nothing to track anyway)" : "off"; }));
  add("cookies on this site", t(function () { return doc.cookie ? doc.cookie : "none set (told you)"; }));
  add("GPU", t(function () { var c = doc.createElement("canvas"); var gl = c.getContext("webgl") || c.getContext("experimental-webgl"); var d = gl.getExtension("WEBGL_debug_renderer_info"); return gl.getParameter(d.UNMASKED_RENDERER_WEBGL); }));
  add("canvas fingerprint", t(function () {
    var c = doc.createElement("canvas"); var ctx = c.getContext("2d");
    ctx.textBaseline = "top"; ctx.font = "14px Arial"; ctx.fillStyle = "#f60"; ctx.fillRect(0, 0, 120, 22);
    ctx.fillStyle = "#069"; ctx.fillText("cv.ipko.hu fingerprint 2026", 2, 2);
    var s = c.toDataURL(); var h = 0; for (var i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) | 0; }
    return "fp_" + (h >>> 0).toString(16);
  }));
  // Cross-site theater – no real request is made; browsers wall these off.
  add("cross-site sessions", "facebook · google · github · linkedin – checking… ✓ (kidding – those are cross-origin. but you felt that, didn't you?)");

  var log = function () {
    var h1 = "color:#f43f5e;font-weight:bold;font-size:13px";
    var h2 = "color:#f59e0b";
    var h3 = "color:#22c55e";
    console.log("%c📜 ${TOAST_TEXT} – here's the fine print you just 'accepted':", h1);
    try { console.table(data); } catch (e) {}
    console.log(data); // the raw array, in case console.table isn't your thing
    console.log("%c…relax. none of this left your browser. no request was made, nothing was stored, and there isn't even an LLM here – there never was. that's the whole bit. – Bálint", h3);
    console.log("%cmost sites grab all of the above (and more) before you read a word. the only difference: this one showed you.", h2);
  };

  // Battery is async – fold it in, then log exactly once.
  try {
    if (nav.getBattery) {
      nav.getBattery().then(function (b) { add("battery", Math.round(b.level * 100) + "%" + (b.charging ? " (charging)" : "")); }, function () {}).then(log);
    } else { add("battery", "n/a"); log(); }
  } catch (e) { log(); }

  // The suspicious little toast, bottom-right, ~2s.
  win.setTimeout(function () {
    var box = doc.createElement("div");
    box.setAttribute("role", "status");
    box.style.cssText = "position:fixed;bottom:16px;right:16px;z-index:2147483647;background:#0b0b0c;color:#f43f5e;font:600 12px/1.35 ui-monospace,SFMono-Regular,Menlo,monospace;padding:10px 12px;border:1px solid #f43f5e;border-radius:8px;box-shadow:0 8px 30px rgba(0,0,0,.45);max-width:250px;opacity:0;transform:translateY(8px);transition:opacity .3s,transform .3s";
    var line1 = doc.createElement("div");
    line1.textContent = "✅ ${TOAST_TEXT}";
    var line2 = doc.createElement("div");
    line2.textContent = "→ the fine print (everything I can already see): open the console · Ctrl/⌘+Shift+I";
    line2.style.cssText = "color:#9ca3af;font-weight:400;font-size:11px;margin-top:4px";
    box.appendChild(line1); box.appendChild(line2);
    doc.body.appendChild(box);
    win.requestAnimationFrame(function () { box.style.opacity = "1"; box.style.transform = "translateY(0)"; });
    win.setTimeout(function () { box.style.opacity = "0"; box.style.transform = "translateY(8px)"; win.setTimeout(function () { box.remove(); }, 400); }, 3000);
  }, 600);
})();
</script>`;
}
