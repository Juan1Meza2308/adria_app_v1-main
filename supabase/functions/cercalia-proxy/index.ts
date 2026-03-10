import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const CERCALIA_BASE = "https://lb.cercalia.com/services/json";
const CERCALIA_KEY = "78b387ec17925d916d6b8094a1bac0ff77eee9a427e39f7a74c8276d300979c1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

function wgs84ToMercator(lat: number, lng: number): { x: number; y: number } {
  const R = 6378137;
  const x = R * (lng * Math.PI) / 180;
  const y = R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  return { x, y };
}

function parseWkt(wkt: string): { lat: number; lng: number }[] {
  const match = wkt.match(/LINESTRING\s*\(([^)]+)\)/i);
  if (!match) return [];
  return match[1].split(",").map((pair) => {
    const [lng, lat] = pair.trim().split(/\s+/).map(Number);
    return { lat, lng };
  });
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, "").replace(/&[a-z]+;/gi, " ").trim();
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const cmd = url.searchParams.get("cmd");

    if (!cmd) {
      return new Response(JSON.stringify({ error: "Missing cmd parameter" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (cmd === "route") {
      const originLat = parseFloat(url.searchParams.get("originLat") ?? "");
      const originLng = parseFloat(url.searchParams.get("originLng") ?? "");
      const destLat = parseFloat(url.searchParams.get("destLat") ?? "");
      const destLng = parseFloat(url.searchParams.get("destLng") ?? "");
      const waypointsRaw = url.searchParams.get("waypoints");

      const origin = wgs84ToMercator(originLat, originLng);
      const dest = wgs84ToMercator(destLat, destLng);

      let pois = `1,${Math.round(origin.x)},${Math.round(origin.y)},${Math.round(dest.x)},${Math.round(dest.y)}`;

      if (waypointsRaw) {
        try {
          const wps: { lat: number; lng: number }[] = JSON.parse(waypointsRaw);
          const wpMercator = wps.map((wp) => wgs84ToMercator(wp.lat, wp.lng));
          const allPois = [
            { x: origin.x, y: origin.y },
            ...wpMercator,
            { x: dest.x, y: dest.y },
          ];
          pois = `1,${allPois.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).join(",")}`;
        } catch {
          // ignore malformed waypoints
        }
      }

      const params = new URLSearchParams({
        key: CERCALIA_KEY,
        cmd: "route",
        carType: "truck",
        isLogistics: "true",
        rimp: "true",
        stagegeometry: "1",
        stagegeometrysrs: "EPSG:4326",
        pois,
        lang: "es",
      });

      const cercaliaRes = await fetch(`${CERCALIA_BASE}?${params}`);
      const cercaliaJson = await cercaliaRes.json();

      if (cercaliaJson.error) {
        return new Response(JSON.stringify({ error: cercaliaJson.error }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const route = cercaliaJson.route;
      const stages = route?.stage ?? [];

      let geometry: { lat: number; lng: number }[] = [];
      const instructions: { text: string; distanceM: number; durationS: number }[] = [];
      let totalDistanceM = 0;
      let totalDurationS = 0;

      for (const stage of stages) {
        const wkt = stage?.wkt?.$valor ?? "";
        if (wkt) {
          const pts = parseWkt(wkt);
          geometry = geometry.concat(pts);
        }

        const subStages = stage?.sub_stage ?? [];
        for (const sub of subStages) {
          const desc = stripHtml(sub?.desc?.$valor ?? "");
          const dist = parseInt(sub?.dist ?? "0", 10);
          const dur = parseInt(sub?.time ?? "0", 10);
          if (desc) {
            instructions.push({ text: desc, distanceM: dist, durationS: dur });
          }
          totalDistanceM += dist;
          totalDurationS += dur;
        }
      }

      if (totalDistanceM === 0) {
        totalDistanceM = parseInt(route?.dist ?? "0", 10);
        totalDurationS = parseInt(route?.time ?? "0", 10);
      }

      let bounds = null;
      if (geometry.length > 0) {
        const lats = geometry.map((p) => p.lat);
        const lngs = geometry.map((p) => p.lng);
        bounds = {
          minLat: Math.min(...lats),
          maxLat: Math.max(...lats),
          minLng: Math.min(...lngs),
          maxLng: Math.max(...lngs),
        };
      }

      return new Response(
        JSON.stringify({
          geometry,
          instructions,
          distanceKm: Math.round(totalDistanceM / 100) / 10,
          durationMin: Math.round(totalDurationS / 60),
          bounds,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (cmd === "geocode") {
      const address = url.searchParams.get("address") ?? "";
      const country = url.searchParams.get("country") ?? "es";

      const params = new URLSearchParams({
        key: CERCALIA_KEY,
        cmd: "geocode",
        address,
        country,
        lang: "es",
        maxresults: "5",
      });

      const cercaliaRes = await fetch(`${CERCALIA_BASE}?${params}`);
      const cercaliaJson = await cercaliaRes.json();

      const rawResults = cercaliaJson?.geocode?.result ?? [];
      const results = (Array.isArray(rawResults) ? rawResults : [rawResults]).map((r: any) => ({
        label: r?.name?.$valor ?? r?.address?.$valor ?? "",
        address: r?.address?.$valor ?? "",
        lat: parseFloat(r?.lat ?? "0"),
        lng: parseFloat(r?.lon ?? r?.lng ?? "0"),
        type: r?.type ?? "",
      }));

      return new Response(JSON.stringify({ results }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (cmd === "reversegeocode") {
      const lat = parseFloat(url.searchParams.get("lat") ?? "");
      const lng = parseFloat(url.searchParams.get("lng") ?? "");
      const merc = wgs84ToMercator(lat, lng);

      const params = new URLSearchParams({
        key: CERCALIA_KEY,
        cmd: "reversegeocode",
        x: String(Math.round(merc.x)),
        y: String(Math.round(merc.y)),
        srs: "EPSG:3395",
        lang: "es",
      });

      const cercaliaRes = await fetch(`${CERCALIA_BASE}?${params}`);
      const cercaliaJson = await cercaliaRes.json();

      const r = cercaliaJson?.reversegeocode?.result ?? {};
      const result = {
        label: r?.name?.$valor ?? r?.address?.$valor ?? "",
        address: r?.address?.$valor ?? "",
        lat,
        lng,
      };

      return new Response(JSON.stringify({ result }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: `Unknown cmd: ${cmd}` }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message ?? "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
