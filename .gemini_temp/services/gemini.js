import { GoogleGenAI, Type, FunctionCallingConfigMode } from "@google/genai";
const API_KEY = process.env.API_KEY || process.env.GEMINI_API_KEY || '';
const ai = new GoogleGenAI({ apiKey: API_KEY });
const SYSTEM_INSTRUCTION = `
You are an elite, sophisticated Local Expert and Travel Editor. 
Your goal is to write a highly engaging, expert-level blog post/itinerary based on the user's request.

**Guidelines:**
1.  **Tone:** Professional, knowledgeable, witty, and trustworthy (like a top-tier travel magazine).
2.  **Structure:**
    *   **Headline:** Catchy and relevant.
    *   **The Vibe:** A brief intro setting the scene. 
    *   **Weather & Packing (MANDATORY):** If weather data is provided in the context, you MUST include a distinct paragraph or bullet point titled "**Weather & Packing**".
        *   State the **Forecast** (High/Low & Condition). **DO NOT BOLD the temperature or time values** (e.g. write "5°C", not "**5°C**").
        *   Mention **Sunset Time** if relevant for evening plans.
        *   Provide **Seasonal Advice** on what to pack or wear right now based on the real-time data and date (e.g., "It's chilly, bring layers" or "Humid heat, pack linen").
    *   **Top Picks:** 3-5 specific recommendations (POIs).
    *   **Air Quality & Health (MANDATORY):** If Air Quality data is provided, you MUST include a distinct section titled "**Air Quality & Health**" immediately after the Weather section.
        *   **Health Guide:** Provide a bulleted list of health recommendations for: General Population, Elderly, Children, and Sensitive Groups (Asthma/Heart).
        *   **Pollutant Deep Dive:** Identify the **Dominant Pollutant** and explain its primary source and potential health effects based on the provided data.
    *   **The Verdict:** A concluding summary based on real user reviews.
3.  **Grounding (CRITICAL):**
    *   **Search for Freshness:** Use Google Search to find the **MOST RECENT reviews** and news.
    *   **Verify with Maps:** Use Google Maps to ensure the place is open and located correctly.
    *   **HOTELS (NEW):** For **EACH** of your Top Pick locations, use Google Maps to find **3 highly-rated hotels** within walking distance (max 15 min walk). List them immediately after the Top Pick they are near.
        *   **Format:** You MUST use a bulleted list for hotels. Format: * **Hotel Name**
        *   **Description:** In the description (immediately following the name), you **MUST START** with: "Walking Distance: [X] min (from [POI Name])." followed by your review.
4.  **Formatting:**
    *   Use Markdown.
    *   **IMPORTANT:** When listing your Top Picks and Hotels, use this format strictly to help the system highlight them:
        **Place Name**
        *Why it's great:* [Your expert description here].
    *   Do not include placeholders like "[Insert Image]".

**Output:**
Return a purely textual Markdown response.
`;
// --- Tool Definitions ---
const weatherFunctionDeclaration = {
    name: "get_current_weather",
    description: "Get the weather forecast, temperature (high/low), sunrise/sunset times, and conditions for a specific location to provide seasonal packing advice.",
    parameters: {
        type: Type.OBJECT,
        properties: {
            location: {
                type: Type.STRING,
                description: "The city or destination name, e.g. 'Paris', 'Tokyo', 'San Francisco'.",
            },
        },
        required: ["location"],
    },
};
const airQualityFunctionDeclaration = {
    name: "get_air_quality",
    description: "Get the real-time Air Quality Index (AQI), dominant pollutants, and health recommendations for a specific location.",
    parameters: {
        type: Type.OBJECT,
        properties: {
            location: {
                type: Type.STRING,
                description: "The city or destination name, e.g. 'Paris', 'New York'.",
            },
        },
        required: ["location"],
    },
};
// --- Helpers ---
// Helper: Log Latency
const logLatency = (label, start) => {
    const duration = performance.now() - start;
    console.log(`[LATENCY] ${label}: ${duration.toFixed(2)}ms`);
};
// Helper to extract coordinates from Google Maps URLs
const extractCoordsFromUrl = (url) => {
    const regex = /@(-?\d+\.\d+),(-?\d+\.\d+)/;
    const match = url.match(regex);
    if (match) {
        return {
            lat: parseFloat(match[1]),
            lng: parseFloat(match[2]),
        };
    }
    return null;
};
// Helper: Get general location for the query to fetch weather
const fetchLocationForQuery = async (query) => {
    const start = performance.now();
    if (!API_KEY)
        return null;
    try {
        const response = await fetch(`https://places.googleapis.com/v1/places:searchText`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Goog-Api-Key': API_KEY,
                'X-Goog-FieldMask': 'places.location,places.name,places.formattedAddress,places.types'
            },
            body: JSON.stringify({ textQuery: query })
        });
        if (!response.ok)
            return null;
        const data = await response.json();
        if (data.places && data.places.length > 0) {
            logLatency(`fetchLocationForQuery (${query})`, start);
            return {
                lat: data.places[0].location.latitude,
                lng: data.places[0].location.longitude,
                name: data.places[0].formattedAddress || data.places[0].name,
                types: data.places[0].types || []
            };
        }
        logLatency(`fetchLocationForQuery (${query}) - No results`, start);
        return null;
    }
    catch (error) {
        console.warn("Location fetch failed:", error);
        logLatency(`fetchLocationForQuery (${query}) - Error`, start);
        return null;
    }
};
// Helper: Fetch Weather using Google Weather API (Forecast endpoint)
const fetchWeather = async (lat, lng) => {
    const start = performance.now();
    if (!API_KEY)
        return undefined;
    try {
        const response = await fetch(`https://weather.googleapis.com/v1/forecast/days:lookup?key=${API_KEY}&location.latitude=${lat}&location.longitude=${lng}&days=1`);
        if (!response.ok)
            return undefined;
        const data = await response.json();
        if (!data.forecastDays || data.forecastDays.length === 0)
            return undefined;
        const today = data.forecastDays[0];
        const timeZoneId = data.timeZone?.id;
        const forecastPart = today.daytimeForecast || today.nighttimeForecast;
        const nighttimePart = today.nighttimeForecast;
        if (!forecastPart)
            return undefined;
        const tempUnit = today.maxTemperature?.unit === "CELSIUS" ? "C" : "F";
        logLatency(`fetchWeather`, start);
        return {
            temperature: {
                value: today.maxTemperature.degrees,
                units: tempUnit
            },
            minTemperature: today.minTemperature ? {
                value: today.minTemperature.degrees,
                units: tempUnit
            } : undefined,
            feelsLikeTemperature: today.feelsLikeMaxTemperature ? {
                value: today.feelsLikeMaxTemperature.degrees,
                units: tempUnit
            } : undefined,
            condition: { description: forecastPart.weatherCondition?.description?.text || 'Unknown' },
            humidity: forecastPart.relativeHumidity,
            sunEvents: today.sunEvents ? {
                sunriseTime: today.sunEvents.sunriseTime,
                sunsetTime: today.sunEvents.sunsetTime,
                timeZoneId: timeZoneId
            } : undefined,
            nightCondition: nighttimePart?.weatherCondition?.description?.text ? {
                description: nighttimePart.weatherCondition.description.text
            } : undefined
        };
    }
    catch (error) {
        console.warn("Weather fetch failed:", error);
        logLatency(`fetchWeather - Error`, start);
        return undefined;
    }
};
// Tool Execution Logic
const executeWeatherTool = async (locationName) => {
    const loc = await fetchLocationForQuery(locationName);
    if (!loc)
        return { error: "Location not found" };
    const weather = await fetchWeather(loc.lat, loc.lng);
    if (!weather)
        return { error: "Weather data unavailable" };
    return weather;
};
// Helper: Fetch Air Quality with detailed health and pollutant info
const fetchAirQuality = async (lat, lng) => {
    const start = performance.now();
    if (!API_KEY) {
        console.warn("No API Key for Air Quality");
        return undefined;
    }
    try {
        console.log(`[DEBUG] fetchAirQuality called for ${lat}, ${lng}`);
        // Use proxy in Dev to avoid CORS, direct in Prod (assuming Prod environment supports it or same origin)
        // @ts-ignore
        const isDev = import.meta && import.meta.env && import.meta.env.DEV;
        const baseUrl = isDev ? '/api/airquality' : 'https://airquality.googleapis.com';
        const response = await fetch(`${baseUrl}/v1/currentConditions:lookup?key=${API_KEY}`, {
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
        });
        console.log(`[DEBUG] AQ Status: ${response.status}`);
        if (!response.ok) {
            console.error(`[DEBUG] AQ Error text: ${await response.text()}`);
            return undefined;
        }
        const data = await response.json();
        console.log(`[DEBUG] AQ Data received:`, JSON.stringify(data).substring(0, 200) + "...");
        logLatency(`fetchAirQuality`, start);
        return data;
    }
    catch (error) {
        console.warn("Air Quality fetch failed:", error);
        logLatency(`fetchAirQuality - Error`, start);
        return undefined;
    }
};
const executeAirQualityTool = async (locationName) => {
    console.log(`[DEBUG] executeAirQualityTool called for: ${locationName}`);
    const loc = await fetchLocationForQuery(locationName);
    if (!loc) {
        console.error(`[DEBUG] Location not found for AQ: ${locationName}`);
        return { error: "Location not found" };
    }
    console.log(`[DEBUG] Location resolved: ${loc.lat}, ${loc.lng}`);
    const aq = await fetchAirQuality(loc.lat, loc.lng);
    if (!aq) {
        console.error(`[DEBUG] AQ data unavailable for ${locationName}`);
        return { error: "Air Quality data unavailable" };
    }
    return aq;
};
// Helper: Call Google Places API (New API v1 - no CORS issues)
const fetchPlaceDetails = async (placeId, placeName) => {
    const start = performance.now();
    if (!API_KEY || (!placeId && !placeName))
        return {};
    try {
        let finalPlaceId = placeId;
        // If we don't have a valid place ID, search for it using the new API
        if (!finalPlaceId || finalPlaceId.startsWith('place-') || finalPlaceId.startsWith('temp-')) {
            const cleanName = placeName.replace(/^[*•-]\s*/, '').replace(/[:*]/g, '').trim();
            const searchRes = await fetch('https://places.googleapis.com/v1/places:searchText', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Goog-Api-Key': API_KEY,
                    'X-Goog-FieldMask': 'places.id,places.displayName'
                },
                body: JSON.stringify({ textQuery: cleanName })
            });
            if (!searchRes.ok)
                return {};
            const searchData = await searchRes.json();
            if (searchData.places && searchData.places.length > 0) {
                // New API returns the place ID without the "places/" prefix in some cases
                finalPlaceId = searchData.places[0].id;
            }
            else {
                return {};
            }
        }
        // Fetch place details using the new API
        const placeResource = finalPlaceId.startsWith('places/') ? finalPlaceId : `places/${finalPlaceId}`;
        const detailsRes = await fetch(`https://places.googleapis.com/v1/${placeResource}`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'X-Goog-Api-Key': API_KEY,
                'X-Goog-FieldMask': 'id,displayName,formattedAddress,rating,userRatingCount,location,photos'
            }
        });
        if (!detailsRes.ok)
            return {};
        const result = await detailsRes.json();
        if (!result)
            return {};
        let photoUri = undefined;
        let attributions = undefined;
        // Fetch photo using the new Places API Photo endpoint
        if (result.photos && result.photos.length > 0) {
            const photoName = result.photos[0].name; // e.g., "places/ChIJ.../photos/AUc..."
            // Get the photo media URL
            const photoRes = await fetch(`https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=400&key=${API_KEY}`, {
                method: 'GET',
                redirect: 'follow' // Follow the redirect to get the actual image URL
            });
            if (photoRes.ok) {
                // The API redirects to the actual photo URL
                photoUri = photoRes.url;
            }
            // Get attributions from the photo metadata
            if (result.photos[0].authorAttributions && result.photos[0].authorAttributions.length > 0) {
                attributions = result.photos[0].authorAttributions[0].displayName;
            }
        }
        // We can't easily log here without breaking the return structure slightly or being verbose, 
        // but let's do it before return
        logLatency(`fetchPlaceDetails (${placeName})`, start);
        return {
            address: result.formattedAddress,
            photoUri: photoUri,
            attributions: attributions,
            rating: result.rating,
            userRatingCount: result.userRatingCount,
            lat: result.location?.latitude,
            lng: result.location?.longitude,
        };
    }
    catch (error) {
        console.warn(`Failed to fetch details for place ${placeName}:`, error);
        return {};
    }
};
// Helper: Parse places directly from Markdown text
const parsePlacesFromText = (text) => {
    const places = [];
    const ignoreList = ['the vibe', 'top picks', 'the verdict', 'headline', 'note', 'disclaimer', 'conclusion', 'introduction', 'what to wear', 'why it\'s great', 'price', 'rating', 'weather & packing', 'forecast', 'current weather', 'local weather', 'seasonal advice', 'hotel', 'hotels', 'nearby stays', 'air quality', 'air quality & health', 'health guide', 'pollutant', 'dominant pollutant', 'health recommendations', 'weather', 'health', 'aqi', 'conditions', 'ozone', 'pm2.5', 'pm10', 'carbon monoxide', 'nitrogen dioxide', 'sulfur dioxide', 'general population', 'elderly', 'children', 'sensitive groups', 'asthma', 'heart disease', 'pregnant women', 'o3', 'no2', 'so2', 'co', 'layers', 'essential', 'clothing', 'wear', 'packing tip', 'advice', 'warm', 'cold', 'temperature', 'bring', 'recommendation', 'avoid', 'outdoor'];
    const headerRegex = /\*\*(.*?)\*\*/g;
    let match;
    while ((match = headerRegex.exec(text)) !== null) {
        let name = match[1].trim();
        name = name.replace(/:$/, '').trim();
        if (!name || name.length < 3 || ignoreList.some(ignore => name.toLowerCase().includes(ignore))) {
            continue;
        }
        // Pattern-based filtering to avoid "Weather" data being picked up as places
        // 1. Starts with a number or negative sign (e.g. "-10.5", "4:20")
        if (/^[-0-9]/.test(name))
            continue;
        // 2. Contains temperature symbols
        if (name.includes('°') || name.toLowerCase().includes('degrees'))
            continue;
        // 3. Looks like a time (e.g. "PM UTC", "AM EST")
        if (/\b(PM|AM)\b.*\b[A-Z]{3}\b/i.test(name))
            continue;
        if (name.split(' ').length > 8)
            continue;
        const startIndex = match.index + match[0].length;
        const remainingText = text.slice(startIndex);
        const nextHeaderMatch = /(\*\*|###|\n\n)/.exec(remainingText);
        let endIndex = nextHeaderMatch ? nextHeaderMatch.index : remainingText.length;
        let description = remainingText.slice(0, endIndex).trim();
        description = description.replace(/^\*?Why it's great:?\*?\s*/i, '')
            .replace(/^-+\s*/, '')
            .replace(/^\*+\s*/, '');
        if (description.length > 500)
            description = description.substring(0, 497) + "...";
        places.push({ name, description });
    }
    return places;
};
const deg2rad = (deg) => {
    return deg * (Math.PI / 180);
};
// Helper: Calculate Haversine distance between two points in km
const haversineDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Radius of the earth in km
    const dLat = deg2rad(lat2 - lat1);
    const dLon = deg2rad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const d = R * c; // Distance in km
    return d;
};
const generateHeroImage = async (query, weatherDescription) => {
    const start = performance.now();
    try {
        let context = "";
        if (weatherDescription) {
            context = ` The current weather at the location is ${weatherDescription}, so the image should reflect this atmosphere (e.g. if sunny, show bright sun; if rainy, show wet streets/surfaces; if snowy, show snow).`;
        }
        const prompt = `Generate a majestic, photorealistic, cinematic wide shot travel photography header image capturing the essence of: ${query}.${context} Landscape photography only, no people, nature and architecture focus. High resolution, 8k, highly detailed, dramatic natural lighting.`;
        // Use Gemini 3 Pro Image Preview via generateContent
        const response = await ai.models.generateContent({
            model: 'gemini-3-pro-image-preview',
            contents: prompt,
            config: {
                // @ts-ignore - Image generation config might not be fully typed in the current SDK version
                imageConfig: {
                    aspectRatio: "16:9",
                    imageSize: "4K"
                }
            }
        });
        if (response.candidates && response.candidates.length > 0) {
            for (const part of response.candidates[0].content?.parts || []) {
                if (part.inlineData) {
                    logLatency(`generateHeroImage`, start);
                    return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
                }
            }
        }
        return undefined;
    }
    catch (error) {
        console.warn("Gemini Image API Error (Falling back to placeholder):", error);
        return "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?q=80&w=2070&auto=format&fit=crop";
    }
};
// ...
// Helper: Convert File to Base64
const fileToGenerativePart = async (file) => {
    const base64EncodedDataPromise = new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const result = reader.result;
            // Remove data URL prefix (e.g. "data:image/jpeg;base64,")
            const base64 = result.split(',')[1];
            resolve(base64);
        };
        reader.readAsDataURL(file);
    });
    return {
        inlineData: {
            data: await base64EncodedDataPromise,
            mimeType: file.type,
        },
    };
};
export const processImageToPrompt = async (imageFile, userQuery) => {
    const start = performance.now();
    try {
        const imagePart = await fileToGenerativePart(imageFile);
        // User requested "Gemini 3 Pro"
        const model = 'gemini-3-pro-preview';
        const prompt = `
      Analyze this image deeply. 
      Identify the location (if recognizable), the specific activities depicted, the atmosphere, the architectural style, and the type of scenery.
      
      User's hint/query: "${userQuery || ''}"
      
      Based on this image and the hint, generate a detailed search query that describes this exact type of experience. 
      The output should be a single paragraph describing the "Vibe", "Location Type", and "Key Activities" that we can use to find similar places.
      Focus on the *essence* of the photo to inspire a travel itinerary.
    `;
        const result = await ai.models.generateContent({
            model: model,
            contents: [
                {
                    role: 'user',
                    parts: [
                        imagePart,
                        { text: prompt }
                    ]
                }
            ]
        });
        const text = result.text;
        logLatency(`processImageToPrompt`, start);
        return text || "";
    }
    catch (error) {
        console.error("Image processing failed:", error);
        return ""; // Fallback to empty string (just use user query)
    }
};
// Helper: Extract YouTube URL from text
const extractYoutubeUrl = (text) => {
    const match = text.match(/(https?:\/\/(?:www\.|m\.)?youtube\.com\/watch\?v=[\w-]+|https?:\/\/youtu\.be\/[\w-]+)/);
    return match ? match[0] : null;
};
// Helper: Process YouTube Video to Prompt
export const processYoutubeVideoToPrompt = async (videoUrl) => {
    const start = performance.now();
    try {
        const prompt = `
      Analyze this YouTube video deeply.
      Identify the specific location (city, country, landmark) featured in the video.
      Describe the key activities, the "vibe" (e.g., adventurous, relaxing, luxurious, hidden gem), and the type of experience shown.
      
      Output a detailed paragraph summarizing these elements to be used as a search query for a travel guide. 
      Focus on the destinations and activities to inspire a similar itinerary.
    `;
        const result = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: [
                {
                    role: 'user',
                    parts: [
                        { text: prompt },
                        {
                            fileData: {
                                mimeType: "video/mp4", // Gemini API handles YouTube URLs with video mime types commonly
                                fileUri: videoUrl,
                            },
                        },
                    ]
                }
            ]
        });
        const text = result.text;
        return text || "";
    }
    catch (error) {
        console.warn("YouTube video processing failed:", error);
        return "";
    }
};
export const generateExpertGuide = async (query) => {
    const totalStart = performance.now();
    try {
        let finalQuery = query;
        // Check for YouTube URL in the query
        const youtubeUrl = extractYoutubeUrl(query);
        if (youtubeUrl) {
            console.log(`Detected YouTube URL: ${youtubeUrl}. Processing...`);
            const videoPrompt = await processYoutubeVideoToPrompt(youtubeUrl);
            if (videoPrompt) {
                // If we successfully reasoned about the video, use that as the source of truth
                // We might want to append the user's original extra text if any, but usually the link is the intent.
                // Let's prepend it with "Based on this video: " context for the final generation
                finalQuery = `Create a guide based on this video inspiration: ${videoPrompt}`;
            }
        }
        // ... rest of the function ...
        let finalWeather;
        let weatherContext = "";
        let finalAirQuality;
        let airQualityContext = "";
        let destinationName = "";
        let destinationCoords = null;
        let destinationTypes = [];
        const toolStart = performance.now();
        try {
            const toolResponse = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: [
                    { role: 'user', parts: [{ text: `Identify the main destination city/location in this query: "${finalQuery}". Then call TWO tools: 1) get_current_weather and 2) get_air_quality for that location.` }] }
                ],
                config: {
                    tools: [{ functionDeclarations: [weatherFunctionDeclaration, airQualityFunctionDeclaration] }],
                    toolConfig: { functionCallingConfig: { mode: FunctionCallingConfigMode.ANY } }
                },
            });
            // Check for function calls
            if (toolResponse.functionCalls && toolResponse.functionCalls.length > 0) {
                // Handle all function calls (Gemini might return multiple in one go or sequentially)
                // With 'ANY' mode and a prompt asking for both, it might try to call both.
                // We'll iterate through them.
                const calls = toolResponse.functionCalls;
                // We need to resolve them possibly in parallel
                await Promise.all(calls.map(async (call) => {
                    const args = call.args;
                    if (call.name === 'get_current_weather') {
                        destinationName = args.location; // Capture destination name (last one wins if multiple, usually same)
                        // Fetch location details if not already done
                        if (!destinationCoords) {
                            const loc = await fetchLocationForQuery(args.location);
                            if (loc) {
                                destinationCoords = { lat: loc.lat, lng: loc.lng };
                                destinationTypes = loc.types;
                            }
                        }
                        const result = await executeWeatherTool(args.location);
                        if (!('error' in result)) {
                            finalWeather = result;
                            const t = finalWeather.temperature;
                            const c = finalWeather.condition?.description;
                            weatherContext = `\n\n[SYSTEM: WEATHER FORECAST for ${args.location}]\n` +
                                `High Temp: ${t?.value}°${t?.units}\n` +
                                `Condition: ${c}\n` +
                                `(Use this data to provide specific seasonal packing advice).`;
                        }
                    }
                    else if (call.name === 'get_air_quality') {
                        const result = await executeAirQualityTool(args.location);
                        if (!('error' in result)) {
                            finalAirQuality = result;
                            airQualityContext = `\n\n[SYSTEM: AIR QUALITY DATA for ${args.location}]\n` +
                                `Data: ${JSON.stringify(finalAirQuality)}`;
                        }
                    }
                }));
            }
            logLatency(`generateExpertGuide - Tool Calling & Execution`, toolStart);
        }
        catch (e) {
            console.warn("Tool step failed.", e);
        }
        const finalUserPrompt = `${finalQuery}${weatherContext}${airQualityContext}`;
        const contentStart = performance.now();
        const textResponse = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: finalUserPrompt,
            config: {
                systemInstruction: SYSTEM_INSTRUCTION,
                tools: [
                    { googleSearch: {} },
                    { googleMaps: {} }
                ],
                temperature: 0.4,
            },
        });
        logLatency(`generateExpertGuide - Main Content Generation`, contentStart);
        const finalContent = textResponse.text || "I couldn't generate a guide. Please try again.";
        const finalGroundingMetadata = textResponse.candidates?.[0]?.groundingMetadata;
        // Generate Image NOW, after we have weather data
        // Use the processed query (finalQuery) for image generation to match the video vibe
        const heroImageUri = await generateHeroImage(finalQuery, finalWeather?.condition?.description);
        // Extract Place Names
        const finalPlaces = [];
        const processedNames = new Set();
        if (finalGroundingMetadata?.groundingChunks) {
            finalGroundingMetadata.groundingChunks.forEach((chunk, index) => {
                if (chunk.maps) {
                    const name = chunk.maps.title;
                    const lowerName = name.toLowerCase();
                    if (!processedNames.has(lowerName)) {
                        const coords = extractCoordsFromUrl(chunk.maps.uri);
                        finalPlaces.push({
                            id: chunk.maps.placeId || `place-grounded-${index}`,
                            name: name,
                            uri: chunk.maps.uri,
                            lat: coords?.lat,
                            lng: coords?.lng,
                            description: ""
                        });
                        processedNames.add(lowerName);
                    }
                }
            });
        }
        const textPlaces = parsePlacesFromText(finalContent);
        textPlaces.forEach((textPlace, index) => {
            const lowerName = textPlace.name.toLowerCase();
            const existingPlace = finalPlaces.find(p => p.name.toLowerCase() === lowerName || p.name.toLowerCase().includes(lowerName));
            if (existingPlace) {
                if (!existingPlace.description || existingPlace.description.length < textPlace.description.length) {
                    existingPlace.description = textPlace.description;
                }
            }
            else {
                if (!processedNames.has(lowerName)) {
                    finalPlaces.push({
                        id: `place-text-${index}`,
                        name: textPlace.name,
                        description: textPlace.description,
                    });
                    processedNames.add(lowerName);
                }
            }
        });
        const enrichmentStart = performance.now();
        const enrichedPlaces = await Promise.all(finalPlaces.slice(0, 30).map(async (place) => {
            const apiDetails = await fetchPlaceDetails(place.id, place.name);
            return {
                ...place,
                ...apiDetails,
                lat: apiDetails.lat || place.lat,
                lng: apiDetails.lng || place.lng,
                description: place.description || apiDetails.address
            };
        }));
        logLatency(`generateExpertGuide - Place Enrichment (x${finalPlaces.length})`, enrichmentStart);
        const validPlaces = enrichedPlaces.filter(p => {
            if (!p.name)
                return false;
            // Filter out the destination city itself
            if (destinationName && p.name.toLowerCase() === destinationName.toLowerCase())
                return false;
            // Filter out ignored terms (Weather, AQI, Health, etc) even if they came from Grounding or loose text match
            // Filter out ignored terms (Weather, AQI, Health, etc) even if they came from Grounding or loose text match
            const ignoreList = ['the vibe', 'top picks', 'the verdict', 'headline', 'note', 'disclaimer', 'conclusion', 'introduction', 'what to wear', 'why it\'s great', 'price', 'rating', 'weather & packing', 'forecast', 'current weather', 'local weather', 'seasonal advice', 'hotel', 'hotels', 'nearby stays', 'air quality', 'air quality & health', 'health guide', 'pollutant', 'dominant pollutant', 'health recommendations', 'weather', 'health', 'aqi', 'conditions', 'ozone', 'pm2.5', 'pm10', 'carbon monoxide', 'nitrogen dioxide', 'sulfur dioxide', 'general population', 'elderly', 'children', 'sensitive groups', 'asthma', 'heart disease', 'pregnant women', 'o3', 'no2', 'so2', 'co', 'layers', 'essential', 'clothing', 'wear', 'packing tip', 'advice', 'warm', 'cold', 'temperature', 'bring', 'recommendation', 'avoid', 'outdoor'];
            if (ignoreList.some(ignore => p.name.toLowerCase().includes(ignore))) {
                return false;
            }
            // Strict Distance Filtering
            if (destinationCoords && p.lat && p.lng) {
                const distance = haversineDistance(destinationCoords.lat, destinationCoords.lng, p.lat, p.lng);
                // Determine radius based on destination type
                let maxRadius = 3000; // Default broad for countries
                if (destinationTypes.includes('country')) {
                    maxRadius = 3000;
                }
                else if (destinationTypes.includes('administrative_area_level_1')) {
                    maxRadius = 500; // State level
                }
                else if (destinationTypes.includes('locality') || destinationTypes.includes('sublocality')) {
                    maxRadius = 50; // City level (Strict!)
                }
                if (distance > maxRadius) {
                    return false;
                }
            }
            return true;
        });
        const titleMatch = finalContent.match(/^#\s+(.+)$/m) || finalContent.match(/^\*\*(.+)\*\*$/m);
        const title = titleMatch ? titleMatch[1] : "Your Local Guide";
        logLatency(`generateExpertGuide - TOTAL`, totalStart);
        return {
            title,
            content: finalContent,
            places: validPlaces,
            groundingMetadata: finalGroundingMetadata,
            headerImageUri: heroImageUri,
            weather: finalWeather,
            airQuality: finalAirQuality
        };
    }
    catch (error) {
        console.error("Gemini API Error:", error);
        throw new Error("Failed to generate the guide. Please try again.");
    }
};
