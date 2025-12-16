import path from 'path';
import fs from 'fs';
// Load .env.local manually since dotenv doesn't do cascading by default cleanly for .local
const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
    // Manual parse
    const content = fs.readFileSync(envPath, 'utf-8');
    const lines = content.split('\n');
    const envConfig = {};
    for (const line of lines) {
        const match = line.match(/^\s*([\w_]+)\s*=\s*(.*)?\s*$/);
        if (match) {
            const key = match[1];
            let value = match[2] || '';
            if (value.startsWith('"') && value.endsWith('"'))
                value = value.slice(1, -1);
            envConfig[key] = value;
        }
    }
    console.log("Loaded Keys:", Object.keys(envConfig));
    if (envConfig.API_KEY)
        console.log("API_KEY found (length):", envConfig.API_KEY.length);
    if (envConfig.GEMINI_API_KEY)
        console.log("GEMINI_API_KEY found (length):", envConfig.GEMINI_API_KEY.length);
    for (const k in envConfig) {
        process.env[k] = envConfig[k];
    }
}
// Polyfill for File if needed (though generateExpertGuide might not use it directly if no image passed)
if (typeof File === 'undefined') {
    global.File = class File {
        constructor(parts, filename, properties) { }
    };
}
// Mock import.meta.env for Node execution if the code relies on it
// This is a bit tricky in pure ESM/Node without a bundler transform.
// If services/gemini.ts is an ESM module, import.meta exists but .env might not.
// We might need to catch the error or just rely on the fallback I added (or add process.env fallback).
// import { generateExpertGuide } from './services/gemini.js'; // Removed static import
async function runTest() {
    console.log("Starting Latency Test for 'Paris'...");
    // Dynamic import to ensure env is loaded first
    const { generateExpertGuide } = await import('./services/gemini.js');
    const start = performance.now();
    try {
        const result = await generateExpertGuide("Paris");
        // console.log("Result Title:", result.title); // Optional
    }
    catch (error) {
        console.error("Error during execution:", error);
    }
    const total = performance.now() - start;
    console.log(`\nTest Completed in ${total.toFixed(2)}ms`);
}
runTest();
