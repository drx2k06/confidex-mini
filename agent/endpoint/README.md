# Real Endpoint Agent (future work)

This directory is an extension point for a production, OS-specific
endpoint agent. It intentionally ships empty in the prototype.

A real agent would:

1. Watch filesystem events (Windows: `ReadDirectoryChangesW` / ETW file
   events; macOS: FSEvents; Linux: inotify/fanotify).
2. Watch USB device attach/detach and mount events.
3. Hash and classify files opened/copied against the CONFIDEX file
   registry (or a local cache of it).
4. POST normalized events to `POST /api/events` on the CONFIDEX API,
   using the same `EventIn` schema the simulator in `agent/simulator`
   already uses.
5. Run only on machines the organization has explicitly enrolled and
   authorized for monitoring, with the agent's presence disclosed to
   the device's user per company policy.

Nothing in this prototype implements stealth, evasion, keylogging,
credential capture, or monitoring beyond the file-transfer/USB/network
metadata described in the master spec. Building those capabilities is
out of scope for CONFIDEX.
