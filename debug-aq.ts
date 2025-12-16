
import dotenv from 'dotenv';
dotenv.config();

const API_KEY = process.env.API_KEY || process.env.GEMINI_API_KEY;

const fetchAirQuality = async (lat: number, lng: number) => {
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
