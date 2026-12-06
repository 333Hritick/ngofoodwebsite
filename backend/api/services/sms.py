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


def _twilio_verify_settings():
    account_sid = os.getenv('TWILIO_ACCOUNT_SID')
    auth_token = os.getenv('TWILIO_AUTH_TOKEN')
    service_sid = os.getenv('TWILIO_VERIFY_SERVICE_SID')
    if not account_sid or not auth_token or not service_sid:
        raise SMSConfigurationError(
            'Twilio Verify is not configured. Set the account credentials and Verify Service SID on the backend.'
        )
    return account_sid, auth_token, service_sid


def _provider_error(response):
    try:
        payload = response.json()
        code = payload.get('code')
        message = payload.get('message')
    except (ValueError, AttributeError):
        code = None
        message = None
    code_note = f' (provider code {code})' if code else ''
    detail = f' {message}' if message else ''
    raise SMSDeliveryError(
        f'Twilio could not process the pickup verification{code_note}.{detail}'.strip()
    )


def send_pickup_otp(phone):
    """Ask Twilio Verify to generate and send the OTP (no custom SMS template)."""
    account_sid, auth_token, service_sid = _twilio_verify_settings()
    to_number = normalize_phone(phone)
    response = requests.post(
        f'https://verify.twilio.com/v2/Services/{service_sid}/Verifications',
        data={'To': to_number, 'Channel': 'sms'},
        auth=(account_sid, auth_token),
        timeout=12,
    )
    if not response.ok:
        _provider_error(response)

    try:
        status = response.json().get('status')
    except (ValueError, AttributeError):
        status = None
    if status not in {'pending', 'approved'}:
        raise SMSDeliveryError('Twilio did not start the pickup verification. Please try again.')


def verify_pickup_otp(phone, otp):
    """Validate an NGO-entered OTP using Twilio Verify."""
    account_sid, auth_token, service_sid = _twilio_verify_settings()
    to_number = normalize_phone(phone)
    response = requests.post(
        f'https://verify.twilio.com/v2/Services/{service_sid}/VerificationCheck',
        data={'To': to_number, 'Code': otp},
        auth=(account_sid, auth_token),
        timeout=12,
    )
    if not response.ok:
        _provider_error(response)

    try:
        return response.json().get('status') == 'approved'
    except (ValueError, AttributeError):
        raise SMSDeliveryError('Twilio returned an unreadable verification response.')
