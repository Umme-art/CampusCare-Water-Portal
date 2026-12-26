import os
from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS

from duplicate_detector import find_similar_complaints
from insights_engine import generate_ai_insights
from priority_predictor import ComplaintClassifierService

load_dotenv()
load_dotenv(os.path.join(os.path.dirname(__file__), "..", "server", ".env"))

app = Flask(__name__)
CORS(app)

classifier = ComplaintClassifierService()
AI_API_KEY = os.getenv("AI_SERVICE_API_KEY", "")


def check_internal_auth():
    if not AI_API_KEY:
        return True
    provided = request.headers.get("X-AI-API-Key", "")
    return provided == AI_API_KEY


@app.route("/health", methods=["GET"])
def health():
    return jsonify(
        {
            "status": "ok",
            "service": "CampusCare Drinking Water AI Service",
            "models": classifier.meta,
        }
    )


@app.route("/api/ai/classify", methods=["POST"])
def classify_complaint():
    if not check_internal_auth():
        return jsonify({"message": "Unauthorized AI service request."}), 401
    data = request.get_json(silent=True) or {}
    title = str(data.get("title", "")).strip()
    description = str(data.get("description", "")).strip()
    if not title and not description:
        return jsonify({"message": "Title or description is required."}), 400
    result = classifier.predict_category(title, description)
    return jsonify(result)


@app.route("/api/ai/priority", methods=["POST"])
def predict_priority():
    if not check_internal_auth():
        return jsonify({"message": "Unauthorized AI service request."}), 401
    data = request.get_json(silent=True) or {}
    title = str(data.get("title", "")).strip()
    description = str(data.get("description", "")).strip()
    predicted_subcategory = str(data.get("subcategory", "")).strip()
    if not title and not description:
        return jsonify({"message": "Title or description is required."}), 400
    result = classifier.predict_priority(title, description, predicted_subcategory)
    return jsonify(result)


@app.route("/api/ai/duplicates", methods=["POST"])
def detect_duplicates():
    if not check_internal_auth():
        return jsonify({"message": "Unauthorized AI service request."}), 401
    data = request.get_json(silent=True) or {}
    incoming = data.get("complaint") or {
        "title": data.get("title", ""),
        "description": data.get("description", ""),
        "category": data.get("category", ""),
        "subcategory": data.get("subcategory", ""),
        "building": data.get("building", ""),
        "floor": data.get("floor", ""),
        "waterStationCode": data.get("waterStationCode", ""),
        "location": data.get("location", ""),
    }
    candidates = data.get("candidates") or []
    threshold = float(data.get("threshold", 0.50))
    matches = find_similar_complaints(incoming, candidates, threshold=threshold)
    return jsonify({"matches": matches, "threshold": threshold})


@app.route("/api/ai/analyze", methods=["POST"])
def analyze_complaint():
    if not check_internal_auth():
        return jsonify({"message": "Unauthorized AI service request."}), 401
    data = request.get_json(silent=True) or {}
    title = str(data.get("title", "")).strip()
    description = str(data.get("description", "")).strip()
    location = str(data.get("location", "")).strip()
    building = str(data.get("building", "")).strip()
    floor = str(data.get("floor", "")).strip()
    water_station_code = str(data.get("waterStationCode", "")).strip()
    user_category = str(data.get("category", "")).strip()
    user_subcategory = str(data.get("subcategory", "")).strip()
    candidates = data.get("candidates") or []
    threshold = float(data.get("threshold", 0.50))

    if not title and not description:
        return jsonify({"message": "Complaint title or description is required."}), 400

    cat_result = classifier.predict_category(title, description)
    effective_sub = user_subcategory or cat_result.get("predictedSubcategory", "")
    pri_result = classifier.predict_priority(title, description, effective_sub)

    effective_category = user_category or cat_result["predictedCategory"]
    matches = find_similar_complaints(
        {
            "title": title,
            "description": description,
            "category": effective_category,
            "subcategory": effective_sub,
            "building": building,
            "floor": floor,
            "waterStationCode": water_station_code,
            "location": location,
        },
        candidates,
        threshold=threshold,
    )

    return jsonify(
        {
            "classification": cat_result,
            "priority": pri_result,
            "duplicateMatches": matches,
            "modelMeta": {
                "totalSamples": classifier.meta.get("totalSamples", 0),
                "categoryAccuracy": classifier.meta.get("categoryHoldoutAccuracy", 0),
                "subcategoryAccuracy": classifier.meta.get("subcategoryHoldoutAccuracy", 0),
                "priorityAccuracy": classifier.meta.get("priorityHoldoutAccuracy", 0),
            },
        }
    )


@app.route("/api/ai/insights", methods=["POST"])
def insights():
    if not check_internal_auth():
        return jsonify({"message": "Unauthorized AI service request."}), 401
    data = request.get_json(silent=True) or {}
    complaints = data.get("complaints") or []
    departments = data.get("departments") or []
    stations = data.get("stations") or []
    result = generate_ai_insights(complaints, departments, stations)
    return jsonify(result)


@app.route("/api/ai/retrain", methods=["POST"])
def retrain():
    if not check_internal_auth():
        return jsonify({"message": "Unauthorized AI service request."}), 401
    data = request.get_json(silent=True) or {}
    verified_records = data.get("verifiedRecords") or []
    meta = classifier.reload(extra_verified_records=verified_records)
    return jsonify({"message": "Drinking Water AI models retrained successfully.", "models": meta})


if __name__ == "__main__":
    host = os.getenv("AI_HOST", "127.0.0.1")
    port = int(os.getenv("PORT") or os.getenv("AI_PORT") or "5001")
    app.run(host=host, port=port, debug=False)
