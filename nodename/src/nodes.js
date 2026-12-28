// Nodes of the network, from the analyzer of the country.
import { useEffect, useState } from 'react';
import { metresBetween } from '../landmarks.js';

const lists = new Map();

// Those that were heard in the last days. The analyzer has to allow this page in
// "corsAllowedOrigins", without the list there is only a link to it.
async function load(analyzer) {
  try {
    const answer = await fetch(`${analyzer}/api/nodes?limit=5000`, { signal: AbortSignal.timeout(8000) });
    return answer.ok ? readNodes(await answer.json()) : null;
  } catch {
    return null;
  }
}

// An empty list does not mean that all names are free, more likely that something is wrong.
export function readNodes(answer) {
  const nodes = Array.isArray(answer?.nodes) ? answer.nodes.filter(node => typeof node?.name === 'string') : [];
  return nodes.length ? nodes : null;
}

// Undefined while they are loading, null if there are none to be had.
export function useNodes(analyzer) {
  const [found, setFound] = useState({});
  useEffect(() => {
    if (!analyzer) return;
    if (!lists.has(analyzer)) lists.set(analyzer, load(analyzer));
    lists.get(analyzer).then(nodes => {
      if (!nodes) lists.delete(analyzer); // another try with the next place
      setFound({ analyzer, nodes: nodes ?? null });
    });
  }, [analyzer]);
  if (!analyzer) return null;
  return found.analyzer === analyzer ? found.nodes : undefined;
}

const plain = name => name.trim().toLowerCase();

export const hasNode = (nodes, name) => nodes.some(node => plain(node.name) === plain(name));

export function nearestRepeaters(nodes, point, count = 5) {
  return nodes
    .filter(({ role, name, lat, lon }) => role === 'repeater' && name && Number.isFinite(lat) && Number.isFinite(lon) && (lat || lon))
    .map(({ public_key: key, name, lat, lon }) => ({ key, name, at: { lat, lon }, distance: metresBetween(point, { lat, lon }) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, count);
}
