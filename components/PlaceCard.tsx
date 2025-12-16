import React, { useMemo } from 'react';
import { Place } from '../types';
import { Star, MapPin, ExternalLink, Footprints, Hotel } from 'lucide-react';

interface PlaceCardProps {
  place: Place;
  onClick: (placeId: string) => void;
  isActive?: boolean;
}

const PlaceCard: React.FC<PlaceCardProps> = ({ place, onClick, isActive }) => {
  
  // Parse special AI-generated fields from the description
  const { displayDescription, walkingDistance } = useMemo(() => {
    let desc = place.description || '';
    let distance = null;

    // Pattern matches "Walking Distance: 5 min (from Place)" case-insensitive
    const walkingMatch = desc.match(/^(?:Walking Distance|Walking distance):\s*(.*?)(?:\.|\n|$)/);
    
    if (walkingMatch) {
        distance = walkingMatch[1].trim();
        // Remove the distance text from the main description for cleaner display
        desc = desc.replace(walkingMatch[0], '').trim();
    }
    
    return { displayDescription: desc, walkingDistance: distance };
  }, [place.description]);

  const isHotel = Boolean(walkingDistance);

  return (
    <div 
      onClick={() => onClick(place.id)}
      className={`
        group relative flex flex-col bg-white border rounded-xl overflow-hidden cursor-pointer transition-all duration-300
        ${isActive 
          ? 'border-blue-500 shadow-md ring-1 ring-blue-500' 
          : 'border-gray-200 hover:border-blue-300 hover:shadow-lg'
        }
      `}
    >
      {/* Photo Section */}
      <div className="relative h-36 w-full bg-gray-100 overflow-hidden">
        {place.photoUri ? (
            <>
                <img 
                  src={place.photoUri} 
                  alt={place.name} 
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                {place.attributions && (
                    <div className="absolute bottom-0 right-0 bg-black/60 text-white text-[8px] px-1.5 py-0.5 truncate max-w-full backdrop-blur-[1px]">
                        Photo by {place.attributions}
                    </div>
                )}
            </>
        ) : (
            <div className={`h-full w-full flex flex-col items-center justify-center gap-2 ${isHotel ? 'bg-blue-50 text-blue-300' : 'bg-gray-50 text-gray-300'}`}>
                {isHotel ? <Hotel size={32} /> : <MapPin size={24} />}
                <span className="text-[10px] uppercase font-medium">{isHotel ? 'Hotel Info' : 'No Image'}</span>
            </div>
        )}
        
        {/* Rating Badge */}
        {place.rating && (
            <div className="absolute top-2 right-2 flex items-center gap-1 rounded-lg bg-white/90 px-2 py-1 text-xs font-bold text-gray-800 shadow-sm backdrop-blur-sm">
                <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                <span>{place.rating.toFixed(1)}</span>
                {place.userRatingCount && <span className="text-[10px] font-normal text-gray-500">({place.userRatingCount})</span>}
            </div>
        )}

        {/* Hotel Tag on Image */}
        {isHotel && (
             <div className="absolute top-2 left-2 flex items-center gap-1 rounded-lg bg-blue-600 px-2 py-1 text-[10px] font-bold text-white shadow-sm uppercase tracking-wider">
                Nearby Stay
            </div>
        )}
      </div>

      {/* Content Section */}
      <div className="flex flex-col p-4">
        <div className="flex justify-between items-start gap-2">
            <h3 className={`font-bold leading-tight group-hover:text-blue-600 transition-colors ${isHotel ? 'text-base text-gray-800' : 'text-lg text-gray-900'}`}>
            {place.name}
            </h3>
        </div>
        
        {place.address && (
          <p className="mt-1 text-xs text-gray-400 truncate flex items-center gap-1">
            <MapPin size={10} className="inline" /> {place.address}
          </p>
        )}

        {/* Highlighted Walking Distance Box - "Put text in a box" */}
        {walkingDistance && (
          <div className="mt-3 p-2 bg-blue-50 border border-blue-100 rounded-lg flex items-center gap-2">
            <div className="bg-white p-1 rounded-full text-blue-600 shadow-sm">
                 <Footprints size={12} />
            </div>
            <span className="text-xs font-semibold text-blue-900">
                {walkingDistance} <span className="font-normal text-blue-600">walk</span>
            </span>
          </div>
        )}

        {displayDescription && (
          <p className="mt-3 text-sm text-gray-600 line-clamp-3 leading-relaxed">
            {displayDescription}
          </p>
        )}
        
        {/* Actions */}
        <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
            <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">
                {isHotel ? 'Details' : ''}
            </span>
            <a 
            href={place.uri || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.name)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800"
            onClick={(e) => e.stopPropagation()}
            >
            Directions <ExternalLink className="h-3 w-3" />
            </a>
        </div>
      </div>
    </div>
  );
};

export default PlaceCard;