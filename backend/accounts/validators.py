"""Reusable validators for uploaded images and contact fields."""

import os
import re

from django.core.exceptions import ValidationError
from PIL import Image, UnidentifiedImageError

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB
PHONE_REGEX = re.compile(r"^\+?[0-9\s\-()]{7,20}$")


def validate_image_file(file_obj):
    """Validate uploaded image extension, size, and actual image integrity."""
    if not file_obj:
        return

    if file_obj.size > MAX_IMAGE_SIZE_BYTES:
        raise ValidationError("Image file size must not exceed 5 MB.")

    ext = os.path.splitext(getattr(file_obj, "name", ""))[1].lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        allowed = ", ".join(sorted(ALLOWED_IMAGE_EXTENSIONS))
        raise ValidationError(f"Unsupported image format. Allowed formats: {allowed}.")

    # Verify the file bytes are a genuine image (not a renamed script/document).
    try:
        pos = file_obj.tell()
    except (AttributeError, OSError):
        pos = None

    try:
        with Image.open(file_obj) as img:
            img.verify()
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ValidationError("Uploaded file is not a valid image.") from exc
    finally:
        if pos is not None:
            try:
                file_obj.seek(pos)
            except (AttributeError, OSError):
                pass


def validate_phone_number(value: str):
    """Validate optional phone number format."""
    if not value:
        return
    if not PHONE_REGEX.match(value.strip()):
        raise ValidationError("Enter a valid phone number (7–20 digits, optional +, spaces, or hyphens).")
