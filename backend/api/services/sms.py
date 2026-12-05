import os
import re

import requests


class SMSConfigurationError(Exception):
    pass


class SMSDeliveryError(Exception):
    pass


def normalize_phone(phone):
    """Return an E.164 number, using the configured country code for local numbers."""
    if not phone:
        raise ValueError('Add a mobile number to your profile before claiming a donation.')

    compact = re.sub(r'[\s().-]', '', phone)
    country_code = os.getenv('SMS_DEFAULT_COUNTRY_CODE', '+91')
    if compact.startswith('+'):
        normalized = compact
    elif compact.startswith('00'):
        normalized = '+' + compact[2:]
    else:
        country_digits = re.sub(r'\D', '', country_code)
        digits = re.sub(r'\D', '', compact)
        if digits.startswith('0'):
            digits = digits[1:]
        if not country_digits or not digits:
            raise ValueError('Enter a valid mobile number with country code.')
        normalized = '+' + (digits if digits.startswith(country_digits) else country_digits + digits)

    if not re.fullmatch(r'\+[1-9]\d{7,14}', normalized):
        raise ValueError('Enter a valid mobile number with country code.')
    return normalized


def send_pickup_otp(phone, otp, donation_title):
    account_sid = os.getenv('TWILIO_ACCOUNT_SID')
    auth_token = os.getenv('TWILIO_AUTH_TOKEN')
    from_number = os.getenv('TWILIO_FROM_NUMBER')
    if not account_sid or not auth_token or not from_number:
        raise SMSConfigurationError('SMS delivery is not configured. Contact the site administrator.')

    to_number = normalize_phone(phone)
    response = requests.post(
        f'https://api.twilio.com/2010-04-01/Accounts/{account_sid}/Messages.json',
        data={
            'From': from_number,
            'To': to_number,
            'Body': f'FoodShare pickup code for "{donation_title}": {otp}. Share it with the NGO when they collect your donation.',
        },
        auth=(account_sid, auth_token),
        timeout=12,
    )
    if not response.ok:
        try:
            provider_code = response.json().get('code')
        except (ValueError, AttributeError):
            provider_code = None
        code_note = f' (provider code {provider_code})' if provider_code else ''
        raise SMSDeliveryError(
            f'SMS provider rejected the pickup code{code_note}. Check the Twilio account, sender, and destination number.'
        )
