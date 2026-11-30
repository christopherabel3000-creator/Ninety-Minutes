// The rating scale. Ratings of 70 and above are as they always were; below 70 the scale is stretched by a fifth,
// so the weakest leagues in the world (Andorra's second level, San Marino, Gibraltar) sit at about 15 to 25
// instead of 25 to 35, while the top leagues and the best players are untouched.
export const PIVOT = 70;
export const STRETCH = 1.2;
export const rescale = x => (x >= PIVOT ? x : PIVOT - (PIVOT - x) * STRETCH);

// League configs carry the target rating of each level (quality) and how far its clubs spread around it.
export function rescaleTier(t) {
  if (!t || t.quality === undefined || t._scaled) return;
  if (t.quality < PIVOT && t.spread !== undefined) t.spread = Math.round(t.spread * STRETCH * 10) / 10;
  t.quality = Math.round(rescale(t.quality) * 10) / 10;
  Object.defineProperty(t, '_scaled', { value: true });
}
