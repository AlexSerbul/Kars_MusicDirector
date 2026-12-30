# Kars Music Director 0.2.0

Foundry VTT 14. The active GM controls synchronized music from a collapsible folder in Playlists. Native playlists remain available. This release replaces procedural playback with prepared recordings. No recordings are included. Have a prepared library available before updating.

[Foundry manifest](https://github.com/AlexSerbul/Kars_MusicDirector/releases/latest/download/module.json)

1. Enable Music Director. For scene and encounter signals, enable [Kars PF2e Plus 0.1.14 or newer](https://github.com/AlexSerbul/Kars_PF2ePlus/releases/latest/download/module.json).
2. As the active GM, open Configure Settings → Kars · Music Director → Upload Music Folder. Choose a local folder containing library.json and Tracks. Stems are optional. Confirm the size and destination, then upload. Keep the dialog open until it finishes. The directory becomes accessible to users of the server. Only use audio you can share with your table.
3. If the folder is already under Foundry User Data, select its root in Music Library instead. The server picker and upload both set one world library. Changing libraries stops playback. Keep media outside the module folder to preserve it through updates.
4. Open Playlists → Music Director and press Start. Listeners might need to click once to enable browser audio. Use Reduce Music Director downloads on slower connections for synchronized crossfades.
5. Leave Location on Auto to follow recognized public scene navigation labels. The GM can choose a location manually and adjust the automatic mood with offsets. Brief public moments shape the mix. Blind input remains local to the GM.

## Library format

Use UTF-8 library.json with numbered Tracks/1.mp3 and Tracks/2.mp3, continuing in order. Durations are actual seconds. Each recording must be at least 45 seconds. Axes represent energy, tone, danger and tension from 1 to 20. Activities list preferred track IDs for Auto, Exploration, Social, Stealth, Chase, Combat and Ceremony.

~~~json
{
  "schema": 1, "id": "adventure", "version": "1.0.0", "title": "Adventure",
  "tracks": [
    {"id": 1, "title": "Trail", "duration": 120, "axes": [5, 10, 4, 6]},
    {"id": 2, "title": "Ambush", "duration": 160, "axes": [17, 7, 15, 17]}
  ],
  "activities": [[], [1], [1], [], [], [2], []]
}
~~~

Simple libraries crossfade. Instrument transitions require matching analysis and separated layers prepared offline. Selecting a plain MP3 folder without an index does not generate an analysis. The uploader sends indexed files in batches, verifies existing sizes on resume and writes the manifest last. Increment the library version when replacing media. Back up libraries independently of module updates.

