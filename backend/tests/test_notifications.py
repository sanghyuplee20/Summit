import json
import base64
from unittest.mock import patch

from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from api.models import UserProfile, User


class GmailNotificationViewTest(APITestCase):
    def setUp(self):
        self.user = User.objects.create(username="testuser", email="test@example.com")
        self.profile = UserProfile.objects.create(user=self.user)
        self.url = reverse("gmail_notification")

    def test_missing_message_field(self):
        data = {}
        response = self.client.post(self.url, data, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Missing 'message' field", response.data.get("error", ""))

    def test_missing_data_in_message(self):
        data = {"message": {}}
        response = self.client.post(self.url, data, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Missing 'data' field", response.data.get("error", ""))

    def test_missing_email_address(self):
        notification = {"historyId": "12345"}
        encoded = base64.urlsafe_b64encode(json.dumps(notification).encode("utf-8")).decode("utf-8")
        data = {"message": {"data": encoded}}
        response = self.client.post(self.url, data, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("emailAddress missing", response.data.get("error", ""))

    @patch("api.notifications.fetch_history_since")
    @patch("api.notifications.fetch_emails_from_api")
    @patch("api.notifications.run_single_email_processing")
    def test_valid_notification_with_history(self, mock_run_single_email_processing, mock_fetch_emails_from_api, mock_fetch_history_since):
        notification = {
            "emailAddress": "test@example.com",
            "historyId": "67890"
        }
        encoded = base64.urlsafe_b64encode(json.dumps(notification).encode("utf-8")).decode("utf-8")
        data = {"message": {"data": encoded}}

        self.profile.gmail_history_id = "old_history"
        self.profile.save()

        new_message = {"id": "email_history_1"}
        mock_fetch_history_since.return_value = [new_message]

        response = self.client.post(self.url, data, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data.get("status"), "Triggered history-based email processing")

        mock_run_single_email_processing.assert_called_once_with(self.user.id, "email_history_1", self.profile.supabase_uid)