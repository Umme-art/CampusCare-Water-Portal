import json
import os
from datetime import datetime, timezone

import joblib
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATASET_PATH = os.path.join(BASE_DIR, "dataset", "complaints.csv")
MODELS_DIR = os.path.join(BASE_DIR, "models")
CATEGORY_MODEL_PATH = os.path.join(MODELS_DIR, "category_model.joblib")
SUBCATEGORY_MODEL_PATH = os.path.join(MODELS_DIR, "subcategory_model.joblib")
PRIORITY_MODEL_PATH = os.path.join(MODELS_DIR, "priority_model.joblib")
META_PATH = os.path.join(MODELS_DIR, "model_meta.json")

WATER_CATEGORY_MAP = {
    "Water Availability": [
        "No drinking water available",
        "Water dispenser empty",
        "Interrupted water supply",
        "Insufficient water supply",
    ],
    "Water Quality": [
        "Dirty or muddy water",
        "Unpleasant smell",
        "Unusual taste",
        "Discolored water",
        "Suspected contamination",
    ],
    "Tap and Dispenser Problems": [
        "Broken water tap",
        "Water leakage",
        "Dispenser not working",
        "Low water flow",
        "Damaged water cooler",
    ],
    "Water Purification Issues": [
        "Purifier not working",
        "Filter replacement required",
        "Purification system malfunction",
        "Maintenance overdue",
    ],
    "Cleanliness and Hygiene": [
        "Dirty water tank",
        "Unclean drinking area",
        "Dirty dispenser",
        "Waste accumulation near water station",
    ],
}

SUPPORTED_CATEGORIES = list(WATER_CATEGORY_MAP.keys())
SUPPORTED_SUBCATEGORIES = [s for subs in WATER_CATEGORY_MAP.values() for s in subs]
SUPPORTED_PRIORITIES = ["Low", "Medium", "High", "Urgent"]


def build_text_series(df: pd.DataFrame) -> pd.Series:
    titles = df["title"].fillna("").astype(str).str.strip()
    descs = df["description"].fillna("").astype(str).str.strip()
    return titles + " " + titles + " " + descs


def build_pipeline(C_value: float = 3.5) -> Pipeline:
    return Pipeline(
        [
            (
                "tfidf",
                TfidfVectorizer(
                    lowercase=True,
                    stop_words="english",
                    ngram_range=(1, 2),
                    sublinear_tf=True,
                    min_df=1,
                    max_features=10000,
                ),
            ),
            (
                "clf",
                LogisticRegression(
                    max_iter=2000,
                    C=C_value,
                    class_weight="balanced",
                    random_state=42,
                ),
            ),
        ]
    )


def explain_prediction(pipeline: Pipeline, text: str, predicted_label: str, kind: str = "category"):
    vectorizer = pipeline.named_steps["tfidf"]
    clf = pipeline.named_steps["clf"]
    vec = vectorizer.transform([text])
    feature_names = vectorizer.get_feature_names_out()
    classes = list(clf.classes_)

    if predicted_label not in classes or vec.nnz == 0:
        return [], f"Predicted {predicted_label} based on overall text similarity."

    class_idx = classes.index(predicted_label)
    if clf.coef_.shape[0] == 1:
        weights = clf.coef_[0] if class_idx == 1 else -clf.coef_[0]
    else:
        weights = clf.coef_[class_idx]

    indices = vec.nonzero()[1]
    scored = []
    for idx in indices:
        contrib = float(vec[0, idx] * weights[idx])
        if contrib > 0:
            scored.append((feature_names[idx], contrib))

    scored.sort(key=lambda x: x[1], reverse=True)
    top_terms = [t for t, _ in scored[:4]]

    if top_terms:
        terms_str = ", ".join(f'"{t}"' for t in top_terms)
        if kind == "category":
            explanation = f"Classified under {predicted_label} due to key drinking-water terms: {terms_str}."
        elif kind == "subcategory":
            explanation = f"Matched specific issue '{predicted_label}' from terms: {terms_str}."
        else:
            explanation = f"Suggested {predicted_label} priority based on urgency indicators: {terms_str}."
    else:
        explanation = f"Predicted {predicted_label} based on closest pattern in labelled drinking-water records."

    return top_terms, explanation


def train_and_save(extra_verified_records=None):
    os.makedirs(MODELS_DIR, exist_ok=True)
    df = pd.read_csv(DATASET_PATH)
    df = df.dropna(subset=["title", "description", "category", "subcategory", "priority"]).copy()

    # Build dynamic category->subcategory lookup from dataset + defaults
    cat_sub_map = {k: list(v) for k, v in WATER_CATEGORY_MAP.items()}
    verified_count = 0

    if extra_verified_records:
        valid_extra = []
        for rec in extra_verified_records:
            cat = str(rec.get("category", "")).strip()
            sub = str(rec.get("subcategory", "")).strip()
            pri = str(rec.get("priority", "")).strip()
            title = str(rec.get("title", "")).strip()
            desc = str(rec.get("description", "")).strip()
            if cat and sub and pri in SUPPORTED_PRIORITIES and title and desc:
                valid_extra.append(
                    {
                        "title": title,
                        "description": desc,
                        "category": cat,
                        "subcategory": sub,
                        "priority": pri,
                    }
                )
                cat_sub_map.setdefault(cat, [])
                if sub not in cat_sub_map[cat]:
                    cat_sub_map[cat].append(sub)
        if valid_extra:
            verified_count = len(valid_extra)
            df = pd.concat([df, pd.DataFrame(valid_extra)], ignore_index=True)

    texts = build_text_series(df)

    # 1. Main Category Model
    X_train_c, X_test_c, y_train_c, y_test_c = train_test_split(
        texts, df["category"], test_size=0.2, random_state=42, stratify=df["category"]
    )
    eval_cat = build_pipeline(C_value=4.0)
    eval_cat.fit(X_train_c, y_train_c)
    cat_preds = eval_cat.predict(X_test_c)
    cat_acc = float(accuracy_score(y_test_c, cat_preds))
    cat_f1 = float(f1_score(y_test_c, cat_preds, average="macro"))

    final_cat = build_pipeline(C_value=4.0)
    final_cat.fit(texts, df["category"])
    joblib.dump(final_cat, CATEGORY_MODEL_PATH)

    # 2. Subcategory Model
    sub_counts = df["subcategory"].value_counts()
    strat_sub = df["subcategory"] if (sub_counts.min() >= 2 and len(df) * 0.2 >= len(sub_counts)) else None
    X_train_s, X_test_s, y_train_s, y_test_s = train_test_split(
        texts, df["subcategory"], test_size=0.2, random_state=42, stratify=strat_sub
    )
    eval_sub = build_pipeline(C_value=5.0)
    eval_sub.fit(X_train_s, y_train_s)
    sub_preds = eval_sub.predict(X_test_s)
    sub_acc = float(accuracy_score(y_test_s, sub_preds))
    sub_f1 = float(f1_score(y_test_s, sub_preds, average="macro"))

    final_sub = build_pipeline(C_value=5.0)
    final_sub.fit(texts, df["subcategory"])
    joblib.dump(final_sub, SUBCATEGORY_MODEL_PATH)

    # 3. Priority Model
    X_train_p, X_test_p, y_train_p, y_test_p = train_test_split(
        texts, df["priority"], test_size=0.2, random_state=42, stratify=df["priority"]
    )
    eval_pri = build_pipeline(C_value=2.5)
    eval_pri.fit(X_train_p, y_train_p)
    pri_preds = eval_pri.predict(X_test_p)
    pri_acc = float(accuracy_score(y_test_p, pri_preds))
    pri_f1 = float(f1_score(y_test_p, pri_preds, average="macro"))

    final_pri = build_pipeline(C_value=2.5)
    final_pri.fit(texts, df["priority"])
    joblib.dump(final_pri, PRIORITY_MODEL_PATH)

    meta = {
        "trainedAt": datetime.now(timezone.utc).isoformat(),
        "totalSamples": int(len(df)),
        "verifiedFeedbackSamples": int(verified_count),
        "categoryMap": cat_sub_map,
        "categoryDistribution": df["category"].value_counts().to_dict(),
        "subcategoryDistribution": df["subcategory"].value_counts().to_dict(),
        "priorityDistribution": df["priority"].value_counts().to_dict(),
        "categoryHoldoutAccuracy": round(cat_acc, 4),
        "categoryMacroF1": round(cat_f1, 4),
        "subcategoryHoldoutAccuracy": round(sub_acc, 4),
        "subcategoryMacroF1": round(sub_f1, 4),
        "priorityHoldoutAccuracy": round(pri_acc, 4),
        "priorityMacroF1": round(pri_f1, 4),
    }

    with open(META_PATH, "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)

    return meta


if __name__ == "__main__":
    summary = train_and_save()
    print("Trained CampusCare Drinking Water AI models successfully:")
    print(json.dumps(summary, indent=2))
