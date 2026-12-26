import re
import numpy as np
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "been", "being", "but", "by",
    "can", "coming", "could", "did", "do", "does", "for", "from", "had", "has",
    "have", "he", "her", "here", "his", "how", "i", "if", "in", "into", "is",
    "it", "its", "just", "may", "me", "more", "my", "near", "no", "not", "of",
    "on", "or", "our", "out", "over", "please", "should", "sir", "so", "some",
    "such", "than", "that", "the", "their", "them", "then", "there", "these",
    "they", "this", "those", "to", "too", "under", "up", "very", "was", "we",
    "were", "what", "when", "where", "which", "who", "will", "with", "would",
    "you", "your",
}

SYNONYM_PHRASES = [
    (r"\bground\s*floor\b", "floor 0"),
    (r"\bgf\b", "floor 0"),
    (r"\bfirst\s*floor\b", "floor 1"),
    (r"\b1st\s*floor\b", "floor 1"),
    (r"\bsecond\s*floor\b", "floor 2"),
    (r"\b2nd\s*floor\b", "floor 2"),
    (r"\bthird\s*floor\b", "floor 3"),
    (r"\b3rd\s*floor\b", "floor 3"),
    (r"\bfourth\s*floor\b", "floor 4"),
    (r"\b4th\s*floor\b", "floor 4"),
    (r"\bsilver\s*jubilee\s*[-–—]?\s*1\b", "silverjubilee1"),
    (r"\bsj\s*[-–—]?\s*1\b", "silverjubilee1"),
    (r"\bsilver\s*jubilee\s*[-–—]?\s*2\b", "silverjubilee2"),
    (r"\bsj\s*[-–—]?\s*2\b", "silverjubilee2"),
    (r"\badministrative\s+block\b", "admin block"),
    (r"\bmillenium\b", "millennium"),
    (r"\bmech\s+block\b", "mechanical block"),
    (r"\beee\s+block\b", "electrical block"),
    (r"\bnot working\b", "broken"),
    (r"\bnot functioning\b", "broken"),
    (r"\bnon[- ]functional\b", "broken"),
    (r"\bno water coming\b", "no water"),
    (r"\bno drinking water\b", "no water"),
    (r"\bdrinking water tap\b", "water tap"),
    (r"\bwater dispenser\b", "dispenser"),
    (r"\bwater purifier\b", "purifier"),
    (r"\bro purifier\b", "purifier"),
    (r"\buv purifier\b", "purifier"),
]

WORD_SYNONYMS = {
    "faucet": "tap",
    "taps": "tap",
    "nozzle": "tap",
    "spout": "tap",
    "leaking": "leak",
    "leaks": "leak",
    "dripping": "leak",
    "leakage": "leak",
    "broken": "broken",
    "faulty": "broken",
    "damaged": "broken",
    "defective": "broken",
    "dead": "broken",
    "dirty": "dirty",
    "muddy": "dirty",
    "filthy": "dirty",
    "unclean": "dirty",
    "smell": "odor",
    "smelly": "odor",
    "odor": "odor",
    "odour": "odor",
    "stink": "odor",
    "yellow": "discolored",
    "yellowish": "discolored",
    "brown": "discolored",
    "brownish": "discolored",
    "discolored": "discolored",
    "cloudy": "turbid",
    "mud": "muddy",
    "contaminated": "contamination",
    "contaminate": "contamination",
    "slow": "low",
    "weak": "low",
    "trickle": "low",
    "flow": "flow",
    "pressure": "flow",
    "building": "block",
    "wing": "wing",
    "cooler": "cooler",
    "dispenser": "dispenser",
    "purifier": "purifier",
    "ro": "purifier",
}


def normalize_campus_text(text: str) -> str:
    if not text:
        return ""
    s = str(text).lower()
    for pattern, repl in SYNONYM_PHRASES:
        s = re.sub(pattern, repl, s)
    s = re.sub(r"[^a-z0-9\s]", " ", s)
    tokens = []
    for raw in s.split():
        if raw in STOPWORDS:
            continue
        if len(raw) < 2 and not raw.isdigit() and raw not in {"a", "b", "c", "d"}:
            continue
        w = WORD_SYNONYMS.get(raw, raw)
        if len(w) > 4:
            if w.endswith("ing"):
                w = w[:-3]
            elif w.endswith("ies"):
                w = w[:-3] + "y"
            elif w.endswith("ed"):
                w = w[:-2]
            elif w.endswith("es"):
                w = w[:-2]
            elif w.endswith("s") and not w.endswith("ss"):
                w = w[:-1]
        tokens.append(WORD_SYNONYMS.get(w, w))
    return " ".join(tokens)


def normalize_location(loc: str) -> set:
    if not loc:
        return set()
    s = str(loc).lower()
    for pattern, repl in SYNONYM_PHRASES:
        s = re.sub(pattern, repl, s)
    s = re.sub(r"[^a-z0-9\s]", " ", s)
    return {t for t in s.split() if t and t not in STOPWORDS}


def location_similarity(loc_a: str, loc_b: str) -> float:
    toks_a = normalize_location(loc_a)
    toks_b = normalize_location(loc_b)
    if not toks_a or not toks_b:
        return 0.0

    nums_a = {t for t in toks_a if t.isdigit()}
    nums_b = {t for t in toks_b if t.isdigit()}
    if nums_a and nums_b and not (nums_a & nums_b):
        return 0.05

    building_keys = {"admin", "silverjubilee1", "silverjubilee2", "millennium", "mechanical", "civil", "electrical"}
    bkeys_a = toks_a & building_keys
    bkeys_b = toks_b & building_keys
    if bkeys_a and bkeys_b and not (bkeys_a & bkeys_b):
        return 0.06

    inter = len(toks_a & toks_b)
    union = len(toks_a | toks_b)
    return inter / union if union else 0.0


def compose_location_text(item: dict) -> str:
    parts = [
        str(item.get("building", "") or ""),
        str(item.get("floor", "") or ""),
        str(item.get("waterStationCode", "") or ""),
        str(item.get("location", "") or ""),
    ]
    return " ".join(p.strip() for p in parts if p and p.strip())


def find_similar_complaints(incoming: dict, candidates: list, threshold: float = 0.50, top_k: int = 3):
    if not candidates:
        return []

    inc_issue = normalize_campus_text(
        f"{incoming.get('title', '')} {incoming.get('title', '')} {incoming.get('description', '')}"
    )
    if not inc_issue:
        return []

    cand_issues = [
        normalize_campus_text(
            f"{c.get('title', '')} {c.get('title', '')} {c.get('description', '')}"
        )
        for c in candidates
    ]

    corpus = [inc_issue] + cand_issues

    word_vec = TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, min_df=1)
    word_matrix = word_vec.fit_transform(corpus)
    word_sims = cosine_similarity(word_matrix[0:1], word_matrix[1:])[0]

    char_vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True, min_df=1)
    char_matrix = char_vec.fit_transform(corpus)
    char_sims = cosine_similarity(char_matrix[0:1], char_matrix[1:])[0]

    lsa_sims = np.zeros(len(candidates))
    if word_matrix.shape[0] >= 4 and word_matrix.shape[1] >= 4:
        n_comp = min(20, word_matrix.shape[0] - 1, word_matrix.shape[1] - 1)
        if n_comp >= 2:
            svd = TruncatedSVD(n_components=n_comp, random_state=42)
            lsa_matrix = svd.fit_transform(word_matrix)
            lsa_sims = cosine_similarity(lsa_matrix[0:1], lsa_matrix[1:])[0]

    inc_loc = compose_location_text(incoming)
    inc_full_loc = f"{inc_loc} {incoming.get('title', '')} {incoming.get('description', '')}"
    inc_cat = str(incoming.get("category", "")).strip().lower()
    inc_sub = str(incoming.get("subcategory", "")).strip().lower()
    inc_station = str(incoming.get("waterStationCode", "")).strip().upper()
    inc_floor = str(incoming.get("floor", "")).strip().lower()
    inc_bld = normalize_location(str(incoming.get("building", "")))

    matches = []
    for idx, cand in enumerate(candidates):
        cand_bld = normalize_location(str(cand.get("building", "")))
        if inc_bld and cand_bld and inc_bld != cand_bld:
            continue
        w_sim = float(word_sims[idx])
        c_sim = float(char_sims[idx])
        l_sim = float(lsa_sims[idx]) if len(lsa_sims) > idx else 0.0

        text_sim = 0.55 * w_sim + 0.25 * c_sim + 0.20 * max(0.0, l_sim)

        cand_loc = compose_location_text(cand)
        cand_full_loc = f"{cand_loc} {cand.get('title', '')} {cand.get('description', '')}"
        loc_sim = max(
            location_similarity(inc_loc, cand_loc),
            0.88 * location_similarity(inc_full_loc, cand_full_loc),
        )

        # Exact registered station match boosts spatial certainty
        cand_station = str(cand.get("waterStationCode", "")).strip().upper()
        if inc_station and cand_station:
            if inc_station == cand_station:
                loc_sim = max(loc_sim, 0.95)
            else:
                loc_sim = min(loc_sim, 0.25)

        # Floor consistency check when both floors are explicitly specified
        cand_floor = str(cand.get("floor", "")).strip().lower()
        if inc_floor and cand_floor and normalize_location(inc_floor) != normalize_location(cand_floor):
            loc_sim = min(loc_sim, 0.25)

        same_cat = bool(inc_cat) and inc_cat == str(cand.get("category", "")).strip().lower()
        same_sub = bool(inc_sub) and inc_sub == str(cand.get("subcategory", "")).strip().lower()

        tax_score = 0.0
        if same_cat and same_sub:
            tax_score = 1.0
        elif same_cat:
            tax_score = 0.65

        if text_sim < 0.22:
            continue
        if loc_sim < 0.15 and text_sim < 0.78:
            continue

        composite = round(0.60 * text_sim + 0.26 * loc_sim + 0.14 * tax_score, 3)

        if composite >= threshold:
            display_loc = cand.get("location") or compose_location_text(cand)
            matches.append(
                {
                    "_id": cand.get("_id"),
                    "complaintId": cand.get("complaintId"),
                    "title": cand.get("title"),
                    "status": cand.get("status"),
                    "location": display_loc,
                    "building": cand.get("building", ""),
                    "floor": cand.get("floor", ""),
                    "waterStationCode": cand_station,
                    "category": cand.get("category"),
                    "subcategory": cand.get("subcategory", ""),
                    "createdAt": cand.get("createdAt"),
                    "supportingCount": cand.get("supportingCount", 1),
                    "similarityScore": composite,
                    "similarityPercent": round(composite * 100),
                    "breakdown": {
                        "textSimilarity": round(text_sim, 3),
                        "locationSimilarity": round(loc_sim, 3),
                        "sameCategory": same_cat,
                        "sameSubcategory": same_sub,
                    },
                }
            )

    matches.sort(key=lambda m: m["similarityScore"], reverse=True)
    return matches[:top_k]
