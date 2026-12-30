"""Root URL configuration for ReUseLoop."""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from config.views import HealthCheckView

urlpatterns = [
    path("admin/", admin.site.urls),
    # Core health check
    path("api/health/", HealthCheckView.as_view(), name="api-health"),
    # OpenAPI schema & Swagger docs
    path("api/schema/", SpectacularAPIView.as_view(), name="api-schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="api-schema"), name="api-docs"),
    # Phase 2: Authentication, User Profiles & Organizations
    path("api/auth/", include("accounts.urls")),
    path("api/organizations/", include("organizations.urls")),
    # Phase 3: Categories & Resources
    path("api/categories/", include("categories.urls")),
    path("api/resources/", include("resources.urls")),
    # Phase 5: Resource Request Board & Intelligent Matching Engine
    path("api/requests/", include("resource_requests.urls")),
    path("api/matching/", include("matching.urls")),
    # Phase 6: Exchange Workflows & Transactional Reservations
    path("api/exchanges/", include("exchanges.urls")),
    # Phase 7+: Wishlist, Reviews, Notifications, Analytics, Reports
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
