import pandas as pd


def generate_ai_insights(complaints: list, departments: list = None, stations: list = None):
    if not complaints:
        return {
            "totalAnalyzed": 0,
            "summaryMetrics": {
                "topCategory": None,
                "topSubcategory": None,
                "topBuilding": None,
                "topStation": None,
                "pendingUrgentCount": 0,
                "pendingHighPriorityCount": 0,
                "potentialDuplicatesCount": 0,
                "repeatedStationsCount": 0,
                "purificationIssuesCount": 0,
                "leakageIssuesCount": 0,
            },
            "topCategories": [],
            "topSubcategories": [],
            "topBuildings": [],
            "topStations": [],
            "purificationProblems": [],
            "recurringLeakages": [],
            "pendingUrgentComplaints": [],
            "pendingHighPriority": [],
            "potentialDuplicates": [],
            "monthlyTrends": [],
            "textualInsights": [
                "No drinking water complaints registered yet in MongoDB. AI insights will populate automatically once students submit water complaints."
            ],
        }

    df = pd.DataFrame(complaints)
    df["category"] = df.get("category", pd.Series(["Water Availability"] * len(df))).fillna("Water Availability")
    df["subcategory"] = df.get("subcategory", pd.Series([""] * len(df))).fillna("")
    df["building"] = df.get("building", pd.Series([""] * len(df))).fillna("")
    df["floor"] = df.get("floor", pd.Series([""] * len(df))).fillna("")
    df["location"] = df.get("location", pd.Series(["Unknown"] * len(df))).fillna("Unknown")
    df["waterStationCode"] = df.get("waterStationCode", pd.Series([""] * len(df))).fillna("")
    df["priority"] = df.get("priority", pd.Series(["Medium"] * len(df))).fillna("Medium")
    df["status"] = df.get("status", pd.Series(["Submitted"] * len(df))).fillna("Submitted")

    # Effective building label (fall back to location when legacy record has empty building)
    df["effectiveBuilding"] = df.apply(
        lambda r: str(r["building"]).strip() or str(r["location"]).strip() or "Unspecified",
        axis=1,
    )
    df["effectiveIssue"] = df.apply(
        lambda r: str(r["subcategory"]).strip() or str(r["category"]).strip(),
        axis=1,
    )
    df["effectiveStation"] = df.apply(
        lambda r: (
            f"{str(r['waterStationCode']).strip()} ({r['effectiveBuilding']})"
            if str(r["waterStationCode"]).strip()
            else f"{r['effectiveBuilding']} — {str(r['location']).strip()}"
        ),
        axis=1,
    )

    total = int(len(df))

    # 1. Most frequently reported categories & specific drinking water issues (subcategories)
    top_categories = [
        {"name": str(k), "count": int(v)} for k, v in df["category"].value_counts().items()
    ]
    top_subcategories = [
        {"name": str(k), "count": int(v)}
        for k, v in df["effectiveIssue"].value_counts().head(8).items()
    ]

    # 2. Buildings with the highest number of complaints
    top_buildings = [
        {"name": str(k), "count": int(v)}
        for k, v in df["effectiveBuilding"].value_counts().head(8).items()
    ]

    # 3. Water stations / locations with repeated complaints
    df["station_norm"] = df["effectiveStation"].str.lower().str.strip()
    station_grouped = (
        df.groupby("station_norm", as_index=False)
        .agg(
            station=("effectiveStation", "first"),
            stationCode=("waterStationCode", "first"),
            building=("effectiveBuilding", "first"),
            count=("complaintId", "count"),
            unresolvedCount=("status", lambda s: int(sum(st not in ("Resolved", "Rejected") for st in s))),
            topIssue=("effectiveIssue", lambda s: str(s.value_counts().index[0]) if len(s) else ""),
        )
        .sort_values("count", ascending=False)
    )
    repeated_stations_df = station_grouped[station_grouped["count"] >= 2]
    top_stations = [
        {
            "station": str(r["station"]),
            "stationCode": str(r["stationCode"]),
            "building": str(r["building"]),
            "count": int(r["count"]),
            "unresolvedCount": int(r["unresolvedCount"]),
            "topIssue": str(r["topIssue"]),
        }
        for _, r in station_grouped.head(8).iterrows()
    ]

    # 4. Common purification problems
    purif_df = df[
        (df["category"] == "Water Purification Issues")
        | df["effectiveIssue"].str.contains("purif|filter|tds|uv|ro", case=False, na=False)
    ]
    purification_problems = [
        {"name": str(k), "count": int(v)}
        for k, v in purif_df["effectiveIssue"].value_counts().items()
    ]

    # 5. Locations with recurring leakage
    leak_df = df[
        df["effectiveIssue"].str.contains("leak", case=False, na=False)
        | df["title"].astype(str).str.contains("leak", case=False, na=False)
        | df["description"].astype(str).str.contains("leak", case=False, na=False)
    ]
    recurring_leakages = []
    if not leak_df.empty:
        leak_grouped = (
            leak_df.groupby("effectiveBuilding", as_index=False)
            .agg(
                location=("effectiveBuilding", "first"),
                count=("complaintId", "count"),
                unresolvedCount=("status", lambda s: int(sum(st not in ("Resolved", "Rejected") for st in s))),
                latestTitle=("title", "first"),
            )
            .sort_values("count", ascending=False)
        )
        recurring_leakages = [
            {
                "location": str(r["location"]),
                "count": int(r["count"]),
                "unresolvedCount": int(r["unresolvedCount"]),
                "latestTitle": str(r["latestTitle"]),
            }
            for _, r in leak_grouped.head(6).iterrows()
        ]

    # 6. Pending Urgent (and High) complaints
    open_df = df[~df["status"].isin(["Resolved", "Rejected"])]
    urgent_open_df = open_df[open_df["priority"] == "Urgent"]
    high_urgent_df = open_df[open_df["priority"].isin(["Urgent", "High"])]

    def serialize_alert_rows(frame):
        return [
            {
                "_id": str(r.get("_id", "")),
                "complaintId": str(r.get("complaintId", "")),
                "title": str(r.get("title", "")),
                "category": str(r["category"]),
                "subcategory": str(r["subcategory"]),
                "building": str(r["effectiveBuilding"]),
                "floor": str(r["floor"]),
                "waterStationCode": str(r["waterStationCode"]),
                "location": str(r["location"]),
                "priority": str(r["priority"]),
                "status": str(r["status"]),
                "createdAt": r.get("createdAt"),
            }
            for _, r in frame.head(10).iterrows()
        ]

    pending_urgent = serialize_alert_rows(urgent_open_df)
    pending_high_urgent = serialize_alert_rows(high_urgent_df)

    # 7. Potential duplicate complaints
    dup_df = df[
        df.get("duplicateStatus", pd.Series(["none"] * len(df))).isin(["flagged", "merged"])
        | df.get("isDuplicate", pd.Series([False] * len(df))).fillna(False)
    ]
    potential_duplicates = [
        {
            "_id": str(r.get("_id", "")),
            "complaintId": str(r.get("complaintId", "")),
            "title": str(r.get("title", "")),
            "duplicateStatus": str(r.get("duplicateStatus", "flagged")),
            "similarityScore": float(r.get("similarityScore", 0) or 0),
            "location": str(r["effectiveBuilding"]),
            "originalComplaintId": str(r.get("originalComplaintId", "") or ""),
        }
        for _, r in dup_df.head(10).iterrows()
    ]

    # 8. Monthly complaint trends
    monthly_trends = []
    if "createdAt" in df.columns:
        created_dt = pd.to_datetime(df["createdAt"], errors="coerce", utc=True).dt.tz_localize(None)
        df["created_dt"] = created_dt
        valid_dt = df.dropna(subset=["created_dt"]).copy()
        if not valid_dt.empty:
            valid_dt["month_sort"] = valid_dt["created_dt"].dt.to_period("M")
            m_group = (
                valid_dt.groupby("month_sort")
                .agg(
                    submitted=("complaintId", "count"),
                    resolved=("status", lambda s: int(sum(st == "Resolved" for st in s))),
                )
                .sort_index()
                .tail(6)
            )
            monthly_trends = [
                {
                    "month": period.strftime("%b %y"),
                    "submitted": int(row["submitted"]),
                    "resolved": int(row["resolved"]),
                }
                for period, row in m_group.iterrows()
            ]

    # 9. Short AI-assisted natural language summaries (strictly from real data)
    textual_insights = []
    if top_subcategories:
        top_issue = top_subcategories[0]
        pct = round((top_issue["count"] / total) * 100)
        textual_insights.append(
            f"Most frequently reported issue: '{top_issue['name']}' accounts for {top_issue['count']} of {total} drinking water complaint(s) ({pct}%)."
        )

    if top_buildings and top_buildings[0]["count"] >= 2:
        tb = top_buildings[0]
        textual_insights.append(
            f"{tb['name']} has received multiple drinking water complaints ({tb['count']} complaints). The administration should inspect the affected water stations."
        )
    elif not repeated_stations_df.empty:
        rep = repeated_stations_df.iloc[0]
        textual_insights.append(
            f"Water station '{rep['station']}' has {int(rep['count'])} repeated complaints (most often '{rep['topIssue']}'). Preventive inspection is recommended."
        )
    elif top_buildings:
        tb = top_buildings[0]
        textual_insights.append(
            f"{tb['name']} has the highest drinking water complaint volume ({tb['count']} ticket{'s' if tb['count'] > 1 else ''})."
        )

    if len(urgent_open_df) > 0:
        textual_insights.append(
            f"Immediate attention needed: {len(urgent_open_df)} pending Urgent drinking water complaint(s) require rapid field inspection."
        )
    elif len(high_urgent_df) > 0:
        textual_insights.append(
            f"{len(high_urgent_df)} pending High priority drinking water complaint(s) await resolution."
        )

    if recurring_leakages:
        rl = recurring_leakages[0]
        textual_insights.append(
            f"Leakage alert: {rl['location']} recorded {rl['count']} water leakage report(s) ({rl['unresolvedCount']} currently open)."
        )
    elif not purif_df.empty:
        textual_insights.append(
            f"Purification systems recorded {len(purif_df)} complaint(s), led by '{purification_problems[0]['name']}'."
        )

    resolved_cnt = int((df["status"] == "Resolved").sum())
    textual_insights.append(
        f"Campus drinking water resolution rate: {round((resolved_cnt / total) * 100)}% ({resolved_cnt} of {total} complaints resolved)."
    )

    return {
        "totalAnalyzed": total,
        "summaryMetrics": {
            "topCategory": top_categories[0]["name"] if top_categories else None,
            "topSubcategory": top_subcategories[0]["name"] if top_subcategories else None,
            "topBuilding": top_buildings[0]["name"] if top_buildings else None,
            "topStation": top_stations[0]["station"] if top_stations else None,
            "pendingUrgentCount": int(len(urgent_open_df)),
            "pendingHighPriorityCount": int(len(high_urgent_df)),
            "potentialDuplicatesCount": int(len(potential_duplicates)),
            "repeatedStationsCount": int(len(repeated_stations_df)),
            "purificationIssuesCount": int(len(purif_df)),
            "leakageIssuesCount": int(len(leak_df)),
        },
        "topCategories": top_categories,
        "topSubcategories": top_subcategories,
        "topBuildings": top_buildings,
        "topStations": top_stations,
        "purificationProblems": purification_problems,
        "recurringLeakages": recurring_leakages,
        "pendingUrgentComplaints": pending_urgent,
        "pendingHighPriority": pending_high_urgent,
        "potentialDuplicates": potential_duplicates,
        "monthlyTrends": monthly_trends,
        "textualInsights": textual_insights,
    }
