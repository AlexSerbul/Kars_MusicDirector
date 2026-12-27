# Kars · Music Director

**Foundry VTT 14 · 0.1.4**

Music Director writes a shared instrumental score as you play. Each browser plays the same notes from a [shared instrument bank](SAMPLES.md). No external music service is needed.

## Install

In Foundry Setup, open **Add-on Modules → Install Module**. Paste this address into **Manifest URL** and click **Install**.

```text
https://raw.githubusercontent.com/AlexSerbul/Kars_MusicDirector/main/module.json
```

Enable **Kars · Music Director** in the world's **Manage Modules** dialog. Try a test world first. Music Director replaces the native playlist list in the Playlists tab while enabled. It preserves playlist data and the global audio controls. Stop any existing playlist music to avoid overlapping audio. Disabling the module restores the native list.

## Listen together

Only the connected active GM has controls. Other listeners see a read-only status display. Browsers join a running score on the table clock when the world opens. If browser autoplay is blocked, click anywhere in Foundry to unlock local audio. Foundry’s global mute and playlist volume remain in effect.

Start and Stop fade across the table over 3.5 seconds. Start during a fade-out continues the same piece. Quiet eases the arrangement toward a solo over 12 seconds and gradually lowers the level. Press Quiet again to restore the arrangement and volume. After ten minutes of inactive exploration the score rests on a solo. Releasing Quiet restarts that timer. Each phrase can use a different number of parts.

## Choose a theme

In **Playlists → Music Director**, the active GM can select **Location**, **Mood preset** and **Activity** independently, before pressing Start or during playback. These choices are shared musical descriptions visible to listeners. Pick a location that is safe to reveal.

- **Location** selects the instruments and musical setting. Choose Riverside, Moonwood, High pass, Dance hall, Old chapel, Caravan road, Sunken halls, Winter court, Harbor, Tavern, Market, Wilderness or Dungeon. Auto uses the piece’s original setting. The module does not inspect scene or creature data.
- **Activity** changes phrasing and instrumentation for exploration, social scenes, stealth, chases, combat and ceremonies.
- **Auto** is the hollow point. Drag toward the adjustment you want. The arrow shows the offset, and the filled **Playing** point follows gradually. The map covers Energy from 1 (still) to 20 (frenzy) and Tone from 1 (despair) to 20 (joy). Arrow keys adjust the offset by one step.
- **Danger** and **Tension** use signed sliders. Zero follows Auto. A positive value adds to the automatic value, and a negative one subtracts. All four offsets stay in effect when combat starts, changes or ends. Each live value stays within 1–20. If an offset exceeds an edge, its full value still applies when Auto moves back.
- **Mood preset** sets the four offsets relative to the current location at rest. **Center** or Home clears the two map offsets. **Reset** clears all four. Manual changes ease over 2.4–8 seconds according to distance. The arrangement adapts at bar boundaries, with larger tempo changes spread over several bars.
- **Events on** lets eligible events adjust the automatic mix. **Events off** retains your manual adjustments over the resting score. Quiet applies to the combined score. Pressing Start while Stop is still being saved queues a restart. It reverses the fade if the score is still active when the update lands.

Update all clients together and reload the world before testing. The expanded sample bank downloads once per fresh browser cache. Existing published scores may sound different after the update.

## Optional PF2ePlus integration

Standalone play works without PF2ePlus. With [Kars PF2ePlus](https://github.com/AlexSerbul/Kars_PF2ePlus) 0.1.10, eligible public rolls add accents. Three in 12 seconds can build suspense. Automatic combat transitions and blind-roll responses require PF2ePlus 0.1.11 or a compatible extended event API.

PF2ePlus 0.1.12 adds a current difficulty reading for eligible public encounters, including when starting playback mid-fight. Participant changes such as reinforcements and defeats can change the music. A public unrated encounter uses a generic combat response. Mixed or hidden rosters suppress difficulty, and a cleared reading restores the baseline without implying a victory. The 0.1.11 bridge provides only new public start and end transitions. The shared timeline uses musical values and never includes actor names, HP, XP or tier labels. Listeners can still infer relative difficulty from the music and displayed changes.

With the optional PF2ePlus moment extension, a substantial public hit, healing, a visible critical check or a public recovery check adds a short musical accent. The automatic point shifts for up to 8.5 seconds, then returns to the underlying encounter. Your offsets remain in place. A recovery check builds tension without announcing a result. Critical checks share one accent with their roll. Older versions keep the events they support.

When the extension is present, blind rolls can influence the strength of a later public accent for 30 seconds. They do not trigger an immediate shared update. Musical changes can indirectly suggest activity. The shared setting contains playback parameters, with no roll results or participant identities.

## Test notes

Instrument balance and phrase transitions are still being tuned. The HUD should report **Samples** after playback starts. If the bank cannot load, synthesis provides backup audio. Browser timing tests used simulated clients. Separate computers, physical speaker latency and live-world behavior still need testing.

For [feedback](https://github.com/AlexSerbul/Kars_MusicDirector/issues), please include the Foundry and browser versions, module versions, and when the issue occurred. Leave out private world and roll data.
