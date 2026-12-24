"""Serializers for authentication, registration, and user profiles."""

from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from accounts.models import UserProfile
from accounts.validators import validate_image_file, validate_phone_number
from organizations.models import Organization, OrganizationMembership

User = get_user_model()


class UserProfileSerializer(serializers.ModelSerializer):
    """Read-only/nested profile serializer."""

    class Meta:
        model = UserProfile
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
            "updated_at",
        )
        read_only_fields = ("updated_at",)


class UserOrganizationSummarySerializer(serializers.Serializer):
    """Compact summary of an organization membership attached to UserSerializer."""

    id = serializers.IntegerField()
    name = serializers.CharField()
    slug = serializers.CharField()
    organization_type = serializers.CharField()
    role = serializers.CharField()
    is_verified = serializers.BooleanField()


class UserSerializer(serializers.ModelSerializer):
    """Authenticated user representation including profile and active organizations."""

    profile = UserProfileSerializer(read_only=True)
    organizations = serializers.SerializerMethodField()
    role_display = serializers.CharField(source="get_role_display", read_only=True)
    account_type_display = serializers.CharField(source="get_account_type_display", read_only=True)

    class Meta:
        model = User
        fields = (
            "id",
            "email",
            "full_name",
            "account_type",
            "account_type_display",
            "role",
            "role_display",
            "is_email_verified",
            "is_suspended",
            "is_staff",
            "date_joined",
            "profile",
            "organizations",
        )
        read_only_fields = fields

    def get_organizations(self, obj) -> list[dict]:
        memberships = (
            obj.organization_memberships.select_related("organization")
            .filter(is_active=True, organization__is_active=True)
            .order_by("joined_at")
        )
        return [
            {
                "id": m.organization.id,
                "name": m.organization.name,
                "slug": m.organization.slug,
                "organization_type": m.organization.organization_type,
                "role": m.role,
                "is_verified": m.organization.is_verified,
            }
            for m in memberships
        ]


class UserSummarySerializer(serializers.ModelSerializer):
    """Public-safe summary hiding email, phone, and exact address."""

    city = serializers.CharField(source="profile.city", read_only=True, default="")
    district = serializers.CharField(source="profile.district", read_only=True, default="")
    state = serializers.CharField(source="profile.state", read_only=True, default="")
    avatar = serializers.ImageField(source="profile.avatar", read_only=True, default=None)

    class Meta:
        model = User
        fields = ("id", "full_name", "account_type", "role", "city", "district", "state", "avatar")


class RegisterSerializer(serializers.Serializer):
    """Register an Individual or Organization account without trusting client-sent admin roles."""

    email = serializers.EmailField(max_length=254)
    full_name = serializers.CharField(max_length=150)
    password = serializers.CharField(write_only=True, style={"input_type": "password"})
    confirm_password = serializers.CharField(write_only=True, style={"input_type": "password"})
    account_type = serializers.ChoiceField(choices=User.AccountType.choices)

    # Optional for individual accounts only; admin role is strictly disallowed.
    preferred_role = serializers.ChoiceField(
        choices=[User.Role.PROVIDER, User.Role.REQUESTER],
        required=False,
        default=User.Role.REQUESTER,
    )

    # Optional contact & location fields
    phone_number = serializers.CharField(
        required=False, allow_blank=True, max_length=20, validators=[validate_phone_number]
    )
    city = serializers.CharField(required=False, allow_blank=True, max_length=100)
    district = serializers.CharField(required=False, allow_blank=True, max_length=100)
    state = serializers.CharField(required=False, allow_blank=True, max_length=100)
    postal_code = serializers.CharField(required=False, allow_blank=True, max_length=20)

    # Required when account_type == "organization"
    organization_name = serializers.CharField(required=False, allow_blank=True, max_length=200)
    organization_type = serializers.ChoiceField(
        choices=Organization.OrganizationType.choices,
        required=False,
        allow_blank=True,
    )

    def validate_email(self, value: str) -> str:
        email = value.strip().lower()
        if User.objects.filter(email=email).exists():
            raise serializers.ValidationError("An account with this email address already exists.")
        return email

    def validate(self, attrs):
        # Explicitly reject attempts to inject privileged fields via raw payloads.
        raw_role = self.initial_data.get("role")
        if raw_role and str(raw_role).lower() == User.Role.ADMIN:
            raise serializers.ValidationError({"role": "Administrator accounts cannot be self-registered."})

        if attrs["password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})

        temp_user = User(email=attrs["email"], full_name=attrs["full_name"])
        validate_password(attrs["password"], user=temp_user)

        if attrs["account_type"] == User.AccountType.ORGANIZATION:
            if not attrs.get("organization_name", "").strip():
                raise serializers.ValidationError(
                    {"organization_name": "Organization name is required for organization accounts."}
                )
            if not attrs.get("organization_type"):
                raise serializers.ValidationError(
                    {"organization_type": "Organization type is required for organization accounts."}
                )
        return attrs

    def create(self, validated_data):
        validated_data.pop("confirm_password")
        password = validated_data.pop("password")
        account_type = validated_data["account_type"]
        preferred_role = validated_data.pop("preferred_role", User.Role.REQUESTER)

        phone_number = validated_data.pop("phone_number", "").strip()
        city = validated_data.pop("city", "").strip()
        district = validated_data.pop("district", "").strip()
        state = validated_data.pop("state", "").strip()
        postal_code = validated_data.pop("postal_code", "").strip()
        org_name = validated_data.pop("organization_name", "").strip()
        org_type = validated_data.pop("organization_type", "")

        # Enforce role strictly on the backend.
        assigned_role = (
            User.Role.ORGANIZATION
            if account_type == User.AccountType.ORGANIZATION
            else preferred_role
        )

        with transaction.atomic():
            user = User.objects.create_user(
                email=validated_data["email"],
                password=password,
                full_name=validated_data["full_name"].strip(),
                account_type=account_type,
                role=assigned_role,
            )
            UserProfile.objects.create(
                user=user,
                phone_number=phone_number,
                city=city,
                district=district,
                state=state,
                postal_code=postal_code,
            )
            if account_type == User.AccountType.ORGANIZATION:
                org = Organization.objects.create(
                    owner=user,
                    name=org_name,
                    organization_type=org_type,
                    contact_email=user.email,
                    phone_number=phone_number,
                    city=city,
                    district=district,
                    state=state,
                    postal_code=postal_code,
                )
                OrganizationMembership.objects.create(
                    organization=org,
                    user=user,
                    role=OrganizationMembership.MemberRole.OWNER,
                    is_active=True,
                )
        return user


class LoginSerializer(serializers.Serializer):
    """Email + password login returning authenticated user instance."""

    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, style={"input_type": "password"})

    def validate(self, attrs):
        email = attrs["email"].strip().lower()
        password = attrs["password"]

        existing = User.objects.filter(email=email).first()
        if existing and existing.is_suspended and existing.check_password(password):
            raise serializers.ValidationError(
                "Your account has been suspended. Please contact platform support."
            )

        user = authenticate(
            request=self.context.get("request"),
            username=email,
            password=password,
        )
        if not user:
            raise serializers.ValidationError("Invalid email address or password.")
        if not user.is_active:
            raise serializers.ValidationError("This account is inactive.")
        if user.is_suspended:
            raise serializers.ValidationError(
                "Your account has been suspended. Please contact platform support."
            )

        attrs["user"] = user
        return attrs


class LogoutSerializer(serializers.Serializer):
    """Blacklist a SimpleJWT refresh token on logout."""

    refresh = serializers.CharField()

    def save(self, **kwargs):
        try:
            token = RefreshToken(self.validated_data["refresh"])
            token.blacklist()
        except TokenError as exc:
            raise serializers.ValidationError({"refresh": "Invalid or expired refresh token."}) from exc


class ProfileUpdateSerializer(serializers.Serializer):
    """Update authenticated user's name and profile fields (supports multipart avatar upload)."""

    full_name = serializers.CharField(required=False, max_length=150)
    avatar = serializers.ImageField(
        required=False, allow_null=True, validators=[validate_image_file]
    )
    phone_number = serializers.CharField(
        required=False, allow_blank=True, max_length=20, validators=[validate_phone_number]
    )
    bio = serializers.CharField(required=False, allow_blank=True, max_length=1000)
    address = serializers.CharField(required=False, allow_blank=True, max_length=255)
    city = serializers.CharField(required=False, allow_blank=True, max_length=100)
    district = serializers.CharField(required=False, allow_blank=True, max_length=100)
    state = serializers.CharField(required=False, allow_blank=True, max_length=100)
    postal_code = serializers.CharField(required=False, allow_blank=True, max_length=20)
    latitude = serializers.DecimalField(
        required=False, allow_null=True, max_digits=9, decimal_places=6
    )
    longitude = serializers.DecimalField(
        required=False, allow_null=True, max_digits=9, decimal_places=6
    )
    show_exact_address = serializers.BooleanField(required=False)

    def update(self, instance, validated_data):
        profile, _ = UserProfile.objects.get_or_create(user=instance)

        if "full_name" in validated_data:
            instance.full_name = validated_data.pop("full_name").strip()
            instance.save(update_fields=["full_name", "updated_at"])

        profile_fields = (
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
        updated_fields = []
        for field in profile_fields:
            if field in validated_data:
                setattr(profile, field, validated_data[field])
                updated_fields.append(field)

        if updated_fields:
            updated_fields.append("updated_at")
            profile.save(update_fields=updated_fields)

        instance.refresh_from_db()
        return instance


class ChangePasswordSerializer(serializers.Serializer):
    """Secure password change verifying current password and strength rules."""

    old_password = serializers.CharField(write_only=True, style={"input_type": "password"})
    new_password = serializers.CharField(write_only=True, style={"input_type": "password"})
    confirm_new_password = serializers.CharField(write_only=True, style={"input_type": "password"})

    def validate_old_password(self, value: str) -> str:
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value

    def validate(self, attrs):
        if attrs["new_password"] != attrs["confirm_new_password"]:
            raise serializers.ValidationError({"confirm_new_password": "New passwords do not match."})
        validate_password(attrs["new_password"], user=self.context["request"].user)
        return attrs

    def save(self, **kwargs):
        user = self.context["request"].user
        user.set_password(self.validated_data["new_password"])
        user.save(update_fields=["password", "updated_at"])
        return user
