from django.db import models
from django.contrib.auth.models import User

class UserProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="userprofile")
    google_provider_token = models.TextField(blank=True, null=True)
    google_refresh_token = models.TextField(blank=True, null=True)
    google_token_expiry = models.DateTimeField(null=True, blank=True)
    supabase_uid = models.CharField(max_length=255, blank=True, null=True)
    gmail_history_id = models.CharField(max_length=255, blank=True, null=True)
    gmail_watch_expiration = models.BigIntegerField(null=True, blank=True)
    assistant_id = models.CharField(max_length=100, blank=True, null=True)