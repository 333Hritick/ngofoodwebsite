import secrets


def generate_pickup_otp():
    """Generate a six-digit pickup code without relying on a paid SMS service."""
    return f'{secrets.randbelow(900000) + 100000}'
