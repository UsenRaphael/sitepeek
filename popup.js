const table = document.getElementById("info");

function addRow(label, value) {
  const row = table.insertRow();
  row.insertCell().textContent = label;
  row.insertCell().textContent = value;
}

// This function runs inside the web page to read its timing data.
function readTiming() {
  const nav = performance.getEntriesByType("navigation")[0];
  if (!nav) return null;
  const resources = performance.getEntriesByType("resource");
  const others = new Set(resources.map(r => new URL(r.name, location.href).hostname)
    .filter(h => h && h !== location.hostname));
  return {
    requests: resources.length,
    domains: others.size,
    images: document.images.length,
    scripts: document.scripts.length,
    links: document.links.length,
    status: nav.responseStatus,
    protocol: nav.nextHopProtocol,
    response: Math.round(nav.responseStart - nav.requestStart),
    load: Math.round(nav.loadEventEnd),
    size: Math.round(nav.transferSize / 1024)
  };
}

// Asks the current site for its headers to check common security settings.
async function readHeaders() {
  try {
    const reply = await fetch(location.href, { method: "HEAD" });
    const has = name => (reply.headers.has(name) ? "Yes" : "Missing");
    return [
      ["Server", reply.headers.get("server") || "Hidden"],
      ["HSTS", has("strict-transport-security")],
      ["Content policy", has("content-security-policy")],
      ["MIME protection", has("x-content-type-options")]
    ];
  } catch {
    return [["Headers", "Not available"]];
  }
}

async function main() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = new URL(tab.url);
  addRow("Domain", url.hostname);
  addRow("Secure", url.protocol === "https:" ? "Yes (HTTPS)" : "No");

  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: readTiming
    });
    if (!result) return addRow("Timing", "Not available");
    addRow("Status", result.status || "Unknown");
    addRow("Protocol", result.protocol || "Unknown");
    addRow("Server response", result.response + " ms");
    addRow("Page load", result.load > 0 ? result.load + " ms" : "Still loading");
    addRow("Transferred", result.size + " KB (main page)");
    addRow("Requests", result.requests);
    addRow("Other domains", result.domains);
    addRow("Images", result.images);
    addRow("Scripts", result.scripts);
    addRow("Links", result.links);
    const [{ result: headers }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: readHeaders
    });
    for (const [label, value] of headers || []) addRow(label, value);
  } catch (error) {
    addRow("Timing", "Chrome does not allow reading this page");
  }
}

main();
