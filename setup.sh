#!/usr/bin/env bash
# Cadence — one-shot setup script

set -e

echo "🎵 Setting up Cadence..."

# Check prerequisites
command -v node >/dev/null 2>&1 || { echo "❌ Node.js is required. Install from https://nodejs.org"; exit 1; }
command -v python3 >/dev/null 2>&1 || { echo "❌ Python 3.10+ is required."; exit 1; }

# Node deps
echo "📦 Installing Node dependencies..."
npm install

# Python deps
echo "🐍 Installing Python backend dependencies..."
pip3 install -r backend/requirements.txt

# Playwright browsers
echo "🌐 Installing Playwright browser (Chromium)..."
python3 -m playwright install chromium

echo ""
echo "✅ Setup complete! Run the app with:"
echo "   npm run dev"
echo ""
echo "Or start everything at once:"
echo "   npm start"
