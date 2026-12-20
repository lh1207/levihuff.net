const endpoint = (process.env.GOATCOUNTER_ENDPOINT || "").trim();

function validateEndpoint(value) {
  if (!value) return "";
  const url = URL.parse(value);
  if (!url || url.protocol !== "https:" || !url.pathname.endsWith("/count") ||
      url.username || url.password || url.search || url.hash) {
    throw new Error("[analytics] GOATCOUNTER_ENDPOINT must be an HTTPS GoatCounter /count endpoint");
  }
  return url.href;
}

module.exports = { goatCounterEndpoint: validateEndpoint(endpoint) };
