
export interface Place {
  id: string;
  name: string;
  uri?: string;
  lat?: number;
  lng?: number;
  address?: string;
  rating?: number;
  userRatingCount?: number;
  description?: string; // The AI's specific reason/recommendation
  photoUri?: string;    // Real photo from Places API
  attributions?: string; // Photo author attributions
}

export interface GroundingChunk {
  web?: {
    uri: string;
    title: string;
  };
  maps?: {
    uri: string;
    title: string;
    placeId?: string;
  };
}

export interface GroundingMetadata {
  groundingChunks?: GroundingChunk[];
  webSearchQueries?: string[];
}

export interface WeatherData {
  temperature?: { value: number; units: string };
  minTemperature?: { value: number; units: string };
  feelsLikeTemperature?: { value: number; units: string };
  condition?: { description: string };
  humidity?: number;
  windSpeed?: { value: number; units: string };
  sunEvents?: {
    sunriseTime: string;
    sunsetTime: string;
    timeZoneId?: string;
  };
  nightCondition?: { description: string };
}

export interface AirQualityData {
  dateTime: string;
  regionCode: string;
  indexes: {
    code: string;
    displayName: string;
    aqi: number;
    aqiDisplay: string;
    category: string;
    dominantPollutant: string;
    color?: { red: number; green: number; blue: number };
  }[];
  pollutants: {
    code: string;
    displayName: string;
    fullName: string;
    concentration: { value: number; units: string };
    additionalInfo: { sources: string; effects: string };
  }[];
  healthRecommendations: {
    generalPopulation: string;
    elderly: string;
    lungDiseasePopulation: string;
    heartDiseasePopulation: string;
    athletes: string;
    pregnantWomen: string;
    children: string;
  };
}



export interface GeneratedArticle {
  title: string;
  content: string; // Markdown
  places: Place[];
  groundingMetadata?: GroundingMetadata;
  headerImageUri?: string; // Base64 or URL for the AI-generated hero image
  weather?: WeatherData;
  airQuality?: AirQualityData;
}

export interface Message {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: number;
}

// Support for Google Maps 3D Custom Elements in JSX/TSX
declare global {
  namespace JSX {
    interface IntrinsicElements {
      'gmp-map-3d': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        center?: string;
        tilt?: string;
        range?: string;
        heading?: string;
        mode?: string;
      };
      'gmp-marker-3d': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        position?: string;
        label?: string;
        src?: string;
      };
    }
  }
}
