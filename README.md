<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# LocalExpert.ai

**LocalExpert.ai** is an intelligent travel companion that transforms the way you plan trips. Powered by **Gemini 2.5 Flash** and **Gemini 3 Pro**, it creates hyper-local, expert-level travel guides from simple text queries, uploaded photos, or YouTube videos.

Every itinerary is enriched with real-time **Weather**, **Air Quality** data, and grounded with verified **Google Maps** locations and **Google Search** trends to ensure freshness and accuracy.

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`
   `npm run dev`

## AI Capabilities

### 📸 Image Inspiration Search
Upload a travel photo to find similar destinations.
- **Model**: `gemini-3-pro-preview`
- **Process**: deeply analyzes the image's atmosphere, architecture, and activities to generate a descriptive search query.

### 🎥 YouTube Video Search
Paste a YouTube link to generate an itinerary based on the video.
- **Model**: `gemini-2.5-flash` (Multimodal)
- **Process**: watches the video to extract specific locations, hidden gems, and the overall vibe.

### 🗺️ Grounded Expert Guides
All searches are verified with real-time data.
- **Model**: `gemini-2.5-flash`
- **Grounding**: Google Search (for freshness) & Google Maps (for location verification).
