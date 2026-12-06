import os
import re


def normalize_phone(phone):
    """Return a phone number in E.164 format for donor contact records."""
    if not phone:
        raise ValueError('Enter a mobile number with country code.')

    compact = re.sub(r'[\s().-]', '', phone)
    if compact.startswith('+'):
        normalized = compact
    elif compact.startswith('00'):
        normalized = '+' + compact[2:]
    else:
        country_digits = re.sub(r'\D', '', os.getenv('SMS_DEFAULT_COUNTRY_CODE', '+91'))
        digits = re.sub(r'\D', '', compact)
        if digits.startswith('0'):
            digits = digits[1:]
        if not digits:
            raise ValueError('Enter a valid mobile number with country code.')
        normalized = '+' + (digits if digits.startswith(country_digits) else country_digits + digits)

    if not re.fullmatch(r'\+[1-9]\d{7,14}', normalized):
        raise ValueError('Enter a valid mobile number with country code.')
    return normalized
