const OPEN_METEO_BASE = "https://api.open-meteo.com/v1/forecast";
const GEOJS_URL = "https://get.geojs.io/v1/ip/geo.json";
const TRADINGVIEW_SCANNER_BASE = "https://scanner.tradingview.com";
const FETCH_TIMEOUT_MS = 4500;
const WEATHER_CACHE_TTL_SECONDS = 600;
const STOCKS_CACHE_TTL_SECONDS = 180;
const STOCK_LIMIT = 20;

const EXCHANGES = {
  nyse: {
    id: "nyse",
    label: "NYSE",
    market: "america",
    exchange: "NYSE",
    currency: "USD",
  },
  asx: {
    id: "asx",
    label: "ASX",
    market: "australia",
    exchange: "ASX",
    currency: "AUD",
  },
};

/**
 * Maps WMO weather interpretation codes to a concise condition key and label.
 * Reference: https://open-meteo.com/en/docs
 */
function mapWeatherCode(code, isDay) {
  if (code === 0) {
    return {
      condition: isDay ? "clear-day" : "clear-night",
      label: "Clear",
    };
  }
  if (code === 1 || code === 2) {
    return {
      condition: isDay ? "partly-cloudy-day" : "partly-cloudy-night",
      label: "Partly cloudy",
    };
  }
  if (code === 3) {
    return { condition: "cloudy", label: "Overcast" };
  }
  if (code === 45 || code === 48) {
    return { condition: "fog", label: "Foggy" };
  }
  if (code >= 51 && code <= 57) {
    return { condition: "drizzle", label: "Drizzle" };
  }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return { condition: "rain", label: "Rain" };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { condition: "snow", label: "Snow" };
  }
  if (code >= 95 && code <= 99) {
    return { condition: "thunderstorm", label: "Thunderstorm" };
  }
  return {
    condition: isDay ? "partly-cloudy-day" : "partly-cloudy-night",
    label: "Weather",
  };
}

function parseCoordinate(value, min, max) {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

async function resolveLocation(request, url) {
  // 1. Optional explicit coordinates via query params
  const queryLat = parseCoordinate(url.searchParams.get("lat"), -90, 90);
  const queryLon = parseCoordinate(url.searchParams.get("lon"), -180, 180);
  if (queryLat !== null && queryLon !== null) {
    return { latitude: queryLat, longitude: queryLon, city: null };
  }

  const cf = request.cf;
  const isLiveCloudflareEdge = Boolean(request.headers.get("cf-ray"));

  // 2. Production Cloudflare edge geolocation (instant, no permission prompt)
  if (isLiveCloudflareEdge && cf) {
    const cfLat = parseCoordinate(cf.latitude, -90, 90);
    const cfLon = parseCoordinate(cf.longitude, -180, 180);
    if (cfLat !== null && cfLon !== null) {
      return {
        latitude: cfLat,
        longitude: cfLon,
        city: typeof cf.city === "string" && cf.city ? cf.city : null,
      };
    }
  }

  // 3. Local dev fallback: resolve developer's real IP location via GeoJS
  try {
    const geoRes = await fetch(GEOJS_URL, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { Accept: "application/json" },
    });
    if (geoRes.ok) {
      const geo = await geoRes.json();
      const geoLat = parseCoordinate(geo.latitude, -90, 90);
      const geoLon = parseCoordinate(geo.longitude, -180, 180);
      if (geoLat !== null && geoLon !== null) {
        return {
          latitude: geoLat,
          longitude: geoLon,
          city: typeof geo.city === "string" && geo.city ? geo.city : null,
        };
      }
    }
  } catch {
    // Fall through to cf object if available
  }

  // 4. Fallback to Miniflare / mocked request.cf coordinates if present
  if (cf) {
    const cfLat = parseCoordinate(cf.latitude, -90, 90);
    const cfLon = parseCoordinate(cf.longitude, -180, 180);
    if (cfLat !== null && cfLon !== null) {
      return {
        latitude: cfLat,
        longitude: cfLon,
        city: typeof cf.city === "string" && cf.city ? cf.city : null,
      };
    }
  }

  return null;
}

function jsonResponse(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...extraHeaders,
    },
  });
}

async function handleWeather(request, url) {
  if (request.method !== "GET") {
    return jsonResponse({ error: "Method not allowed" }, 405, {
      Allow: "GET",
    });
  }

  const location = await resolveLocation(request, url);
  if (!location) {
    return jsonResponse({ error: "Location unavailable" }, 503, {
      "Cache-Control": "no-store",
    });
  }

  // Round to ~1.1 km precision for privacy and edge cache reuse
  const lat = location.latitude.toFixed(2);
  const lon = location.longitude.toFixed(2);
  const upstreamUrl =
    `${OPEN_METEO_BASE}?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}` +
    "&current=temperature_2m,weather_code,is_day&temperature_unit=celsius";

  try {
    const upstreamRes = await fetch(upstreamUrl, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { Accept: "application/json" },
      cf: {
        cacheTtl: WEATHER_CACHE_TTL_SECONDS,
        cacheEverything: true,
      },
    });

    if (!upstreamRes.ok) {
      console.error(
        JSON.stringify({
          event: "weather_upstream_error",
          status: upstreamRes.status,
        })
      );
      return jsonResponse({ error: "Weather provider unavailable" }, 502, {
        "Cache-Control": "no-store",
      });
    }

    const data = await upstreamRes.json();
    const current = data?.current;
    const rawTemp = current?.temperature_2m;
    const weatherCode = current?.weather_code;
    const isDay = current?.is_day === 1;

    if (typeof rawTemp !== "number" || !Number.isFinite(rawTemp)) {
      return jsonResponse({ error: "Invalid weather data" }, 502, {
        "Cache-Control": "no-store",
      });
    }

    const mapped = mapWeatherCode(weatherCode, isDay);

    return jsonResponse(
      {
        temperature: Math.round(rawTemp),
        unit: "C",
        weatherCode,
        condition: mapped.condition,
        label: mapped.label,
        city: location.city,
      },
      200,
      {
        "Cache-Control": `private, max-age=${WEATHER_CACHE_TTL_SECONDS}`,
      }
    );
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "weather_fetch_failed",
        message: error instanceof Error ? error.message : String(error),
      })
    );
    return jsonResponse({ error: "Weather request failed" }, 502, {
      "Cache-Control": "no-store",
    });
  }
}

async function handleStocks(request, url, ctx) {
  if (request.method !== "GET") {
    return jsonResponse({ error: "Method not allowed" }, 405, {
      Allow: "GET",
    });
  }

  const exchangeParam = (url.searchParams.get("exchange") || "nyse").toLowerCase();
  const config = EXCHANGES[exchangeParam];
  if (!config) {
    return jsonResponse({ error: "Unsupported exchange. Use 'nyse' or 'asx'." }, 400, {
      "Cache-Control": "no-store",
    });
  }

  const cache = typeof caches !== "undefined" ? caches.default : null;
  const cacheKey = new Request(
    `https://mtsfernando.com/api/stocks?exchange=${config.id}`,
    { method: "GET" }
  );

  if (cache) {
    try {
      const cached = await cache.match(cacheKey);
      if (cached) return cached;
    } catch {
      // Proceed to upstream if cache lookup fails
    }
  }

  const scannerUrl = `${TRADINGVIEW_SCANNER_BASE}/${config.market}/scan`;
  const payload = {
    filter: [
      { left: "exchange", operation: "equal", right: config.exchange },
      { left: "type", operation: "equal", right: "stock" },
      { left: "volume", operation: "greater", right: 0 },
      { left: "close", operation: "greater", right: 0 },
    ],
    options: { lang: "en" },
    markets: [config.market],
    symbols: { query: { types: [] }, tickers: [] },
    columns: ["name", "description", "close", "change", "volume", "currency"],
    sort: { sortBy: "volume", sortOrder: "desc" },
    range: [0, STOCK_LIMIT],
  };

  try {
    const upstreamRes = await fetch(scannerUrl, {
      method: "POST",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!upstreamRes.ok) {
      console.error(
        JSON.stringify({
          event: "stocks_upstream_error",
          exchange: config.label,
          status: upstreamRes.status,
        })
      );
      return jsonResponse({ error: "Market data provider unavailable" }, 502, {
        "Cache-Control": "no-store",
      });
    }

    const raw = await upstreamRes.json();
    const rows = Array.isArray(raw?.data) ? raw.data : [];

    const stocks = rows
      .map((row) => {
        const cols = Array.isArray(row?.d) ? row.d : [];
        const [symbol, name, price, changePercent, volume, currency] = cols;
        if (
          typeof symbol !== "string" ||
          typeof price !== "number" ||
          !Number.isFinite(price) ||
          typeof volume !== "number" ||
          !Number.isFinite(volume)
        ) {
          return null;
        }
        return {
          symbol,
          name: typeof name === "string" ? name : symbol,
          price,
          changePercent:
            typeof changePercent === "number" && Number.isFinite(changePercent)
              ? Math.round(changePercent * 100) / 100
              : 0,
          volume: Math.round(volume),
          currency: typeof currency === "string" && currency ? currency : config.currency,
        };
      })
      .filter(Boolean)
      .slice(0, STOCK_LIMIT);

    if (!stocks.length) {
      return jsonResponse({ error: "No market data available" }, 502, {
        "Cache-Control": "no-store",
      });
    }

    const response = jsonResponse(
      {
        exchange: config.label,
        currency: config.currency,
        updatedAt: new Date().toISOString(),
        stocks,
      },
      200,
      {
        "Cache-Control": `public, max-age=${STOCKS_CACHE_TTL_SECONDS}`,
      }
    );

    if (cache && ctx && typeof ctx.waitUntil === "function") {
      ctx.waitUntil(cache.put(cacheKey, response.clone()));
    }

    return response;
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "stocks_fetch_failed",
        exchange: config.label,
        message: error instanceof Error ? error.message : String(error),
      })
    );
    return jsonResponse({ error: "Market data request failed" }, 502, {
      "Cache-Control": "no-store",
    });
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/api/weather") {
      return handleWeather(request, url);
    }

    if (url.pathname === "/api/stocks") {
      return handleStocks(request, url, ctx);
    }

    return jsonResponse({ error: "Not found" }, 404);
  },
};
