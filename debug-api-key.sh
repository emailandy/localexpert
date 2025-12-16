#!/bin/bash
# Debug script to check API key configuration

echo "=== API Key Debug Information ==="
echo ""

# Check if .env.local exists
if [ -f .env.local ]; then
    echo "✅ .env.local file exists"
    echo ""
    echo "Contents (with key partially hidden):"
    if grep -q "GEMINI_API_KEY" .env.local; then
        # Show first 10 and last 4 characters of the key
        KEY=$(grep "GEMINI_API_KEY" .env.local | cut -d'=' -f2)
        if [ -n "$KEY" ]; then
            FIRST="${KEY:0:10}"
            LAST="${KEY: -4}"
            LENGTH="${#KEY}"
            echo "GEMINI_API_KEY=${FIRST}...${LAST} (length: $LENGTH chars)"
            
            # Check for common issues
            if [[ "$KEY" == *" "* ]]; then
                echo "⚠️  WARNING: API key contains spaces!"
            fi
            if [[ "$KEY" == \"*\" ]] || [[ "$KEY" == \'*\' ]]; then
                echo "⚠️  WARNING: API key is wrapped in quotes (should be removed)"
            fi
            if [ $LENGTH -lt 30 ]; then
                echo "⚠️  WARNING: API key seems too short (typical keys are 39+ chars)"
            fi
        else
            echo "❌ GEMINI_API_KEY is set but empty!"
        fi
    else
        echo "❌ GEMINI_API_KEY not found in .env.local"
    fi
else
    echo "❌ .env.local file does NOT exist"
    echo ""
    echo "Create it with:"
    echo "echo 'GEMINI_API_KEY=your_api_key_here' > .env.local"
fi

echo ""
echo "=== Next Steps ==="
echo "1. Verify your API key at: https://aistudio.google.com/apikey"
echo "2. Check Google Cloud Console: https://console.cloud.google.com/apis/credentials"
echo "3. Ensure these APIs are enabled:"
echo "   - Maps JavaScript API"
echo "   - Places API (New)"
echo "   - Gemini API"
echo "4. Check API restrictions (should allow localhost or have no restrictions)"
