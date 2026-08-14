# Golden Call

## Purpose

This is the manual end-to-end regression test for the protected
voice runtime.

## Test Flow

Browser microphone
→ AudioEngine
→ WebSocket
→ Express server
→ Gemini Live
→ WebSocket
→ Browser audio

## Verified Behaviors

- User speech reaches the agent
- Agent audio returns to the browser
- Agent responds normally
- User can interrupt the agent while it is speaking
- Call can end normally

## Result

PASS

## Baseline Commit

d51570b

## Rule

Any future change to the protected voice runtime must preserve
this behavior before the change can be considered safe.