
import React, { useState, useRef, useEffect } from 'react';
import { generateExpertGuide, processImageToPrompt } from './services/gemini';
import { ArticleView } from './components/ArticleView';
import { MapView } from './components/MapView';
import { Place, GeneratedArticle } from './types';
import { Send, Map as MapIcon, BookOpen, Search, Sparkles, Loader2, PanelRightClose, PanelRightOpen, Camera, X, MapPin } from 'lucide-react';

// Declare google global for Places Autocomplete
declare var google: any;

// Example initial state
const INITIAL_ARTICLE: GeneratedArticle = {
  title: "Welcome to LocalExpert.ai",
  content: `
### Your Hyper-Local Concierge

Welcome! I am your AI-powered local expert. I don't just guess; I use **Google Search** to find the freshest trends and **Google Maps** to verify real locations.

**Try asking me things like:**
*   *"Romantic date night spots in West Village with jazz."*
*   *"Best coffee shops in Seattle for working remotely."*
*   *"A weekend hiking itinerary near Boulder, Colorado."*
*   *"Hidden art galleries in Berlin."*

I will verify the places exist and show them to you on the map.
  `,
  places: []
};

export default function App() {
  const [query, setQuery] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [article, setArticle] = useState<GeneratedArticle>(INITIAL_ARTICLE);
  const [activeTab, setActiveTab] = useState<'article' | 'map'>('article');
  const [activePlaceId, setActivePlaceId] = useState<string | null>(null);
  const [isMapVisible, setIsMapVisible] = useState(true);

  // Autocomplete State
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const autocompleteSessionTokenRef = useRef<any>(null);

  // Handle responsive views
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedImage(e.target.files[0]);
    }
  };

  const clearImage = () => {
    setSelectedImage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  useEffect(() => {
    // Close suggestions on click outside
    const handleClickOutside = () => setShowSuggestions(false);
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  const handleQueryChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVal = e.target.value;
    setQuery(newVal);

    if (!newVal.trim()) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    // Check if google maps places library is loaded
    if ((window as any).google?.maps?.places?.AutocompleteSuggestion) {
      try {
        if (!autocompleteSessionTokenRef.current) {
          autocompleteSessionTokenRef.current = new google.maps.places.AutocompleteSessionToken();
        }

        const request = {
          input: newVal,
          sessionToken: autocompleteSessionTokenRef.current,
        };

        const { suggestions: preds } = await google.maps.places.AutocompleteSuggestion.fetchAutocompleteSuggestions(request);
        setSuggestions(preds || []);
        setShowSuggestions(true);
      } catch (err) {
        console.warn("Autocomplete error:", err);
      }
    }
  };

  const handleSuggestionClick = (suggestion: any) => {
    const text = suggestion.placePrediction?.text?.text;
    if (text) {
      setQuery(text);
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!query.trim() && !selectedImage) || isGenerating) return;

    setIsGenerating(true);
    setActivePlaceId(null); // Reset active place selection
    // Reset view to article on new search
    if (isMobile) setActiveTab('article');

    try {
      let finalQuery = query;

      if (selectedImage) {
        // If image is present, process it first to get a grounded prompt
        const imagePrompt = await processImageToPrompt(selectedImage, query);
        if (imagePrompt) {
          finalQuery = imagePrompt;
          if (!query.trim()) {
            // If user didn't type anything, maybe show the generated prompt or just use it silently?
            // Let's rely on the generated article title to show context.
            // Or we could append the user query if it exists.
            // The processImageToPrompt already incorporates the user query into the prompt logic.
          }
        }
      }

      const result = await generateExpertGuide(finalQuery);
      setArticle(result);
      // Optional: Clear image after successful search
      // setSelectedImage(null); 
    } catch (error) {
      console.error(error);
      alert("Something went wrong. Please check your API key or try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePlaceClick = (placeId: string) => {
    setActivePlaceId(placeId);
    if (isMobile) {
      setActiveTab('map');
    } else {
      // If map is hidden on desktop, show it when clicking a place
      if (!isMapVisible) setIsMapVisible(true);
    }
  };

  // Determine Landing Page State
  // We consider it a "Landing Page" if there are no places yet (initial state)
  const isLandingPage = article.places.length === 0 && !isGenerating;

  return (
    <div className="flex h-screen w-full bg-gray-100 overflow-hidden font-sans relative">

      {/* 
        SIDEBAR / SEARCH PANEL 
        - Default: Fixed Sidebar
        - Landing: Floating Panel over Map
      */}
      <div
        className={`
            flex flex-col bg-white/95 backdrop-blur-xl shadow-2xl z-20 flex-shrink-0 transition-all duration-500 ease-in-out
            ${isLandingPage && !isMobile
            ? 'absolute top-8 left-8 w-[420px] h-[auto] max-h-[80vh] rounded-3xl border border-white/50 ring-1 ring-black/5'  // Floating
            : 'w-full md:w-[400px] lg:w-[450px] h-full border-r border-gray-200'  // Fixed Sidebar
          }
        `}
      >

        {/* Brand */}
        <div className={`p-6 ${isLandingPage ? 'border-b-0 pb-0' : 'border-b border-gray-100'}`}>
          <div className="flex items-center gap-2 mb-1">
            <div className={`p-1.5 rounded-lg text-white shadow-md ${isLandingPage ? 'bg-gradient-to-br from-blue-600 to-indigo-600' : 'bg-blue-600'}`}>
              <Sparkles size={20} />
            </div>
            <h1 className="text-xl font-bold font-serif text-gray-900 tracking-tight">LocalExpert.ai</h1>
          </div>
          {!isLandingPage && <p className="text-xs text-gray-500 ml-9 opacity-0 animate-fade-in">Powered by Gemini 2.5 Flash & Google Maps</p>}
        </div>

        {/* Chat / Query Interface */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col justify-center transition-all duration-500">

          <div className={`mb-6 ${isLandingPage ? 'text-left' : 'text-center md:text-left'}`}>
            <h2 className={`font-serif font-bold text-gray-800 mb-2 transition-all duration-300 ${isLandingPage ? 'text-4xl' : 'text-2xl'}`}>
              {isLandingPage ? "Where to next?" : "New Search"}
            </h2>
            <p className="text-gray-600 leading-relaxed font-medium">
              {isLandingPage
                ? "I craft sophisticated, grounded itineraries verified with real-time data."
                : "Ask me about a new destination."
              }
            </p>
          </div>


          <form onSubmit={handleSubmit} className="relative group z-30">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <Search className={`h-5 w-5 ${isGenerating ? 'text-blue-500 animate-pulse' : 'text-gray-400'}`} />
            </div>
            <input
              type="text"
              value={query}
              onChange={handleQueryChange}
              onClick={(e) => { e.stopPropagation(); if (suggestions.length > 0) setShowSuggestions(true); }}
              placeholder="Describe your dream trip or upload a photo..."
              className="block w-full pl-12 pr-20 py-4 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all shadow-sm group-hover:shadow-md"
              disabled={isGenerating}
            />

            {/* Autocomplete Suggestions */}
            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden z-50 animate-fade-in-up origin-top">
                {suggestions.map((s, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={(e) => { e.stopPropagation(); handleSuggestionClick(s); }}
                    className="w-full text-left px-4 py-3 hover:bg-blue-50 transition-colors flex items-center gap-3 group border-b border-gray-50 last:border-none"
                  >
                    <div className="bg-gray-100 p-2 rounded-lg text-gray-400 group-hover:text-blue-500 group-hover:bg-blue-100 transition-colors">
                      <MapPin size={16} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-700 group-hover:text-blue-700">
                        {s.placePrediction?.text?.text}
                      </p>
                      {/* We could show secondary text like 'City, Country' if available separately, 
                                    but usually 'text.text' is the full string or primary. 
                                    Let's check structure if needed. For now text.text is good. */}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Right-side actions */}
            <div className="absolute inset-y-0 right-2 flex items-center gap-1">
              <input
                type="file"
                accept="image/*"
                className="hidden"
                ref={fileInputRef}
                onChange={handleImageSelect}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`p-2 rounded-lg transition-colors hover:bg-gray-200 text-gray-400 hover:text-gray-600 ${selectedImage ? 'text-blue-600 bg-blue-50' : ''}`}
                title="Upload an image for inspiration"
                disabled={isGenerating}
              >
                <Camera size={20} />
              </button>

              <button
                type="submit"
                disabled={(!query.trim() && !selectedImage) || isGenerating}
                className="flex items-center"
              >
                {isGenerating ? (
                  <div className="p-2">
                    <Loader2 className="h-5 w-5 text-blue-600 animate-spin" />
                  </div>
                ) : (
                  <div className={`p-2 rounded-lg transition-colors ${query.trim() || selectedImage ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-gray-200 text-gray-400'}`}>
                    <Send size={16} />
                  </div>
                )}
              </button>
            </div>

            {/* Image Preview - BELOW the search bar */}
            {selectedImage && (
              <div className="mt-4 flex justify-center animate-fade-in-up">
                <div className="relative inline-block">
                  <img
                    src={URL.createObjectURL(selectedImage)}
                    alt="Search Preview"
                    className="h-20 w-auto rounded-lg shadow-md border-2 border-white object-cover"
                  />
                  <button
                    type="button"
                    onClick={clearImage}
                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-0.5 shadow hover:bg-red-600 transition-colors"
                  >
                    <X size={12} />
                  </button>
                </div>
              </div>
            )}
          </form>

          {/* Suggestions - Only on Landing */}
          {isLandingPage && !isGenerating && (
            <div className="mt-8 space-y-3 animate-fade-in-up">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4">Inspire me</p>
              <button onClick={() => { setQuery("Hidden rooftop bars in Chicago"); }} className="group flex items-center gap-3 w-full text-left px-4 py-3 rounded-xl border border-gray-100 hover:border-blue-200 hover:bg-blue-50/50 transition-all text-sm text-gray-700">
                <span className="text-xl group-hover:scale-110 transition-transform">🍸</span>
                <span className="font-medium">Hidden rooftops in Chicago</span>
              </button>
              <button onClick={() => { setQuery("Best croissants in Paris near the Eiffel Tower"); }} className="group flex items-center gap-3 w-full text-left px-4 py-3 rounded-xl border border-gray-100 hover:border-blue-200 hover:bg-blue-50/50 transition-all text-sm text-gray-700">
                <span className="text-xl group-hover:scale-110 transition-transform">🥐</span>
                <span className="font-medium">Best croissants in Paris</span>
              </button>
              <button onClick={() => { setQuery("Family friendly hikes near Zion National Park"); }} className="group flex items-center gap-3 w-full text-left px-4 py-3 rounded-xl border border-gray-100 hover:border-blue-200 hover:bg-blue-50/50 transition-all text-sm text-gray-700">
                <span className="text-xl group-hover:scale-110 transition-transform">🥾</span>
                <span className="font-medium">Family hikes near Zion</span>
              </button>
            </div>
          )}

          {/* Grounding Info */}
          {article.groundingMetadata?.groundingChunks && article.groundingMetadata.groundingChunks.length > 0 && (
            <div className="mt-8 p-4 bg-green-50 rounded-lg border border-green-100">
              <div className="flex items-center gap-2 mb-2">
                <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse"></div>
                <p className="text-xs font-bold text-green-800">Verified by Google Maps</p>
              </div>
              <p className="text-xs text-green-700">
                {article.places.length} locations found and plotted.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 
        MAIN CONTENT AREA 
        - Landing: Full screen map (behind floating panel)
        - Result: Split view (Article + Map)
      */}
      <div className={`flex-1 flex flex-col h-full overflow-hidden relative transition-all duration-500 ${isLandingPage ? 'absolute inset-0 z-0' : ''}`}>

        {/* Mobile Tabs */}
        {isMobile && !isLandingPage && (
          <div className="flex border-b border-gray-200 bg-white">
            <button
              onClick={() => setActiveTab('article')}
              className={`flex-1 py-3 text-sm font-medium flex items-center justify-center gap-2 ${activeTab === 'article' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500'}`}
            >
              <BookOpen size={16} /> Article
            </button>
            <button
              onClick={() => setActiveTab('map')}
              className={`flex-1 py-3 text-sm font-medium flex items-center justify-center gap-2 ${activeTab === 'map' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500'}`}
            >
              <MapIcon size={16} /> Map
            </button>
          </div>
        )}

        {/* Content Split (Desktop) or Tabbed View (Mobile) */}
        <div className="flex-1 flex overflow-hidden relative">

          {/* Article View Wrapper - HIDDEN ON LANDING PAGE */}
          {!isLandingPage && (
            <div className={`flex-1 h-full overflow-hidden relative transition-all duration-300 ${isMobile && activeTab !== 'article' ? 'hidden' : 'block'}`}>

              {/* Toggle Map Button (Desktop Only) */}
              {!isMobile && (
                <button
                  onClick={() => setIsMapVisible(!isMapVisible)}
                  className="absolute top-6 right-6 z-50 p-2.5 bg-white/90 backdrop-blur-md border border-gray-200 rounded-full shadow-lg hover:bg-white hover:scale-105 transition-all text-gray-700 hover:text-blue-600 group"
                  title={isMapVisible ? "Hide Map" : "Show Map"}
                >
                  {isMapVisible ? (
                    <PanelRightClose size={20} className="group-hover:-translate-x-0.5 transition-transform" />
                  ) : (
                    <PanelRightOpen size={20} className="group-hover:translate-x-0.5 transition-transform" />
                  )}
                </button>
              )}

              <ArticleView
                title={article.title}
                content={article.content}
                places={article.places}
                headerImageUri={article.headerImageUri}
                weather={article.weather}
                airQuality={article.airQuality}
                onPlaceClick={handlePlaceClick}
              />
            </div>
          )}

          {/* Map View 
               - Landing: Full Width, Full Height
               - Result: Split View (40% width)
            */}
          <div className={`
                h-full bg-gray-200 relative transition-all duration-500 border-l border-gray-200 overflow-hidden
                ${isLandingPage
              ? 'w-full block' // Full screen on landing
              : isMobile
                ? (activeTab === 'map' ? 'w-full block' : 'hidden')
                : (isMapVisible ? 'w-[40%] min-w-[350px] block' : 'w-0 hidden border-none')
            }
            `}>
            <MapView places={article.places} activePlaceId={activePlaceId} />
          </div>
        </div>
      </div>

    </div>
  );
}
