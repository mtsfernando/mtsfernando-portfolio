const OPEN_METEO_BASE = "https://api.open-meteo.com/v1/forecast";
const GEOJS_URL = "https://get.geojs.io/v1/ip/geo.json";
const FETCH_TIMEOUT_MS = 4000;
const CACHE_TTL_SECONDS = 600;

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
        cacheTtl: CACHE_TTL_SECONDS,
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
        "Cache-Control": `private, max-age=${CACHE_TTL_SECONDS}`,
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

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/api/weather") {
      return handleWeather(request, url);
    }

    return jsonResponse({ error: "Not found" }, 404);
  },
};
