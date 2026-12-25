"""ResourceCategory model for ReUseLoop."""

from django.db import models
from django.utils.text import slugify


class ResourceCategory(models.Model):
    """Normalized catalog of reusable resource categories."""

    name = models.CharField(max_length=120, unique=True, db_index=True)
    slug = models.SlugField(max_length=140, unique=True, blank=True)
    description = models.TextField(blank=True, max_length=500)
    icon_name = models.CharField(
        max_length=60,
        default="Package",
        help_text="Lucide React icon name used by the frontend.",
    )
    display_order = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "resource_categories"
        verbose_name = "Resource Category"
        verbose_name_plural = "Resource Categories"
        ordering = ["display_order", "name"]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)[:140]
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return self.name
