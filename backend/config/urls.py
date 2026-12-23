"""Root URL configuration for ReUseLoop."""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from config.views import HealthCheckView

urlpatterns = [
    path("admin/", admin.site.urls),
    # Core health check
    path("api/health/", HealthCheckView.as_view(), name="api-health"),
    # OpenAPI schema & Swagger docs
    path("api/schema/", SpectacularAPIView.as_view(), name="api-schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="api-schema"), name="api-docs"),
    # Phase 2+: Auth, Organizations, Categories, Resources, Requests, Exchanges,
    # Matching, Wishlist, Reviews, Notifications, Analytics, and Reports routes
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
