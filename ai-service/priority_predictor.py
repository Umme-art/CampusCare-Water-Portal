import json
import os
import joblib
import numpy as np

from train_classifier import (
    CATEGORY_MODEL_PATH,
    META_PATH,
    PRIORITY_MODEL_PATH,
    SUBCATEGORY_MODEL_PATH,
    WATER_CATEGORY_MAP,
    explain_prediction,
    train_and_save,
)

CONTAMINATION_SAFETY_SUBCATEGORIES = {"Suspected contamination", "Dirty or muddy water"}
CONTAMINATION_KEYWORDS = (
    "contamination",
    "contaminated",
    "sewage",
    "worm",
    "worms",
    "larvae",
    "insect",
    "algae",
    "sick",
    "ill",
    "nausea",
    "stomach",
    "vomit",
    "chemical",
    "oil",
    "muddy",
    "electric shock",
    "shock",
    "electrical",
    "switchboard",
)


class ComplaintClassifierService:
    def __init__(self):
        self.category_model = None
        self.subcategory_model = None
        self.priority_model = None
        self.meta = {}
        self.ensure_loaded()

    def ensure_loaded(self):
        if (
            not os.path.exists(CATEGORY_MODEL_PATH)
            or not os.path.exists(SUBCATEGORY_MODEL_PATH)
            or not os.path.exists(PRIORITY_MODEL_PATH)
            or not os.path.exists(META_PATH)
        ):
            train_and_save()

        self.category_model = joblib.load(CATEGORY_MODEL_PATH)
        self.subcategory_model = joblib.load(SUBCATEGORY_MODEL_PATH)
        self.priority_model = joblib.load(PRIORITY_MODEL_PATH)
        with open(META_PATH, "r", encoding="utf-8") as f:
            self.meta = json.load(f)

    def reload(self, extra_verified_records=None):
        self.meta = train_and_save(extra_verified_records=extra_verified_records)
        self.category_model = joblib.load(CATEGORY_MODEL_PATH)
        self.subcategory_model = joblib.load(SUBCATEGORY_MODEL_PATH)
        self.priority_model = joblib.load(PRIORITY_MODEL_PATH)
        return self.meta

    def predict_category(self, title: str, description: str):
        text = f"{title.strip()} {title.strip()} {description.strip()}".strip()
        if len(text) < 5:
            return {
                "predictedCategory": "Water Availability",
                "confidence": 0.0,
                "explanation": "Insufficient text provided for NLP classification.",
                "predictedSubcategory": "No drinking water available",
                "subcategoryConfidence": 0.0,
                "subcategoryExplanation": "Provide a clearer complaint description for subcategory prediction.",
                "topTerms": [],
                "topAlternatives": [],
                "topSubcategoryAlternatives": [],
                "limitationNote": "Please enter a longer title and description for accurate classification.",
                "trainingSampleCount": self.meta.get("totalSamples", 0),
            }

        cat_probs = self.category_model.predict_proba([text])[0]
        cat_classes = list(self.category_model.classes_)
        sub_probs = self.subcategory_model.predict_proba([text])[0]
        sub_classes = list(self.subcategory_model.classes_)

        cat_best_idx = int(np.argmax(cat_probs))
        predicted_cat = str(cat_classes[cat_best_idx])
        cat_confidence = round(float(cat_probs[cat_best_idx]), 3)

        # Pick highest-probability subcategory overall; if subcategory confidence is strong, align category coherently
        sub_best_idx = int(np.argmax(sub_probs))
        raw_sub = str(sub_classes[sub_best_idx])
        raw_sub_conf = float(sub_probs[sub_best_idx])

        cat_map = self.meta.get("categoryMap", WATER_CATEGORY_MAP)
        allowed_for_cat = set(cat_map.get(predicted_cat, []))

        if raw_sub in allowed_for_cat:
            predicted_sub = raw_sub
            sub_confidence = round(raw_sub_conf, 3)
        elif raw_sub_conf >= 0.35:
            # Find owning category of the strongly predicted subcategory
            owning_cat = next(
                (c for c, subs in cat_map.items() if raw_sub in subs),
                predicted_cat,
            )
            predicted_cat = owning_cat
            if owning_cat in cat_classes:
                cat_confidence = round(
                    max(cat_confidence, float(cat_probs[cat_classes.index(owning_cat)])), 3
                )
            predicted_sub = raw_sub
            sub_confidence = round(raw_sub_conf, 3)
        else:
            # Pick best subcategory inside the predicted main category
            in_cat_candidates = [
                (i, float(sub_probs[i]))
                for i, s in enumerate(sub_classes)
                if s in allowed_for_cat
            ]
            if in_cat_candidates:
                best_i, best_p = max(in_cat_candidates, key=lambda x: x[1])
                predicted_sub = str(sub_classes[best_i])
                sub_confidence = round(best_p, 3)
            else:
                predicted_sub = raw_sub
                sub_confidence = round(raw_sub_conf, 3)

        cat_terms, cat_explanation = explain_prediction(
            self.category_model, text, predicted_cat, kind="category"
        )
        sub_terms, sub_explanation = explain_prediction(
            self.subcategory_model, text, predicted_sub, kind="subcategory"
        )

        limitation_note = ""
        total_samples = self.meta.get("totalSamples", 0)
        if cat_confidence < 0.40 or sub_confidence < 0.25 or not cat_terms:
            limitation_note = (
                f"Model confidence is moderate/low (category {round(cat_confidence * 100)}%, "
                f"subcategory {round(sub_confidence * 100)}%) across {total_samples} training records. "
                "Please review and adjust the suggested category or subcategory if needed."
            )

        ranked_cats = sorted(
            [
                {"category": str(cat_classes[i]), "probability": round(float(cat_probs[i]), 3)}
                for i in range(len(cat_classes))
            ],
            key=lambda x: x["probability"],
            reverse=True,
        )[:3]

        ranked_subs = sorted(
            [
                {"subcategory": str(sub_classes[i]), "probability": round(float(sub_probs[i]), 3)}
                for i in range(len(sub_classes))
            ],
            key=lambda x: x["probability"],
            reverse=True,
        )[:3]

        return {
            "predictedCategory": predicted_cat,
            "confidence": cat_confidence,
            "explanation": cat_explanation,
            "predictedSubcategory": predicted_sub,
            "subcategoryConfidence": sub_confidence,
            "subcategoryExplanation": sub_explanation,
            "topTerms": list(dict.fromkeys(cat_terms + sub_terms))[:5],
            "topAlternatives": ranked_cats,
            "topSubcategoryAlternatives": ranked_subs,
            "limitationNote": limitation_note,
            "trainingSampleCount": total_samples,
        }

    def predict_priority(self, title: str, description: str, predicted_subcategory: str = ""):
        text = f"{title.strip()} {title.strip()} {description.strip()}".strip()
        if len(text) < 5:
            return {
                "predictedPriority": "Medium",
                "confidence": 0.0,
                "explanation": "Insufficient text for priority prediction; suggesting Medium.",
                "topTerms": [],
                "limitationNote": "Provide more complaint details for urgency prediction.",
                "safetyEscalated": False,
                "safetyNotice": "",
            }

        probs = self.priority_model.predict_proba([text])[0]
        classes = list(self.priority_model.classes_)
        best_idx = int(np.argmax(probs))
        predicted = str(classes[best_idx])
        confidence = round(float(probs[best_idx]), 3)

        top_terms, explanation = explain_prediction(
            self.priority_model, text, predicted, kind="priority"
        )

        # Mandatory safety & health escalation guard:
        # AI can NEVER confirm water safety; suspected contamination & electrical/water hazards must escalate to Urgent.
        lower = text.lower()
        keyword_hazard = any(kw in lower for kw in CONTAMINATION_KEYWORDS)
        sub_hazard = predicted_subcategory in CONTAMINATION_SAFETY_SUBCATEGORIES
        safety_escalated = bool(keyword_hazard or sub_hazard)
        safety_notice = ""

        if safety_escalated:
            if predicted in ("Low", "Medium", "High"):
                urgent_prob = (
                    float(probs[classes.index("Urgent")]) if "Urgent" in classes else confidence
                )
                predicted = "Urgent"
                confidence = round(max(confidence, urgent_prob, 0.78), 3)
                explanation = (
                    "Escalated to Urgent for immediate human review because the description indicates "
                    "potential water contamination, health risk, or an electrical/water safety hazard."
                )
            safety_notice = (
                "Safety Notice: AI cannot verify or guarantee drinking water safety. "
                "Suspected contamination and health/safety hazards are escalated to Urgent for immediate physical inspection and testing."
            )

        limitation_note = ""
        total_samples = self.meta.get("totalSamples", 0)
        if confidence < 0.42 and not safety_escalated:
            limitation_note = (
                f"Moderate priority confidence ({round(confidence * 100)}%) across {total_samples} training examples. "
                "Administrators can verify and adjust final priority."
            )

        return {
            "predictedPriority": predicted,
            "confidence": confidence,
            "explanation": explanation,
            "topTerms": top_terms,
            "limitationNote": limitation_note,
            "safetyEscalated": safety_escalated,
            "safetyNotice": safety_notice,
        }
