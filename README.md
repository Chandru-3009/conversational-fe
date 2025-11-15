## Diet AI (Nutrina) – Voice Assistant Frontend

React + Tailwind CSS single-page app that provides a voice-first nutrition assistant. It connects to a backend over WebSocket for real-time conversation, plays TTS audio, and uses the browser’s microphone and speech recognition.

### Key Features
- **Voice-first chat**: Microphone permission flow, chat modal, mute/end controls
- **Intent-driven flow**: Sections/intents managed client-side, advancing automatically
- **Real-time TTS playback**: Streams and queues base64 audio from the backend
- **Speech recognition**: Uses Web Speech API for user speech-to-text
- **Optional VAD streaming**: Energy-based Voice Activity Detection + audio chunk streaming service available
- **Modern UI**: Tailwind CSS with glassmorphism and wellness gradients

### Tech Stack
- **React 18** (Create React App)
- **Tailwind CSS** (PostCSS + Autoprefixer)
- **Lucide Icons**, **Framer Motion** (animations)
- **Web APIs**: WebSocket, Web Audio, MediaDevices, SpeechRecognition

## Getting Started

### Prerequisites
- Node.js 18+
- npm 8+
- A backend with:
  - HTTP endpoint: `GET /api/agents/:agentId/compiled`
  - WebSocket endpoint: `ws://localhost:3031/ws` (dev default)

### Install
```bash
npm install
```

### Run (development)
```bash
npm start
```
The app starts on `http://localhost:3000`.

### Build (production)
```bash
npm run build
```

### Docker
```bash
docker build -t nutrina-fe .
docker run --rm -p 3000:3000 nutrina-fe
```

 

## How It Works

### User flow
1. User clicks the main mic/phone button on the hero screen.
2. A popup collects email, then asks for microphone permission.
3. The chat modal (`ChatWindow`) opens and initializes a session.
4. The client plays a subtle ringtone while connecting; once the backend responds, the assistant starts speaking via TTS.
5. After each TTS segment ends, the client starts listening and sends the user’s response downstream for intent processing.

### Core modules
- `src/components/ChatWindow.js`
  - Orchestrates UI and session lifecycle; provides mute/end call controls
- `src/services/WebSocketSessionService.js`
  - Manages session creation, WebSocket messaging, agent/intent flow, audio queue, ringtone, and Web Speech recognition
  - Sends messages (`client_ready_request`, `user_message`, `tts_request`, `conversation_summary_request`, `conversation_completed`)
  - Plays base64 audio; detects mime dynamically (wav/mp3)
  - Auto-resumes listening after TTS ends; handles conversation summary batching
- `src/services/WebSpeechService.js`
  - Standalone Web Speech API service with confidence thresholds, alternatives, silence handling, and auto-restart/backoff
- `src/components/VoiceActivityDetection.js`
  - Energy + frequency-based VAD with MediaRecorder chunking; emits chunks in near-real-time and a final blob on speech end
- `src/services/AudioStreamingService.js`
  - WebSocket audio streaming client (if you choose VAD mode). Handles reconnects, commands, and server messages

Note: The default UI path uses the integrated speech recognition in `WebSocketSessionService`. `VoiceActivityDetection` and `AudioStreamingService` are provided for alternative streaming setups.

### UI & Styling
- Tailwind configured in `tailwind.config.js`; CSS layers and utilities in `src/index.css`
- Glassmorphism tokens and gradients; custom animations for waves/pulses

## Backend Expectations
- WebSocket endpoint returns messages like:
  - `client_ready_response` with `{ agent, userInfo }`
  - `ai_response` with `{ intentResponse?, audio? }`
  - `tts_response` / `audio` with `{ audio }` (base64-encoded)
  - `conversation_summary_response` with `{ summary }`
- HTTP endpoint `GET /api/agents/:agentId/compiled` returns `{ success: true, data: <agent> }` where `<agent>` contains `about`, `sections`, and per-section `intents`.

## Deployment

### Firebase Hosting (SPA)
`firebase.json` is configured to serve `build/` and rewrite all routes to `index.html`.
```bash
npm run build
firebase deploy --only hosting:nutrina-dev
```

## Scripts
- `npm start`: Start dev server
- `npm run build`: Production build
- `npm test`: CRA test runner
- `npm run eject`: Eject CRA config

## Browser & Permissions
- Requires a browser with Web Speech API support for speech recognition
- Requires microphone permission for audio capture

## Troubleshooting
- No audio or mic errors:
  - Ensure mic permission was granted; refresh after allowing
  - Check `navigator.mediaDevices.getUserMedia` support
- Speech not transcribing:
  - Confirm the browser supports `SpeechRecognition` (`webkitSpeechRecognition` in Chrome)
  - Watch console logs for `no-speech` and `aborted` backoff behavior
- No TTS playback:
  - Confirm backend sends `audio` base64 in `ai_response` / `tts_response`
  - Backend should produce `audio/wav` or `audio/mpeg`/`mp3` bytes
- Connection issues:
  - Confirm WebSocket at `ws://localhost:3031/ws` (dev) is reachable
  - Verify CORS and firewall rules for your environment


