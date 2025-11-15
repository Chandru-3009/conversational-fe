## Voice Agent WebSocket Parity: What Changed and Why

This document summarizes the enhancements brought from `public/test/agent_websocket.js` into our React service `src/services/WebSocketSessionService.js`. It covers what was added, what was intentionally not ported, configuration knobs, expected UX changes, and a testing checklist.

### Goals
- Achieve functional parity with the test client’s robust voice flow while preserving existing React UI behavior.
- Improve reliability of speech recognition, echo prevention, and text-to-speech playback.
- Enable user barge-in (interrupt) and guard against stale AI responses.

### Summary of Key Enhancements
- Turn and interrupt control
  - Added `turnId`, `currentTurnId`, `sessionStarted`, `lastSessionInterruptTurnId`.
  - `getTurnId()` increments turn ids; `interruptDetected()` sends an `interrupt_request` when the user speaks during AI output.
  - Sends `turnId` with `user_message`; ignores stale `ai_response` whose `turnId` doesn’t match the current turn.

- Audio + text pairing with echo-safe restarts
  - New paired queue `queueAudioWithMessage({ audioBase64, text })` ensures the text appears when the audio becomes playable (`audio.oncanplay`).
  - Speech recognition is paused during TTS playback and restarted safely after an echo-prevention delay (`audioPlaybackDelay`).

- Microphone priming
  - `initializeMicrophone()` uses `getUserMedia` with echo cancellation and noise suppression to prime permissions/devices. Tracks are stopped immediately.

- Readiness gating (first-time and re-starts)
  - `isSystemReady`, `readinessDelay`, `startReadinessDelay()`, `setSystemReady()` mirror the test client’s “getting ready” and listening readiness logic without changing the existing UI.

- Speech accumulation and end-of-speech detection
  - Accumulates multiple final transcripts; after `endOfSpeechThreshold` the combined utterance is processed once (`processAccumulatedSpeech()`), preventing premature turns.

- iOS Safari support
  - `detectIOSSafari()`, `initializeIOSSafariSpeechRecognition()` (HTTPS gating and pre-permission), and `handleIOSSafariSpeechError()` for better reliability on iOS Safari.

- Robust restart/backoff handling
  - `scheduleRestart()` with exponential backoff and a forced `resetSpeechRecognition()` after repeated `aborted` errors.

- Prompt formatting parity
  - Adds explicit “Is Mandatory:” and “Guidelines:” sections in the prompt sent to the LLM.

- Completion and collected info callback
  - When fields complete, we merge into `completedFields` and invoke `onCollectedInfoUpdate(fields)` (optional UI integration).

- Cleanup parity
  - Clears all new timers/states (echo, readiness, accumulation, pause) in `stopListening()` and `endSession()`; leaves existing UI intact.

### Intentional Differences (UI/DOM-specific or optional)
- We did not port DOM-specific bits (structured “Collected Information” box) — the service exposes `onCollectedInfoUpdate(fields)` for React to render as desired.
- We did not port keyboard shortcuts (Ctrl/Cmd+R) or `beforeunload/pagehide` handlers — React unmount already calls `endSession()`.
- Progressive pause/thinking status messages are feature-flagged off by default to keep the existing chat UI behavior.

### Feature Flags and Options
- `enableServiceStatusMessages` (default: false)
  - When true, the service emits lightweight status messages (e.g., “Getting ready…/Listening…/Thinking…”) via `onAddMessage(..., 'status')`.
  - Left off to preserve the previous UI experience where the component manages indicators.

- Pause detection configuration (optional)
  - `configurePauseDetection({ enabled, pauseThreshold, endOfSpeechThreshold, thinkingPauseThreshold, interimPauseThreshold, confidenceThreshold, minSpeechDuration })`
  - Defaults mirror the test client (`endOfSpeechThreshold` defaults to 3000ms).

Example initialization snippet:
```javascript
const service = new WebSocketSessionService({
  agentId,
  backendBaseUrl: 'http://localhost:3030',
  enableServiceStatusMessages: false, // keep previous UI behavior
  onAddMessage: (content, type) => addMessage(content, type),
  onRemoveStatusMessage: () => removeStatusMessage(),
  onCollectedInfoUpdate: (fields) => setCollectedFields(fields),
  // ...other callbacks
});
```

### Expected UX Changes
- Text/audio sync: AI text may render a fraction later (on `audio.oncanplay`) so that it aligns with the spoken audio. This is typically imperceptible and improves coherence.
- End-of-speech gating: We wait up to `endOfSpeechThreshold` before sending the user’s turn to reduce premature cut-offs. This offers a smoother conversation at the cost of a slightly slower turn-taking cadence.

### Testing Checklist
- Start/handshake
  - Session initializes; ringtone plays; `client_ready_request` is sent; `client_ready_response` handled; conversation starts.
- TTS and echo prevention
  - AI audio plays; speech recognition is paused during TTS and resumes after a short delay; no echo occurs.
- Barge-in/interrupts
  - While AI is speaking, begin talking; app sends `interrupt_request`; stale AI responses are ignored if they arrive late.
- Accumulation and end-of-speech
  - Speak multiple short phrases in quick succession; they combine and are processed once after the threshold.
- iOS Safari
  - Over HTTPS, microphone permission prompt appears; recognition works; errors handled gracefully.
- Cleanup
  - End call and close session; ringtone stops; audio stops; timers cleared; no lingering playback or recognition.

### Mapping of Key Methods (Service ↔ Test)
- Turn/interrupt: `getTurnId()`, `interruptDetected()` ↔ identical behavior.
- Audio queue: `queueAudioWithMessage()` + `processAudioQueue()` ↔ parity with paired text+audio and echo prevention.
- Microphone priming: `initializeMicrophone()` ↔ same.
- Readiness gating: `startReadinessDelay()`, `setSystemReady()` ↔ same intent, UI-neutral.
- Accumulation: `processAccumulatedSpeech()`, internal timers ↔ same outcome.
- iOS: `detectIOSSafari()`, `initializeIOSSafariSpeechRecognition()`, `handleIOSSafariSpeechError()` ↔ same.
- Restart/backoff: `scheduleRestart()`, `resetSpeechRecognition()` ↔ same.

### Notable Callbacks for UI Integration
- `onAddMessage(content, type: 'ai'|'user'|'status')`
- `onRemoveStatusMessage()`
- `onCollectedInfoUpdate(fields)`
- `onUpdateConnectionStatus(status, text)`
- `onCallStateChange(isInCall)`
- `onSectionUpdate(section)` / `onIntentUpdate(intent)`
- `onConversationSummary(summary)` (optional)

### Troubleshooting Tips
- Seeing slight delays in AI text?
  - This is due to text/audio sync (render at `oncanplay`) and end-of-speech gating (default 3000ms). It is expected and improves coherence. Lower `endOfSpeechThreshold` for snappier turns if desired.
- Hearing echoed audio or partial transcripts during TTS?
  - Ensure recognition is stopped during TTS (now done automatically) and only restarted via `safeStartListening()`.
- iOS Safari issues?
  - Ensure HTTPS; iOS requires a secure context for speech recognition and microphone access.

### Future Enhancements (Optional)
- Add a small status line for progressive pause feedback (“Still listening…/Final call…”) if we want richer UX.
- Provide a React component to render `completedFields` as a summary card when `onCollectedInfoUpdate` fires.

---
If you have questions about any specific piece of logic or want to toggle behavior (e.g., faster turn-taking), we can adjust the configuration in the service without changing the UI.


