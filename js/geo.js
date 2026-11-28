// Geography helpers: distances and capacity-limited regional allocation of clubs to divisions.

export function dist(aLat, aLon, bLat, bLon) {
  const x = (aLon - bLon) * Math.cos(((aLat + bLat) / 2) * Math.PI / 180);
  const y = aLat - bLat;
  return Math.sqrt(x * x + y * y) * 111; // km, approximate
}

// Place clubs "in the most geographically appropriate division", as the FA does.
// Divisions may run a little over or under their usual size (between minCap and maxCap clubs),
// as real regional divisions do. Clubs start in their nearest division. When one is too full or
// too empty, clubs shift along a chain of neighbouring divisions (a club from the edge of each
// division moves one division over), choosing the chain that adds the least travel.
export function allocate(clubs, slots, capacity, minCap = capacity, maxCap = capacity) {
  const n = slots.length, N = clubs.length;
  const dc = clubs.map(c => slots.map(s => dist(c.lat, c.lon, s.lat, s.lon)));
  const at = clubs.map((_, i) => dc[i].indexOf(Math.min(...dc[i])));
  const count = Array(n).fill(0);
  at.forEach(s => count[s]++);
  // Travel matters most: a club's cost in a division is its average distance to that division's clubs.
  const D = clubs.map(a => clubs.map(b => dist(a.lat, a.lon, b.lat, b.lon)));
  const sum = clubs.map(() => Array(n).fill(0));
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (i !== j) sum[i][at[j]] += D[i][j];
  const avg = (i, s) => {
    const m = count[s] - (at[i] === s ? 1 : 0);
    return m > 0 ? sum[i][s] / m : dc[i][s] * 1.3;
  };
  function move(k, to) {
    const from = at[k];
    for (let i = 0; i < N; i++) { if (i === k) continue; sum[i][from] -= D[i][k]; sum[i][to] += D[i][k]; }
    at[k] = to; count[from]--; count[to]++;
  }
  function edges() {
    const cost = Array.from({ length: n }, () => Array(n).fill(Infinity));
    const who = Array.from({ length: n }, () => Array(n).fill(-1));
    for (let i = 0; i < N; i++) {
      const a = at[i], here = avg(i, a);
      for (let b = 0; b < n; b++) {
        if (b === a) continue;
        const c = avg(i, b) - here;
        if (c < cost[a][b]) { cost[a][b] = c; who[a][b] = i; }
      }
    }
    return { cost, who };
  }
  // Cheapest chain of up to four single moves from one of `sources` into `sink`.
  function shift(sources, sink) {
    const { cost, who } = edges();
    const L = Math.min(4, n - 1);
    const best = [Array(n).fill(Infinity)], next = [Array(n).fill(-1)];
    best[0][sink] = 0;
    for (let k = 1; k <= L; k++) {
      best[k] = Array(n).fill(Infinity); next[k] = Array(n).fill(-1);
      for (let v = 0; v < n; v++) for (let w = 0; w < n; w++) {
        if (v === w || best[k - 1][w] === Infinity || cost[v][w] === Infinity) continue;
        const c = cost[v][w] + best[k - 1][w];
        if (c < best[k][v]) { best[k][v] = c; next[k][v] = w; }
      }
    }
    let pick = null, bc = Infinity;
    for (const v of sources) for (let k = 1; k <= L; k++) {
      if (v === sink || best[k][v] >= bc) continue;
      // The chain must visit each division once.
      const path = [v];
      for (let j = k, cur = v; j > 0; j--) { cur = next[j][cur]; path.push(cur); }
      if (new Set(path).size !== path.length) continue;
      bc = best[k][v]; pick = path;
    }
    if (!pick) return false;
    const moves = [];
    for (let j = 0; j < pick.length - 1; j++) moves.push([who[pick[j]][pick[j + 1]], pick[j + 1]]);
    for (const [i, to] of moves) move(i, to);
    return true;
  }
  // Too full: push a club out along the cheapest chain to any division with room.
  for (let guard = 0; guard < 3000; guard++) {
    const over = count.findIndex((c, s) => c > maxCap[s]);
    if (over < 0) break;
    let done = false;
    // shift() searches from sources to a sink; try each division with room and keep the cheapest.
    const { cost } = edges();
    const rooms = [];
    for (let r = 0; r < n; r++) if (count[r] < maxCap[r]) rooms.push(r);
    rooms.sort((x, y) => cost[over][x] - cost[over][y]);
    for (const r of rooms.slice(0, 3)) { if (shift([over], r)) { done = true; break; } }
    if (!done) break;
  }
  // Too empty: pull a club in along the cheapest chain from any division that can spare one.
  for (let guard = 0; guard < 3000; guard++) {
    const under = count.findIndex((c, s) => c < minCap[s]);
    if (under < 0) break;
    const donors = [];
    for (let s = 0; s < n; s++) if (count[s] > minCap[s]) donors.push(s);
    if (!shift(donors, under)) break;
  }
  const result = new Map();
  clubs.forEach((c, i) => result.set(c.id, at[i]));
  return result;
}
