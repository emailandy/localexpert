import React, { useEffect, useRef, useState } from 'react';
import { Place } from '../types';
import { Loader2 } from 'lucide-react';

// Declare google global
declare var google: any;

interface MapViewProps {
    places: Place[];
    activePlaceId?: string | null;
}

export const MapView: React.FC<MapViewProps> = ({ places, activePlaceId }) => {
    const mapContainerRef = useRef<HTMLDivElement>(null);
    const map3dInstanceRef = useRef<any>(null); // Reference to the gmp-map-3d element
    const markersRef = useRef<Map<string, any>>(new Map());
    const activeListenerRef = useRef<(() => void) | null>(null); // Track active animation listener
    const [isScriptLoaded, setIsScriptLoaded] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);

    // 1. Load Google Maps Script & Handle Auth Errors
    useEffect(() => {
        // Vite config defines process.env.API_KEY from GEMINI_API_KEY
        const rawApiKey = process.env.API_KEY || process.env.GEMINI_API_KEY;
        // Sanitize key: remove quotes if they were accidentally included in the env value
        const apiKey = rawApiKey ? rawApiKey.replace(/["']/g, '').trim() : null;

        if (!apiKey || apiKey === 'undefined' || apiKey === 'null') {
            setLoadError("No API Key found. Please set GEMINI_API_KEY in .env.local");
            return;
        }

        // Global handler for Google Maps Auth Failures (Invalid Key)
        (window as any).gm_authFailure = () => {
            console.error("Google Maps Auth Failure");
            setLoadError("Invalid API Key (Google Maps)");
        };

        if ((window as any).google?.maps?.importLibrary) {
            setIsScriptLoaded(true);
            return;
        }

        // Prevent duplicate script injection
        if (document.querySelector('script[src*="maps.googleapis.com/maps/api/js"]')) {
            // If script is already there but maybe not loaded, check existence
            if ((window as any).google?.maps) setIsScriptLoaded(true);
            return;
        }

        const script = document.createElement('script');
        // Load maps3d library (beta) and places library
        script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&v=beta&libraries=maps3d,places`;
        script.async = true;
        script.defer = true;
        script.crossOrigin = "anonymous";

        script.onload = () => setIsScriptLoaded(true);
        script.onerror = () => setLoadError("Failed to load Google Maps script");

        document.head.appendChild(script);

        return () => {
            // Cleanup global handler
            delete (window as any).gm_authFailure;
        };
    }, []);

    // 2. Initialize 3D Map
    useEffect(() => {
        if (!isScriptLoaded || !mapContainerRef.current || map3dInstanceRef.current) return;

        const init3dMap = async () => {
            try {
                // Ensure maps3d library is available
                await google.maps.importLibrary("maps3d");

                // Create the gmp-map-3d element
                const mapElement = document.createElement('gmp-map-3d');
                mapElement.setAttribute('mode', 'hybrid');
                mapElement.setAttribute('center', '40.7128,-74.0060');
                mapElement.setAttribute('range', '2000');
                mapElement.setAttribute('tilt', '60');
                mapElement.setAttribute('heading', '0');
                mapElement.style.width = '100%';
                mapElement.style.height = '100%';

                // Append to container
                mapContainerRef.current?.appendChild(mapElement);
                map3dInstanceRef.current = mapElement;

            } catch (e) {
                console.error("Error initializing 3D map:", e);
                setLoadError("Map initialization failed");
            }
        };

        init3dMap();

        // Cleanup: remove map element on unmount
        // return () => {
        //    if (mapContainerRef.current && map3dInstanceRef.current) {
        //        mapContainerRef.current.removeChild(map3dInstanceRef.current);
        //        map3dInstanceRef.current = null;
        //    }
        // };
    }, [isScriptLoaded]);

    // 3. Manage 3D Markers
    useEffect(() => {
        const map = map3dInstanceRef.current;
        if (!map) return;

        // Note: Waiting for gmp-steadystate isn't strictly necessary for appending markers
        // but can be good practice. For now, we append directly.

        const updateMarkers = async () => {
            await google.maps.importLibrary("maps3d"); // Ensure library is loaded for Marker3DElement

            // A. Clean up markers for places that no longer exist
            const currentPlaceIds = new Set(places.map(p => p.id));
            markersRef.current.forEach((marker, id) => {
                if (!currentPlaceIds.has(id)) {
                    marker.remove(); // Remove from DOM/Map
                    markersRef.current.delete(id);
                }
            });

            const { Marker3DElement } = await google.maps.importLibrary("maps3d");


            // B. Create or Update markers
            places.forEach(place => {
                if (!place.lat || !place.lng) return;

                let marker = markersRef.current.get(place.id);
                const isActive = place.id === activePlaceId;

                // Color for active vs inactive
                // In 3D maps, styling is limited compared to HTML markers unless using templates.
                // Using standard Marker3DElement properties for now.

                // Active marker: Standard red (or blue if active)
                // Since styling is experimental, we'll use label or basic color logic if supported via CSS vars or attributes
                // Actually, the new Marker3DElement supports `position`, `label`, `altitudeMode`, `extruded`.
                // Custom styling like background color might require nested standard HTML content if supported slots are used,
                // BUT user example shows just using <gmp-marker-3d>.

                // Let's create `gmp-marker-3d` programmatically or use the class `Marker3DElement`.

                if (marker) {
                    marker.position = { lat: place.lat, lng: place.lng };
                    marker.label = place.name;
                    // Highlight active marker?
                    // There isn't a direct "color" property on Marker3DElement in the brief docs.
                    // We can stick to defaults for 3D beta or use `src` for icon if needed.
                } else {
                    marker = new Marker3DElement({
                        position: { lat: place.lat, lng: place.lng },
                        label: place.name,
                        altitudeMode: "RELATIVE_TO_GROUND",
                        extruded: true,
                    });
                    map.append(marker);
                    markersRef.current.set(place.id, marker);
                }
            });

            // C. Handle Camera View (Animation)
            const activePlace = activePlaceId ? places.find(p => p.id === activePlaceId) : null;

            if (activePlace?.lat && activePlace?.lng) {
                // Fly to specific active place
                const targetCamera = {
                    center: { lat: activePlace.lat, lng: activePlace.lng, altitude: 0 },
                    range: 1000,
                    tilt: 60,
                    heading: 0
                };

                if (map.flyCameraTo) {
                    // Stop any ongoing animation first
                    map.stopCameraAnimation();

                    // Cleanup previous listener if exists
                    if (activeListenerRef.current) {
                        map.removeEventListener('gmp-animation-end', activeListenerRef.current);
                        activeListenerRef.current = null;
                    }

                    // Define the animation end handler
                    const handleAnimationEnd = () => {
                        console.log("Animation ended, starting fly-around");
                        activeListenerRef.current = null; // Clear ref as it was 'once'
                        map.flyCameraAround({
                            camera: targetCamera,
                            durationMillis: 60000,
                            repeatCount: 1
                        });
                    };

                    // Store ref for potential cleanup on next effect run
                    activeListenerRef.current = handleAnimationEnd;

                    map.flyCameraTo({
                        endCamera: targetCamera,
                        durationMillis: 5000,
                    });

                    // Add listener matches user request order (flyTo THEN listener)
                    map.addEventListener('gmp-animation-end', handleAnimationEnd, { once: true });

                } else {
                    map.center = targetCamera.center;
                    map.range = targetCamera.range;
                    map.tilt = targetCamera.tilt;
                }
            } else if (places.length > 0) {
                // ... (rest is same, but could also benefit from listener cleanup if we added one there)
                // For now, only active place triggers flyAround.

                // Ensure no lingering listener for active place if we switch to overview
                if (activeListenerRef.current) {
                    map.removeEventListener('gmp-animation-end', activeListenerRef.current);
                    activeListenerRef.current = null;
                }

                // Calculate centroid
                const validPlaces = places.filter(p => p.lat && p.lng);
                if (validPlaces.length > 0) {
                    const latSum = validPlaces.reduce((sum, p) => sum + (p.lat || 0), 0);
                    const lngSum = validPlaces.reduce((sum, p) => sum + (p.lng || 0), 0);
                    const center = {
                        lat: latSum / validPlaces.length,
                        lng: lngSum / validPlaces.length,
                        altitude: 0
                    };

                    if (map.flyCameraTo) {
                        map.stopCameraAnimation();
                        map.flyCameraTo({
                            endCamera: {
                                center: center,
                                range: 15000,
                                tilt: 45,
                                heading: 0
                            },
                            durationMillis: 3000
                        });
                    } else {
                        map.center = center;
                        map.range = 15000;
                        map.tilt = 45;
                    }
                }
            }
        };

        updateMarkers();

    }, [places, activePlaceId, isScriptLoaded]);

    if (loadError) {
        return (
            <div className="h-full w-full bg-gray-100 flex flex-col items-center justify-center text-gray-400 p-4 text-center">
                <p className="mb-2 font-semibold text-gray-500">Map Unavailable</p>
                <p className="text-xs max-w-xs opacity-70">
                    {loadError}. <br />
                    Please ensure your Google Maps API Key is valid and has "Maps JavaScript API" enabled.
                </p>
            </div>
        );
    }

    if (!isScriptLoaded) {
        return (
            <div className="h-full w-full bg-gray-100 flex items-center justify-center">
                <Loader2 className="animate-spin text-blue-600" />
            </div>
        );
    }

    return (
        <div ref={mapContainerRef} className="h-full w-full outline-none" />
    );
};