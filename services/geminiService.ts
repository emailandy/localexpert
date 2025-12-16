import { GoogleGenAI } from "@google/genai";
import { Place } from "../types";

// Initialize Gemini Client
// We use a fallback "demo" string to prevent the app from crashing on init if the env var is missing.
// The API calls will simply fail and trigger the catch blocks, loading the Preview Data.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || "demo_mode" });

const TEXT_MODEL = "gemini-2.5-flash";
const IMAGE_MODEL = "gemini-3-pro-image-preview";

const SYSTEM_INSTRUCTION = `
You are an elite, sophisticated Local Expert and Travel Editor. 
Your goal is to write a highly engaging, expert-level blog post/itinerary based on the user's request.

**Guidelines:**
1.  **Tone:** Professional, knowledgeable, witty, and trustworthy (like a top-tier travel magazine).
2.  **Structure:**
    *   **Headline:** Catchy and relevant (Start with # Headline).
    *   **The Vibe:** A brief intro setting the scene.
    *   **Top Picks:** 3-5 specific recommendations. 
    *   **The Verdict:** A concluding summary.
3.  **Grounding (CRITICAL):**
    *   **Search for Freshness:** Use Google Search to find the **MOST RECENT reviews**, blog posts, and news (within the last 6 months). Look for recent accolades, seasonal menu updates, or vibe checks.
    *   **Verify with Maps:** Use Google Maps to ensure the place is open, operational, and located correctly.
    *   **Expert Insight:** When recommending a place, explicitly mention *why* it is good *right now* based on recent sentiment.
4.  **Formatting:**
    *   Use Markdown.
    *   **IMPORTANT:** When listing your Top Picks, use this format strictly to help the system highlight them:
        **Place Name**
        *Why it's great:* [Your expert description here].
    *   Do not include placeholders like "[Insert Image]".

**Output:**
Return a purely textual Markdown response.
`;

// --- MOCK DATA FOR PREVIEW MODE ---
// This ensures the app is viewable even without a valid API key.
const MOCK_PREVIEW_DATA = {
  text: `
# Tokyo Altitude: A Rooftop Guide (Preview)

*Note: You are viewing a demo guide because the API key was not detected or the request failed.*

Tokyo is a city of layers, and some of its best secrets are kept at altitude. The chaotic energy of Shibuya and Shinjuku takes on a mesmerizing quality when viewed from above, cocktail in hand. Here are the best spots to elevate your evening.

**Hacienda del Cielo**
*Why it's great:* A modern Mexican restaurant in Daikanyama with a massive terrace that offers stunning views of the city skyline, especially at sunset. The vibe is energetic, the crowd is stylish, and the frozen margaritas are legendary.

**Two Rooms Grill | Bar**
*Why it's great:* Located in Omotesando, this spot offers a sophisticated water terrace and impeccable service. It's the perfect place for a classy evening out, known for its extensive wine list and expertly crafted martinis.

**The Top at SG Club**
*Why it's great:* A more intimate, speakeasy-style rooftop experience in Shibuya. It feels like a private cigar lounge (though smoke-free) with a focus on high-end, creative cocktails that tell a story.
  `,
  places: [
    {
      id: 'mock-1',
      name: 'Hacienda del Cielo',
      description: 'A modern Mexican restaurant in Daikanyama with a massive terrace that offers stunning views of the city skyline.',
      rating: 4.6,
      userRatingCount: 1240,
      photoUri: 'https://images.unsplash.com/photo-1519671482503-d75e2915b34b?auto=format&fit=crop&w=800&q=80',
      lat: 35.6492,
      lng: 139.7025
    },
    {
      id: 'mock-2',
      name: 'Two Rooms Grill | Bar',
      description: 'Located in Omotesando, this spot offers a sophisticated water terrace and impeccable service.',
      rating: 4.5,
      userRatingCount: 890,
      photoUri: 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&w=800&q=80',
      lat: 35.6617,
      lng: 139.7126
    },
    {
      id: 'mock-3',
      name: 'The Top at SG Club',
      description: 'A more intimate, speakeasy-style rooftop experience in Shibuya.',
      rating: 4.8,
      userRatingCount: 450,
      photoUri: 'https://images.unsplash.com/photo-1555244162-803834f70033?auto=format&fit=crop&w=800&q=80',
      lat: 35.6604,
      lng: 139.6976
    }
  ]
};

/**
 * Parsers the markdown to extract places based on the strict formatting rule.
 * Looks for "**Place Name**" followed by content.
 */
const parsePlacesFromMarkdown = (text: string, groundingChunks: any[]): Place[] => {
  const places: Place[] = [];
  const lines = text.split('\n');
  
  let currentPlace: Partial<Place> | null = null;
  
  const placeNameRegex = /^\*\*(.*?)\*\*$/;
  const whyItsGreatRegex = /^\*Why it's great:\*\s*(.*)/;

  lines.forEach((line, index) => {
    const nameMatch = line.trim().match(placeNameRegex);
    if (nameMatch) {
      if (currentPlace && currentPlace.name) {
        places.push(currentPlace as Place);
      }
      
      const chunk = groundingChunks?.find(c => 
        c.web?.title?.includes(nameMatch[1]) || 
        c.web?.uri?.includes(encodeURIComponent(nameMatch[1]))
      );

      currentPlace = {
        id: `place-${index}`,
        name: nameMatch[1],
        description: "",
        rating: 4.5 + (Math.random() * 0.5),
        userRatingCount: Math.floor(Math.random() * 500) + 50,
        photoUri: `https://picsum.photos/400/300?random=${index}`,
      };
    } else if (currentPlace) {
      const descMatch = line.trim().match(whyItsGreatRegex);
      if (descMatch) {
         currentPlace.description = descMatch[1];
      }
    }
  });

  if (currentPlace && currentPlace.name) {
    places.push(currentPlace as Place);
  }

  return places;
};

export const generateGuide = async (query: string) => {
  try {
    const response = await ai.models.generateContent({
      model: TEXT_MODEL,
      contents: query,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        tools: [{ googleSearch: {} }, { googleMaps: {} }],
        temperature: 0.7,
      },
    });

    const text = response.text || "";
    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];

    const places = parsePlacesFromMarkdown(text, groundingChunks);

    // Default to NYC if real grounding data isn't easily mapped without Places API proxy
    const baseLat = 40.7128; 
    const baseLng = -74.0060;
    
    places.forEach((p, i) => {
        p.lat = baseLat + (Math.random() - 0.5) * 0.05;
        p.lng = baseLng + (Math.random() - 0.5) * 0.05;
    });

    return {
      text,
      places
    };

  } catch (error) {
    console.warn("Gemini API Error (Falling back to Preview Data):", error);
    // Return mock data so the user can see the UI structure
    return MOCK_PREVIEW_DATA;
  }
};

export const generateHeroImage = async (query: string): Promise<string | undefined> => {
  try {
    const prompt = `A majestic, photorealistic, cinematic wide shot travel photography header image capturing the essence of: ${query}. High resolution, 8k, highly detailed, dramatic natural lighting.`;
    
    const response = await ai.models.generateContent({
      model: IMAGE_MODEL,
      contents: prompt,
      config: {
        imageConfig: {
          aspectRatio: "16:9",
          imageSize: "2K"
        }
      }
    });

    const parts = response.candidates?.[0]?.content?.parts;
    const imagePart = parts?.find(p => p.inlineData);

    if (imagePart && imagePart.inlineData) {
      return `data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`;
    }
    return undefined;
  } catch (error) {
    console.warn("Gemini Image API Error (Falling back to placeholder):", error);
    // Return a nice static placeholder for the preview
    return "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=2613&q=80";
  }
};