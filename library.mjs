// Only the three generic, public pilot cues. No scene or encounter assignments.
export const library = Object.freeze({
  Town: ['89cfd91b4649e1d3a274fb19.ogg','d7f04b8e67279ac181cd90e5.ogg'],
  Suspense: ['17effa798eee0622eb3da01d.ogg','6b3a3abd0bc9d15a04464ef0.ogg'],
  Battle: ['2470b81b1b80c017c870c043.ogg','2c8b7f104d820d7750d24b6b.ogg']
})
export const pairs = Object.values(library)
export const pair = file => pairs.find(([base]) => base === file)
export const isPublic = file => pairs.some(files => files.includes(file))
