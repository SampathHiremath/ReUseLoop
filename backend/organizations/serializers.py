"""Serializers for organizations and memberships."""

from django.contrib.auth import get_user_model
from rest_framework import serializers

from accounts.validators import validate_image_file, validate_phone_number
from organizations.models import Organization, OrganizationMembership

User = get_user_model()


class PublicOrganizationSerializer(serializers.ModelSerializer):
    """Public-facing org representation hiding private registration details & exact address."""

    organization_type_display = serializers.CharField(
        source="get_organization_type_display", read_only=True
    )

    class Meta:
        model = Organization
        fields = (
            "id",
            "name",
            "slug",
            "organization_type",
            "organization_type_display",
            "description",
            "website",
            "logo",
            "city",
            "district",
            "state",
            "is_verified",
            "created_at",
        )


class OrganizationMembershipSerializer(serializers.ModelSerializer):
    """Membership details exposed to authorized org members."""

    user_email = serializers.EmailField(source="user.email", read_only=True)
    user_name = serializers.CharField(source="user.full_name", read_only=True)
    role_display = serializers.CharField(source="get_role_display", read_only=True)

    class Meta:
        model = OrganizationMembership
        fields = (
            "id",
            "organization",
            "user",
            "user_email",
            "user_name",
            "role",
            "role_display",
            "is_active",
            "joined_at",
        )
        read_only_fields = ("id", "organization", "joined_at")


class AddOrganizationMemberSerializer(serializers.Serializer):
    """Add an existing registered user to an organization by email."""

    email = serializers.EmailField()
    role = serializers.ChoiceField(
        choices=[
            OrganizationMembership.MemberRole.ADMIN,
            OrganizationMembership.MemberRole.MEMBER,
        ],
        default=OrganizationMembership.MemberRole.MEMBER,
    )

    def validate_email(self, value: str) -> str:
        email = value.strip().lower()
        if not User.objects.filter(email=email, is_active=True, is_suspended=False).exists():
            raise serializers.ValidationError("No active user found with that email address.")
        return email


class OrganizationDetailSerializer(serializers.ModelSerializer):
    """Full org serializer for members, owners, and platform admins."""

    organization_type_display = serializers.CharField(
        source="get_organization_type_display", read_only=True
    )
    owner_email = serializers.EmailField(source="owner.email", read_only=True)
    owner_name = serializers.CharField(source="owner.full_name", read_only=True)
    member_count = serializers.SerializerMethodField()
    current_user_role = serializers.SerializerMethodField()
    logo = serializers.ImageField(
        required=False, allow_null=True, validators=[validate_image_file]
    )
    phone_number = serializers.CharField(
        required=False, allow_blank=True, validators=[validate_phone_number]
    )

    class Meta:
        model = Organization
        fields = (
            "id",
            "name",
            "slug",
            "organization_type",
            "organization_type_display",
            "description",
            "registration_number",
            "website",
            "contact_email",
            "phone_number",
            "logo",
            "address",
            "city",
            "district",
            "state",
            "postal_code",
            "latitude",
            "longitude",
            "is_verified",
            "is_active",
            "owner",
            "owner_email",
            "owner_name",
            "member_count",
            "current_user_role",
            "created_at",
            "updated_at",
        )
        # Users must never self-verify or hijack ownership.
        read_only_fields = (
            "id",
            "slug",
            "owner",
            "is_verified",
            "is_active",
            "created_at",
            "updated_at",
        )

    def get_member_count(self, obj) -> int:
        return obj.memberships.filter(is_active=True).count()

    def get_current_user_role(self, obj) -> str | None:
        request = self.context.get("request")
        if not request or not request.user.is_authenticated:
            return None
        membership = obj.memberships.filter(user=request.user, is_active=True).first()
        if membership:
            return membership.role
        if request.user.is_platform_admin:
            return "platform_admin"
        return None
