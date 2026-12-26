# Kars · Music Director

**Foundry VTT 14 · 0.1.1**

Music Director writes a shared instrumental score as you play. Each browser plays the same notes from a small bank of original samples. No external music service is needed.

## Install

In Foundry Setup, open **Add-on Modules → Install Module**. Paste this address into **Manifest URL** and click **Install**.

```text
https://raw.githubusercontent.com/AlexSerbul/Kars_MusicDirector/main/module.json
```

Enable **Kars · Music Director** in the world's **Manage Modules** dialog. Try a test world first. Music Director replaces the native playlist list in the Playlists tab while enabled. It preserves playlist data and the global audio controls. Stop any existing playlist music to avoid overlapping audio. Disabling the module restores the native list.

## Listen together

Only the connected active GM has controls. Other listeners see a read-only status display. Browsers join a running score on the table clock when the world opens. If browser autoplay is blocked, click anywhere in Foundry to unlock local audio. Foundry’s global mute and playlist volume remain in effect.

Start and Stop fade across the table over 3.5 seconds. Start during a fade-out continues the same piece. Quiet eases the arrangement toward a solo over 12 seconds and gradually lowers the level. Press Quiet again to restore the arrangement and volume.

The HUD shows the current musical setting, mood, intensity, tension and parts. These are musical choices. The director chooses a starting profile for each piece and does not read location or creature data.

## Optional PF2ePlus integration

Standalone play works without PF2ePlus. With [Kars PF2ePlus](https://github.com/AlexSerbul/Kars_PF2ePlus) 0.1.10, eligible public rolls add accents. Three in 12 seconds can build suspense. Automatic combat transitions and blind-roll responses require PF2ePlus 0.1.11 or a compatible extended event API.

When the extension is present, blind rolls can influence the strength of a later public accent for 30 seconds. They do not trigger an immediate shared update. Musical changes can indirectly suggest activity. The shared setting contains playback parameters, with no roll results or participant identities.

## Test notes

Instrument balance and phrase transitions are still being tuned. The HUD should report **Samples** after playback starts. If the bank cannot load, synthesis provides backup audio. Browser timing tests used simulated clients. Separate computers, physical speaker latency and live-world behavior still need testing.

For [feedback](https://github.com/AlexSerbul/Kars_MusicDirector/issues), please include the Foundry and browser versions, module versions, and when the issue occurred. Leave out private world and roll data.
