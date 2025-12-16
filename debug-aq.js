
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

const fetchAirQuality = async (lat, lng) => {
  if (!API_KEY) {
    console.error("No API Key found in .env.local");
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
        console.error(`Error: ${response.status} ${response.statusText}`);
        const text = await response.text();
        console.error(text);
        return;
    }

    const data = await response.json();
    console.log(JSON.stringify(data, null, 2));

  } catch (error) {
    console.error("Fetch failed:", error);
  }
};

// Maui coordinates (approximate center)
// Kahului, Maui: 20.8893° N, 156.4729° W
fetchAirQuality(20.8893, -156.4729);
