import logging
import os

logger = logging.getLogger(__name__)


class MediaStorageError(Exception):
    pass


def upload_image(file_obj, folder):
    """Upload a Django file object to Cloudinary and return its durable URL."""
    cloudinary_url = (os.getenv('CLOUDINARY_URL') or '').strip().strip('"').strip("'")
    if not cloudinary_url:
        return None
    if not cloudinary_url.startswith('cloudinary://') or '@' not in cloudinary_url:
        raise MediaStorageError('CLOUDINARY_URL must be the complete Cloudinary API URL copied from Cloudinary Console.')

    file_obj.seek(0)
    try:
        from cloudinary import uploader

        result = uploader.upload(file_obj, folder=folder, resource_type='image')
    except Exception as exc:
        logger.exception('Cloud image upload failed')
        raise MediaStorageError('Cloudinary rejected the photo upload. Verify CLOUDINARY_URL in Render and check the latest backend logs.') from exc

    secure_url = result.get('secure_url')
    if not secure_url:
        raise MediaStorageError('Cloud storage did not return an image URL.')
    return secure_url


def upload_document(file_obj, folder):
    """Upload an image or PDF to Cloudinary and return its durable URL."""
    cloudinary_url = (os.getenv('CLOUDINARY_URL') or '').strip().strip('"').strip("'")
    if not cloudinary_url:
        return None
    if not cloudinary_url.startswith('cloudinary://') or '@' not in cloudinary_url:
        raise MediaStorageError('CLOUDINARY_URL must be the complete Cloudinary API URL copied from Cloudinary Console.')
    file_obj.seek(0)
    try:
        from cloudinary import uploader
        result = uploader.upload(file_obj, folder=folder, resource_type='auto')
    except Exception as exc:
        logger.exception('Cloudinary document upload failed')
        raise MediaStorageError('Cloudinary rejected the ID proof. Verify CLOUDINARY_URL and check the backend logs.') from exc
    secure_url = result.get('secure_url')
    if not secure_url:
        raise MediaStorageError('Cloud storage did not return a document URL.')
    return secure_url


def media_url(file_field, request=None):
    """Resolve either a Cloudinary URL or a locally stored media URL."""
    if not file_field:
        return None
    stored_name = str(file_field.name)
    if stored_name.startswith(('https://', 'http://')):
        return stored_name
    url = file_field.url
    return request.build_absolute_uri(url) if request else url
