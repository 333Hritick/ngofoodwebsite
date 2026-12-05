import base64
import json
import logging
import mimetypes

from django.conf import settings
from openai import OpenAI


logger = logging.getLogger(__name__)


def assess_food_image(image_file):
    """Return a cautious visual assessment; never treat it as a safety certification."""
    if not settings.OPENAI_API_KEY:
        return {
            "status": "unavailable",
            "summary": "The photo was saved, but AI image review is not configured on the server.",
        }

    mime_type, _ = mimetypes.guess_type(image_file.name)
    if mime_type not in {"image/jpeg", "image/png", "image/webp", "image/gif"}:
        return {
            "status": "unavailable",
            "summary": "The photo was saved, but its format could not be reviewed.",
        }

    try:
        with image_file.open("rb") as photo:
            encoded_image = base64.b64encode(photo.read()).decode("ascii")

        response = OpenAI(api_key=settings.OPENAI_API_KEY).chat.completions.create(
            model="gpt-4.1-mini",
            temperature=0,
            max_completion_tokens=300,
            response_format={"type": "json_object"},
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You provide a cautious visual review of donated food photos. "
                        "Only describe visible signs such as freshness, packaging condition, visible spoilage, "
                        "or whether the photo is clear enough to assess. Never claim food is safe, edible, "
                        "uncontaminated, or free of pathogens from an image. Do not infer storage or temperature. "
                        "If the image is not clearly food, set visual_quality to unclear and say so. "
                        "Return JSON with food_identified (short string), visual_quality (good, caution, poor, or unclear), "
                        "confidence (integer 0-100), observations (array of up to 4 short strings), "
                        "summary (short string), and recommendation (short string)."
                    ),
                },
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": "Review only the visible condition of this donated food photo."},
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:{mime_type};base64,{encoded_image}", "detail": "auto"},
                        },
                    ],
                },
            ],
        )
        content = response.choices[0].message.content or "{}"
        result = json.loads(content)
        quality = result.get("visual_quality", "unclear")
        if quality not in {"good", "caution", "poor", "unclear"}:
            quality = "unclear"
        observations = result.get("observations", [])
        if not isinstance(observations, list):
            observations = []
        try:
            confidence = max(0, min(100, int(result.get("confidence", 0))))
        except (TypeError, ValueError):
            confidence = 0

        return {
            "status": "complete",
            "food_identified": str(result.get("food_identified", ""))[:120],
            "visual_quality": quality,
            "confidence": confidence,
            "observations": [str(item)[:180] for item in observations[:4]],
            "summary": str(result.get("summary", "Visual review completed."))[:400],
            "recommendation": str(result.get("recommendation", "Check the food and its storage directly."))[:400],
            "disclaimer": "Visual review only. A photo cannot confirm food safety, temperature history, or the presence of harmful microbes.",
        }
    except Exception:
        logger.exception("Food image assessment failed")
        return {
            "status": "unavailable",
            "summary": "The photo was saved, but AI image review could not be completed. Please review the food directly.",
        }
