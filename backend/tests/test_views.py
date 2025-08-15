from unittest.mock import patch   
from datetime import datetime, timezone

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from api.models import UserProfile
from api import views

User = get_user_model()


def _factory():
    return APIRequestFactory()


class ViewsExtraCoverage(TestCase):
    def setUp(self):
        self.user = User.objects.create_user("u", "e@x.com", "pw")
        self.profile = UserProfile.objects.create(user=self.user, supabase_uid="su")
        self.f = _factory()

    # save_token_view existing user (created=False)
    def test_save_token_existing(self):
        with self.subTest("existing"):
            with self._patch_save_token():
                req = self.f.post(
                    "/token",
                    {"provider_token": "t"},
                    format="json",
                )
                force_authenticate(req, self.user)
                resp = views.save_token_view(req)
                self.assertEqual(resp.status_code, 200)
                self.assertEqual(resp.data["watch_response"], "Not an initial Login")

    # get_calendars success and failure
    def test_get_calendars(self):
        req = self.f.get("/cals")
        force_authenticate(req, self.user)
        with patch("api.views.list_calendars", return_value=[1, 2]):
            ok = views.get_calendars_view(req)
        self.assertEqual(ok.status_code, 200)
        with patch("api.views.list_calendars", side_effect=RuntimeError):
            err = views.get_calendars_view(req)
        self.assertEqual(err.status_code, 500)

    # get_events success path
    def test_get_events(self):
        req = self.f.get("/events", {"calendar_id": "c", "max_results": 5})
        force_authenticate(req, self.user)
        with patch("api.views.list_upcoming_events", return_value=[{"id": "e"}]):
            r = views.get_events_view(req)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["events"][0]["id"], "e")

    # create_event success and validation failures
    def test_create_event(self):
        good = {
            "calendar_id": "c",
            "summary": "s",
            "start_datetime": "2030-01-01T10:00:00Z",
            "end_datetime": "2030-01-01T11:00:00Z",
        }
        req = self.f.post("/ce", good, format="json")
        force_authenticate(req, self.user)
        with patch("api.views.create_event", return_value={"id": "evt"}):
            r = views.create_event_view(req)
        self.assertEqual(r.status_code, 200)
        bad1 = self.f.post("/ce", {}, format="json")
        force_authenticate(bad1, self.user)
        self.assertEqual(views.create_event_view(bad1).status_code, 400)

    # update_event success
    def test_update_event(self):
        data = {"summary": "new"}
        req = self.f.put("/up", data, format="json")
        force_authenticate(req, self.user)
        with patch("api.views.update_event", return_value={"id": "x"}) as up:
            resp = views.update_event_view(req, "x")
        up.assert_called_once()
        self.assertEqual(resp.status_code, 200)

    # delete_event success and failure
    def test_delete_event(self):
        req = self.f.delete("/del")
        force_authenticate(req, self.user)
        with patch("api.views.delete_event", return_value=True):
            self.assertEqual(views.delete_event_view(req, "e").status_code, 200)
        with patch("api.views.delete_event", return_value=False):
            self.assertEqual(views.delete_event_view(req, "e").status_code, 500)

    # chatbot_view branches
    def test_chatbot_view(self):
        # missing query
        req = self.f.post("/cb", {}, format="json")
        force_authenticate(req, self.user)
        self.assertEqual(views.chatbot_view(req).status_code, 400)
        # missing supabase_uid
        self.profile.supabase_uid = None
        self.profile.save()
        req2 = self.f.post("/cb", {"query": "hi"}, format="json")
        force_authenticate(req2, self.user)
        self.assertEqual(views.chatbot_view(req2).status_code, 500)
        # success stream
        self.profile.supabase_uid = "su"
        self.profile.save()
        def gen():
            yield b"data"
        with patch("api.views.handle_user_query_stream", return_value=("tid", gen())):
            req3 = self.f.post("/cb", {"query": "ok"}, format="json")
            force_authenticate(req3, self.user)
            resp = views.chatbot_view(req3)
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp["X-Thread-Id"], "tid")

    # chatbot_api_response_value non-stream
    def test_chatbot_api_response_value(self):
        with patch("api.views.handle_user_query", return_value={"ans": 1}):
            r = views.chatbot_api_response_value("q", "su", "tid", stream=False)
        self.assertEqual(r.status_code, 200)

    # helpers
    from contextlib import contextmanager
    @contextmanager
    def _patch_save_token(self):
        with patch("api.views.list_calendars", return_value=[]), \
             patch("api.views.setup_gmail_watch"), \
             patch("api.views.run_email_processing.delay"), \
             patch("api.views.get_calendar_service", return_value=(None, "su")):
            yield