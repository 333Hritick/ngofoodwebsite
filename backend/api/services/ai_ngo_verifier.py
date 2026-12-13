from openai import OpenAI
from django.conf import settings
import json
import logging

logger = logging.getLogger(__name__)


class NGOAIUnavailable(Exception):
    pass


def verify_ngo_ai(organization_name, registration_number):
    api_key = settings.OPENAI_API_KEY
    if not api_key:
        raise NGOAIUnavailable('OpenAI is not configured on the backend.')
    client = OpenAI(api_key=api_key, timeout=20, max_retries=1)

    prompt = f"""
    Verify if this NGO looks real based on name and registration:

    NGO Name: {organization_name}
    Registration Number: {registration_number}

    Reply ONLY in JSON:
    {{
        "is_realistic": true,
        "confidence": 0,
        "reason": ""
    }}
    """

    try:
        response = client.chat.completions.create(
            model="gpt-4.1-mini",
            messages=[{"role": "user", "content": prompt}],
            response_format={"type": "json_object"},
        )
    except Exception as exc:
        logger.exception('AI NGO screening request failed')
        raise NGOAIUnavailable('AI screening could not complete. Check the API key, available credits, and backend logs.') from exc

    content = response.choices[0].message.content

    # ⭐ Convert AI string → python dict
    try:
        result = json.loads(content or '{}')
        confidence = max(0, min(100, int(result.get('confidence', 0))))
        result = {
            'is_realistic': bool(result.get('is_realistic', False)),
            'confidence': confidence,
            'reason': str(result.get('reason') or 'The model did not provide a screening explanation.')[:1000],
        }
    except Exception:
        logger.exception('AI NGO screening response was not valid JSON')
        result = {
            "is_realistic": False,
            "confidence": 0,
            "reason": "AI response parse failed"
        }

    return result
