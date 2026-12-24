"""Django Admin configuration for User and UserProfile."""

from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from accounts.models import User, UserProfile


class UserProfileInline(admin.StackedInline):
    model = UserProfile
    can_delete = False
    extra = 0
    fields = (
        "avatar",
        "phone_number",
        "bio",
        "address",
        "city",
        "district",
        "state",
        "postal_code",
        "latitude",
        "longitude",
        "show_exact_address",
    )


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    inlines = (UserProfileInline,)
    list_display = (
        "email",
        "full_name",
        "account_type",
        "role",
        "is_active",
        "is_suspended",
        "is_staff",
        "date_joined",
    )
    list_filter = ("account_type", "role", "is_active", "is_suspended", "is_staff")
    search_fields = ("email", "full_name")
    ordering = ("-date_joined",)
    readonly_fields = ("date_joined", "updated_at", "last_login")

    fieldsets = (
        ("Account Credentials", {"fields": ("email", "password")}),
        ("Identity & Role", {"fields": ("full_name", "account_type", "role", "is_email_verified")}),
        (
            "Status & Permissions",
            {
                "fields": (
                    "is_active",
                    "is_suspended",
                    "suspension_reason",
                    "is_staff",
                    "is_superuser",
                    "groups",
                    "user_permissions",
                )
            },
        ),
        ("Timestamps", {"fields": ("last_login", "date_joined", "updated_at")}),
    )

    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": ("email", "full_name", "account_type", "role", "password1", "password2"),
            },
        ),
    )


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "phone_number", "city", "district", "state", "postal_code")
    search_fields = ("user__email", "user__full_name", "city", "district", "state", "postal_code")
    list_filter = ("state", "show_exact_address")
    readonly_fields = ("created_at", "updated_at")
