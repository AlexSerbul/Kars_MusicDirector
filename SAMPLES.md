# Instrument recordings

The module reads one same-origin Ogg Vorbis bank. It contains 341 distinct audio slices shared across 358 mappings for 37 instrument and articulation roles. Shared mappings use one decoded buffer per slice. The browser contacts no external library.

## Sources

- [Versilian Studios Chamber Orchestra 2 Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/52ceb8232052f43e60090dbdccc6eff7d0252ac2) under [CC0 1.0 Universal](https://github.com/sgossner/VSCO-2-CE/blob/52ceb8232052f43e60090dbdccc6eff7d0252ac2/LICENSE). Flute, oboe, clarinet, bassoon, horn, trumpet, tenor trombone, tuba, solo contrabass, cello and viola sections, solo violin, tremolo violin and cello sections, timpani, bass and tenor drum hits, two snare strikes, a cymbal crash and four large drum hits played with sticks and mallets. The bank includes open and muted horn, violin section sustains and pizzicato, and separate short attacks for horn, clarinet, trumpet, tenor trombone, tuba and violin section. Short strokes, pizzicato and longer bowed sounds use separate selections.
- [Versilian Community Sample Library](https://github.com/sgossner/VCSL/tree/7f9e4b50cf48d03092cbcb8091c77bc67cd81409) under [CC0 1.0 Universal](https://github.com/sgossner/VCSL/blob/7f9e4b50cf48d03092cbcb8091c77bc67cd81409/LICENSE). Baroque alto and bass recorders, folk harp, strumstick, plucked psaltery, Italian harpsichord and Renaissance organ. The internal spinet role plays the Italian harpsichord.
- The remaining pipe, lute, drum, rim, oud and reed sounds use individual cuts from original project recordings. The CC0 notices above cover the upstream libraries. No full performances or external soundtrack excerpts are included.

## Processing

The bank uses mono audio at 24 kHz with trimmed starts, level matching, measured pitch references, short edge fades and sustain loops where needed. Plucked one-shots retain their recorded decay. Drum anchors 30 and 36 select tenor and bass hits. The arrangement chooses muted horn by register for the whole lead phrase. Short horn, trumpet and clarinet attacks require a nearby recording. Longer notes use sustains. A shared time and pitch choose between comparable attacks. Replacing the bank requires regenerating the slice table and filename in bank.mjs together.
