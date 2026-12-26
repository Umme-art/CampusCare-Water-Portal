/**
 * TF-IDF + Cosine Similarity Duplicate Complaint Detector
 *
 * Compares an incoming complaint against existing non-rejected, non-merged complaints
 * using title, description, category, and building/location signals.
 */

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'being', 'but', 'by',
  'can', 'could', 'did', 'do', 'does', 'for', 'from', 'had', 'has', 'have',
  'he', 'her', 'here', 'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it',
  'its', 'just', 'may', 'me', 'more', 'my', 'near', 'no', 'not', 'of', 'on',
  'or', 'our', 'out', 'over', 'please', 'should', 'sir', 'so', 'some', 'such',
  'than', 'that', 'the', 'their', 'them', 'then', 'there', 'these', 'they',
  'this', 'those', 'to', 'too', 'under', 'up', 'very', 'was', 'we', 'were',
  'what', 'when', 'where', 'which', 'who', 'will', 'with', 'would', 'you', 'your',
]);

const SYNONYM_MAP = {
  water: 'water',
  tap: 'tap',
  taps: 'tap',
  faucet: 'tap',
  nozzle: 'tap',
  spout: 'tap',
  dispenser: 'dispenser',
  cooler: 'cooler',
  fountain: 'cooler',
  purifier: 'purifier',
  ro: 'purifier',
  uv: 'purifier',
  dripping: 'leak',
  leaking: 'leak',
  leakage: 'leak',
  leaks: 'leak',
  leak: 'leak',
  broken: 'broken',
  damaged: 'broken',
  faulty: 'broken',
  defective: 'broken',
  nonfunctional: 'broken',
  dirty: 'dirty',
  muddy: 'dirty',
  unclean: 'dirty',
  smell: 'odor',
  smelly: 'odor',
  odor: 'odor',
  odour: 'odor',
  yellow: 'discolored',
  yellowish: 'discolored',
  brown: 'discolored',
  discolored: 'discolored',
  contaminated: 'contamination',
  floor: 'floor',
  gf: 'ground',
  corridor: 'corridor',
  hallway: 'corridor',
  hostel: 'hostel',
  block: 'block',
  building: 'block',
  library: 'library',
  station: 'station',
};

function stemToken(token) {
  let w = token.toLowerCase();
  if (SYNONYM_MAP[w]) return SYNONYM_MAP[w];

  if (w.length > 4) {
    if (w.endsWith('ing')) w = w.slice(0, -3);
    else if (w.endsWith('ies')) w = `${w.slice(0, -3)}y`;
    else if (w.endsWith('ed')) w = w.slice(0, -2);
    else if (w.endsWith('es')) w = w.slice(0, -2);
    else if (w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  }
  return SYNONYM_MAP[w] || w;
}

function tokenize(text) {
  if (!text) return [];
  const cleaned = String(text)
    .toLowerCase()
    .replace(/\b([a-d])\s+block\b/g, 'block $1')
    .replace(/\bfirst\s+block\b/g, 'block a')
    .replace(/\bsecond\s+block\b/g, 'block b')
    .replace(/[^a-z0-9\s]/g, ' ');
  const raw = cleaned.split(/\s+/).filter(Boolean);
  const tokens = [];
  for (const word of raw) {
    if (word.length < 2 && !/^\d+$/.test(word) && !/^[a-d]$/.test(word)) continue;
    if (STOPWORDS.has(word)) continue;
    tokens.push(stemToken(word));
  }
  return tokens;
}

function computeTfIdfVectors(docTokensList) {
  const numDocs = docTokensList.length;
  const df = new Map();

  for (const tokens of docTokensList) {
    const unique = new Set(tokens);
    for (const term of unique) {
      df.set(term, (df.get(term) || 0) + 1);
    }
  }

  return docTokensList.map((tokens) => {
    const tf = new Map();
    for (const term of tokens) {
      tf.set(term, (tf.get(term) || 0) + 1);
    }

    const vec = new Map();
    const len = tokens.length || 1;
    for (const [term, count] of tf.entries()) {
      const idf = Math.log((numDocs + 1) / ((df.get(term) || 0) + 1)) + 1;
      vec.set(term, (count / len) * idf);
    }
    return vec;
  });
}

function cosineSimilarity(vecA, vecB) {
  if (!vecA.size || !vecB.size) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const [term, valA] of vecA.entries()) {
    normA += valA * valA;
    const valB = vecB.get(term);
    if (valB !== undefined) {
      dot += valA * valB;
    }
  }
  for (const valB of vecB.values()) {
    normB += valB * valB;
  }

  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function jaccardLocationSimilarity(locA, locB) {
  const tokensA = new Set(tokenize(locA));
  const tokensB = new Set(tokenize(locB));
  if (!tokensA.size || !tokensB.size) return 0;

  // Check if explicit room/floor numbers conflict (e.g., 204 vs 101 or 2nd vs 3rd)
  const numsA = [...tokensA].filter((t) => /^\d+$/.test(t));
  const numsB = [...tokensB].filter((t) => /^\d+$/.test(t));
  if (numsA.length > 0 && numsB.length > 0) {
    const numOverlap = numsA.some((n) => numsB.includes(n));
    if (!numOverlap) return 0.05;
  }

  let intersection = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) intersection += 1;
  }
  const union = tokensA.size + tokensB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Evaluates incoming complaint against existing candidates and returns the strongest duplicate match
 * if its overall similarity meets or exceeds `threshold`.
 */
function findBestDuplicateMatch(incoming, candidates, threshold = 0.55) {
  if (!candidates || candidates.length === 0) return null;

  const buildIssueTokens = (item) => {
    const titleTokens = tokenize(item.title);
    const descTokens = tokenize(item.description);
    // Give title terms higher weight alongside full description context
    return [...titleTokens, ...titleTokens, ...descTokens];
  };

  const incomingTokens = buildIssueTokens(incoming);
  const candidateTokens = candidates.map(buildIssueTokens);

  const vectors = computeTfIdfVectors([incomingTokens, ...candidateTokens]);
  const incomingVec = vectors[0];

  const composeLoc = (item) =>
    [item.building, item.floor, item.waterStationCode, item.location]
      .filter(Boolean)
      .join(' ')
      .trim();

  const incLocFull = `${composeLoc(incoming)} ${incoming.title || ''} ${incoming.description || ''}`;
  const incBuilding = String(incoming.building || '').trim().toLowerCase();
  let bestMatch = null;

  for (let i = 0; i < candidates.length; i += 1) {
    const cand = candidates[i];
    const candBuilding = String(cand.building || '').trim().toLowerCase();
    if (incBuilding && candBuilding && incBuilding !== candBuilding) {
      continue;
    }
    const candVec = vectors[i + 1];

    const textSimilarity = cosineSimilarity(incomingVec, candVec);
    const candLocFull = `${composeLoc(cand)} ${cand.title || ''} ${cand.description || ''}`;
    let locationSimilarity = Math.max(
      jaccardLocationSimilarity(composeLoc(incoming), composeLoc(cand)),
      0.85 * jaccardLocationSimilarity(incLocFull, candLocFull)
    );
    if (
      incoming.waterStationCode &&
      cand.waterStationCode &&
      incoming.waterStationCode.toUpperCase() === cand.waterStationCode.toUpperCase()
    ) {
      locationSimilarity = Math.max(locationSimilarity, 0.95);
    }

    const sameCategory =
      String(incoming.category).trim().toLowerCase() ===
      String(cand.category).trim().toLowerCase();
    const sameSubcategory =
      Boolean(incoming.subcategory) &&
      String(incoming.subcategory).trim().toLowerCase() ===
        String(cand.subcategory || '').trim().toLowerCase();
    const categoryScore = sameCategory && sameSubcategory ? 1.0 : sameCategory ? 0.65 : 0.0;

    // Guard 1: Issue text itself must genuinely match (prevents false flags just from same building + category)
    if (textSimilarity < 0.26) continue;

    // Guard 2: Different buildings/rooms with similar generic titles shouldn't collide
    if (locationSimilarity < 0.15 && textSimilarity < 0.78) continue;

    // Weighted composite similarity score across title/description, location, and category
    const compositeScore = Number(
      (0.60 * textSimilarity + 0.26 * locationSimilarity + 0.14 * categoryScore).toFixed(3)
    );

    if (compositeScore >= threshold) {
      if (!bestMatch || compositeScore > bestMatch.similarityScore) {
        bestMatch = {
          complaint: cand,
          similarityScore: compositeScore,
          breakdown: {
            textSimilarity: Number(textSimilarity.toFixed(3)),
            locationSimilarity: Number(locationSimilarity.toFixed(3)),
            sameCategory,
          },
        };
      }
    }
  }

  return bestMatch;
}

module.exports = {
  tokenize,
  cosineSimilarity,
  jaccardLocationSimilarity,
  findBestDuplicateMatch,
};
