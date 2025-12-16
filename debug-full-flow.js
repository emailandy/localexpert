
import fs from 'fs';
import path from 'path';

// Manual .env parser
const loadEnv = () => {
    try {
        const envPath = path.resolve(process.cwd(), '.env.local');
        if (fs.existsSync(envPath)) {
            const content = fs.readFileSync(envPath, 'utf-8');
            const lines = content.split('\n');
            const env = {};
            for (const line of lines) {
                const match = line.match(/^\s*([\w_]+)\s*=\s*(.*)?\s*$/);
                if (match) {
                    const key = match[1];
                    let value = match[2] || '';
                    if (value.startsWith('"') && value.endsWith('"')) {
                        value = value.slice(1, -1);
                    }
                    env[key] = value;
                }
            }
            return env;
        }
    } catch (e) {
        console.error("Failed to read .env.local", e);
    }
    return {};
};

const env = loadEnv();
const API_KEY = env.API_KEY || env.GEMINI_API_KEY;

const fetchLocationForQuery = async (query) => {
  if (!API_KEY) return null;
  try {
    const response = await fetch(
      `https://places.googleapis.com/v1/places:searchText`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': API_KEY,
          'X-Goog-FieldMask': 'places.location,places.name,places.formattedAddress,places.types'
        },
        body: JSON.stringify({ textQuery: query })
      }
    );
    if (!response.ok) {
        console.error("Location API Error:", response.status, await response.text());
        return null;
    }
    const data = await response.json();
    if (data.places && data.places.length > 0) {
      return {
        lat: data.places[0].location.latitude,
        lng: data.places[0].location.longitude,
        name: data.places[0].formattedAddress || data.places[0].name,
        types: data.places[0].types || []
      };
    }
    return null;
  } catch (error) {
    console.warn("Location fetch failed:", error);
    return null;
  }
};

const fetchAirQuality = async (lat, lng) => {
  if (!API_KEY) {
    console.error("No API Key found");
    return;
  }

  console.log(`Fetching AQ for ${lat}, ${lng}...`);
  try {
    const response = await fetch(
      `https://airquality.googleapis.com/v1/currentConditions:lookup?key=${API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          location: { latitude: lat, longitude: lng },
          universalAqi: true,
          extraComputations: [
            "HEALTH_RECOMMENDATIONS",
            "DOMINANT_POLLUTANT_CONCENTRATION",
            "POLLUTANT_CONCENTRATION",
            "POLLUTANT_ADDITIONAL_INFO"
          ]
        })
      }
    );

    if (!response.ok) {
        console.error(`AQ API Error: ${response.status} ${response.statusText}`);
        const text = await response.text();
        console.error(text);
        return;
    }

    const data = await response.json();
    console.log("AQ Data Success:", data.indexes ? "Has Indexes" : "No Indexes");
    return data;

  } catch (error) {
    console.error("Fetch failed:", error);
  }
};

const run = async () => {
    console.log("Testing full flow for 'Hong Kong'...");
    const loc = await fetchLocationForQuery("Hong Kong");
    if (!loc) {
        console.error("Could not find location 'Hong Kong'");
        return;
    }
    console.log("Found Location:", loc);
    await fetchAirQuality(loc.lat, loc.lng);
};

run();
