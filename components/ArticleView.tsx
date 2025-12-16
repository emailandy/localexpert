import React from 'react';
import ReactMarkdown from 'react-markdown';
import { Place, WeatherData, AirQualityData } from '../types';
import { Cloud, Sun, Wind, Droplets, Thermometer, MapPin, Sunrise, Sunset, Moon } from 'lucide-react';
import PlaceCard from './PlaceCard';

interface ArticleViewProps {
    title: string;
    content: string;
    places: Place[];
    headerImageUri?: string;
    weather?: WeatherData;
    airQuality?: AirQualityData;
    onPlaceClick: (placeId: string) => void;
}

export const ArticleView: React.FC<ArticleViewProps> = ({ title, content, places, headerImageUri, weather, airQuality, onPlaceClick }) => {

    const safeTitle = title.replace(/[^\w\s]/gi, '').split(' ').slice(0, 3).join(',');
    const fallbackImage = `https://picsum.photos/seed/${safeTitle}/1200/400`;
    const displayImage = headerImageUri || fallbackImage;

    // Helper to format time strings from ISO
    const formatTimeDisplay = (iso?: string, tz?: string) => {
        if (!iso) return null;
        try {
            return new Date(iso).toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' });
        } catch { return null; }
    };

    const sunriseTime = weather?.sunEvents ? formatTimeDisplay(weather.sunEvents.sunriseTime, weather.sunEvents.timeZoneId) : null;
    const sunsetTime = weather?.sunEvents ? formatTimeDisplay(weather.sunEvents.sunsetTime, weather.sunEvents.timeZoneId) : null;

    return (
        <div className="h-full overflow-y-auto bg-white custom-scrollbar">
            {/* Editorial Header */}
            <div className="relative h-64 md:h-80 w-full overflow-hidden">
                <img
                    src={displayImage}
                    alt="Destination Header"
                    className="w-full h-full object-cover"
                />

                {/* Weather Overlay Badge - Kept for visual flair on the banner */}
                {weather && weather.temperature && (
                    <div className="absolute top-4 right-4 md:top-6 md:right-16 z-10 flex items-center gap-3 rounded-2xl bg-white/20 p-2 pr-4 pl-3 text-white backdrop-blur-md border border-white/30 shadow-lg transition-all hover:bg-white/30 animate-fade-in">
                        <div className="flex items-center justify-center h-10 w-10 text-white drop-shadow-md">
                            {(weather.condition?.description?.toLowerCase().includes('rain') ||
                                weather.condition?.description?.toLowerCase().includes('drizzle')) ? (
                                <Droplets size={28} strokeWidth={2.5} />
                            ) : (weather.condition?.description?.toLowerCase().includes('cloud') ||
                                weather.condition?.description?.toLowerCase().includes('overcast') ||
                                weather.condition?.description?.toLowerCase().includes('fog')) ? (
                                <Cloud size={28} strokeWidth={2.5} />
                            ) : (
                                <Sun size={28} strokeWidth={2.5} />
                            )}
                        </div>
                        <div className="flex flex-col items-start border-l border-white/40 pl-3">
                            <span className="text-3xl font-bold leading-none tracking-tighter drop-shadow-sm">
                                {weather.temperature.value.toFixed(0)}°
                            </span>
                            <span className="text-[10px] font-bold uppercase tracking-widest opacity-90 max-w-[100px] truncate drop-shadow-sm">
                                {weather.condition?.description}
                            </span>
                        </div>
                    </div>
                )}

                {/* Air Quality Overlay Badge */}
                {airQuality && airQuality.indexes && airQuality.indexes.length > 0 && (
                    <div className="absolute top-20 right-4 md:top-6 md:right-56 z-10 flex items-center gap-3 rounded-2xl bg-white/20 p-2 pr-4 pl-3 text-white backdrop-blur-md border border-white/30 shadow-lg transition-all hover:bg-white/30 animate-fade-in delay-100">
                        <div className="flex items-center justify-center h-10 w-10 text-white drop-shadow-md">
                            <Wind size={24} strokeWidth={2.5} />
                        </div>
                        <div className="flex flex-col items-start border-l border-white/40 pl-3">
                            <div className="flex items-baseline gap-1">
                                <span className="text-xl font-bold leading-none tracking-tighter drop-shadow-sm">
                                    {airQuality.indexes[0].aqi}
                                </span>
                                <span className="text-[10px] opacity-80">AQI</span>
                            </div>
                            <span className="text-[10px] font-bold uppercase tracking-widest opacity-90 max-w-[100px] truncate drop-shadow-sm">
                                {airQuality.indexes[0].category}
                            </span>
                        </div>
                    </div>
                )}


            </div>

            <div className="max-w-4xl mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-3 gap-10">

                {/* Main Article Content */}
                <div className="lg:col-span-2">
                    <div className="prose prose-lg prose-slate markdown-prose">
                        <ReactMarkdown
                            components={{
                                a: ({ node, ...props }) => <a {...props} className="text-blue-600 hover:underline" target="_blank" rel="noopener noreferrer" />
                            }}
                        >
                            {content}
                        </ReactMarkdown>
                    </div>
                </div>

                {/* Sidebar */}
                <div className="lg:col-span-1">
                    <div className="sticky top-6 space-y-6">

                        {/* Weather Widget Removed */}

                        {/* Curated Locations List */}
                        <div>
                            <h3 className="text-sm font-bold uppercase tracking-widest text-gray-500 mb-4 border-b border-gray-200 pb-2 flex items-center gap-2">
                                <MapPin size={14} /> Curated Locations
                            </h3>

                            {places.length === 0 ? (
                                <div className="text-sm text-gray-400 italic bg-gray-50 p-4 rounded-lg text-center">
                                    No specific map locations detected in this guide.
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {places.map((place) => (
                                        <PlaceCard
                                            key={place.id}
                                            place={place}
                                            onClick={onPlaceClick}
                                        />
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
};
