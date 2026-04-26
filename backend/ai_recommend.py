import json
import sys


def choose_level(score):
    if score < 40:
        return "Easy"
    if score <= 70:
        return "Medium"
    return "Hard"


def recommend(activity, contents):
    if len(activity) == 0:
        return [item for item in contents if item["difficulty"] == "Easy"][:3]

    latest = activity[-1]
    latest_score = latest.get("quizScore", 0)
    wanted_level = choose_level(latest_score)
    completed_ids = {item["contentId"] for item in activity}

    last_content = next(
        (item for item in contents if item["contentId"] == latest["contentId"]),
        None
    )
    topic = last_content["topic"] if last_content else None

    result = []
    for item in contents:
        same_topic = topic is None or item["topic"] == topic
        not_completed = item["contentId"] not in completed_ids
        good_level = item["difficulty"] == wanted_level

        if same_topic and not_completed and good_level:
            result.append(item)

    if len(result) == 0:
        result = [
            item for item in contents
            if item["difficulty"] == wanted_level and item["contentId"] not in completed_ids
        ]

    if len(result) == 0:
        result = [
            item for item in contents
            if item["contentId"] not in completed_ids
        ]

    return result[:5]


activity_data = json.loads(sys.argv[1])
content_data = json.loads(sys.argv[2])

print(json.dumps(recommend(activity_data, content_data)))
