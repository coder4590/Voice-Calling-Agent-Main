# Nom Nosh (نوم نوش) - Gemini Live Voice AI Receptionist Fatima

A real-time Urdu voice agent for Nom Nosh Restaurant powered by **Gemini Live Multimodal API** (`gemini-3.1-flash-live-preview`) with bi-directional PCM audio streaming, Voice Activity Detection (VAD), and automatic order placement via Gemini Tool Calls (`place_order`).

---

## 🚀 Quick Start (Running Locally in VS Code)

### Prerequisites
- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher
- **Gemini API Key**: Obtainable from [Google AI Studio](https://aistudio.google.com/app/apikey)

---

### 1. Install Dependencies
Open your terminal in VS Code at the project root and run:
```bash
npm install
```

---

### 2. Configure Environment Variables
Create a `.env` file at the root of the project by copying `.env.example`:

```bash
cp .env.example .env
```

Open `.env` and add your Gemini API Key:
```env
GEMINI_API_KEY="your_gemini_api_key_here"
PORT=3000
```

*(Optional: If you have MongoDB running locally at `mongodb://localhost:27017`, the app will automatically store orders in MongoDB. If not, the app gracefully falls back to an in-memory database without crashing.)*

---

### 3. Start Development Server
Run the unified Express + Vite development server:

```bash
npm run dev
```

---

### 4. Open in Browser
Navigate to:
```
http://localhost:3000
```

Click **"Start Live Voice Call"** to speak directly with Fatima in natural spoken Urdu!

---

## 🛠️ Features & Architecture

1. **Bi-directional Audio Streaming**:
   - Web Audio API captures 16,000Hz 16-bit Mono PCM chunks (`Int16Array`).
   - Streams audio over WebSockets (`/ws/live`) directly to Gemini Live API.
2. **Noise Gate (VAD)**:
   - Evaluates input RMS volume (`rms > 0.003`) to filter out background room hum.
3. **Gemini Tool Call (`place_order`)**:
   - Fatima automatically registers confirmed orders into the live database.
4. **Text Fallback Mode**:
   - Allows sending direct Urdu prompts/messages to Fatima even if microphone permissions are disabled.
5. **Production Build**:
   - Run `npm run build` followed by `npm start` to run the bundled production server (`dist/server.cjs`).
