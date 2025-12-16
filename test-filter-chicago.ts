import fs from 'fs';
import path from 'path';

// Load .env.local manually
try {
    const envPath = path.resolve(process.cwd(), '.env.local');
    if (fs.existsSync(envPath)) {
        const envConfig = fs.readFileSync(envPath, 'utf8');
        envConfig.split('\n').forEach(line => {
            const [key, value] = line.split('=');
            if (key && value && !process.env[key.trim()]) {
                process.env[key.trim()] = value.trim().replace(/^["']|["']$/g, '');
            }
        });
    }
} catch (e) {
    console.warn("Could not load .env.local", e);
}

async function testChicagoFilter() {
    console.log("Testing Chicago Search Filter...");

    // Dynamic import AFTER env is loaded
    const { generateExpertGuide } = await import('./services/gemini');

    try {
        const result = await generateExpertGuide("Chicago");

        console.log(`Title: ${result.title}`);
        console.log(`Found ${result.places.length} places.`);

        const invalidPlaces = result.places.filter(p => {
            // Check for known hallucination "Bend, OR" or generally far places
            return p.address?.includes("Bend, OR") || p.address?.includes("Oregon");
        });

        if (invalidPlaces.length > 0) {
            console.error("FAIL: Found invalid places in Chicago search:", invalidPlaces.map(p => p.address));
        } else {
            console.log("PASS: No Bend, OR locations found.");
        }

        // Log all addresses to be sure
        result.places.forEach(p => console.log(`- ${p.name}: ${p.description || p.address}`));

    } catch (e) {
        console.error("Test failed", e);
    }
}

testChicagoFilter();
