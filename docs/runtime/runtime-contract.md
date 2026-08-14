# Voice Runtime Contract

## Current Runtime

Browser microphone
→ VoiceCallControl
→ WebSocket
→ Express server
→ Gemini Live API
→ WebSocket
→ Browser audio

## Protected Components

- src/components/VoiceCallControl.tsx
- src/utils/audioEngine.ts
- server.ts WebSocket/Gemini Live implementation

## Phase 0 Rule

The existing live voice runtime is a protected subsystem.

Do not change its audio streaming, WebSocket protocol,
Gemini Live session flow, packet handling, or playback
behavior unless the runtime regression checks remain green.

## Known-Good Baseline

Git commit:

a780aaa

Live call verified:

PASS