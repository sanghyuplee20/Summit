from datetime import datetime
from django.test import TestCase
from django.contrib.auth import get_user_model
from unittest.mock import patch, MagicMock

from api.models import UserProfile
import services.google_calendar as gc

User = get_user_model()

class GoogleCalendarSimpleTest(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username="u", password="p", email="u@example.com")
        self.profile = UserProfile.objects.create(
            user=self.user,
            supabase_uid="suid",
            google_provider_token="tok",
            google_refresh_token="ref"
        )

    @patch("services.google_calendar.Credentials")
    @patch("services.google_calendar.Request")
    def test_refresh_credentials_if_needed_no_refresh(self, mock_request, mock_creds_cls):
        cred = MagicMock(valid=True, expired=False)
        mock_creds_cls.return_value = cred
        out = gc.refresh_credentials_if_needed(self.profile)
        self.assertIs(out, cred)

    @patch("services.google_calendar.Credentials")
    @patch("services.google_calendar.Request")
    def test_refresh_credentials_if_needed_with_refresh(self, mock_request, mock_creds_cls):
        cred = MagicMock(valid=False, expired=True)
        def do_refresh(req): setattr(cred, "token", "newtok")
        cred.refresh = do_refresh
        cred.refresh_token = "newref"
        mock_creds_cls.return_value = cred

        out = gc.refresh_credentials_if_needed(self.profile)
        self.assertEqual(self.profile.google_provider_token, "newtok")
        self.assertIs(out, cred)

    @patch("services.google_calendar.build")
    @patch("services.google_calendar.refresh_credentials_if_needed")
    def test_get_calendar_service_success(self, mock_refresh, mock_build):
        mock_refresh.return_value = "creds_obj"
        mock_build.return_value = "svc"
        svc, suid = gc.get_calendar_service(self.user.id)
        self.assertEqual(svc, "svc")
        self.assertEqual(suid, self.profile.supabase_uid)

    def test_get_calendar_service_missing_profile(self):
        with self.assertRaises(Exception):
            gc.get_calendar_service(999)

    @patch("services.google_calendar.get_calendar_service")
    def test_list_calendars(self, mock_gcs):
        svc = MagicMock()
        svc.calendarList().list().execute.return_value = {"items": ["c1","c2"]}
        mock_gcs.return_value = (svc, "suid")
        items = gc.list_calendars(self.user.id)
        self.assertEqual(items, ["c1","c2"])

    @patch("services.google_calendar.get_calendar_service")
    @patch("services.google_calendar.get_preferred_calendar_id")
    def test_list_upcoming_events(self, mock_pref, mock_gcs):
        svc = MagicMock()
        svc.events().list().execute.return_value = {"items": ["e1"]}
        mock_gcs.return_value = (svc, "suid")
        # when calendar_id passed
        ev = gc.list_upcoming_events(self.user.id, calendar_id="calX", max_results=1)
        self.assertEqual(ev, ["e1"])
        # when calendar_id None
        mock_pref.return_value = "calY"
        ev2 = gc.list_upcoming_events(self.user.id, calendar_id=None, max_results=2)
        self.assertEqual(ev2, ["e1"])

    @patch("services.google_calendar.get_calendar_service")
    @patch("services.google_calendar.get_preferred_calendar_id")
    def test_create_event(self, mock_pref, mock_gcs):
        svc = MagicMock()
        svc.events().insert().execute.return_value = {"id": "ev1"}
        mock_gcs.return_value = (svc, "suid")
        # no calendar_id then use preferred
        mock_pref.return_value = "calZ"
        res = gc.create_event(
            self.user.id,
            calendar_id=None,
            summary="S",
            location="L",
            description="D",
            start_datetime=datetime(2025,5,1,12,0),
            end_datetime=datetime(2025,5,1,13,0),
            attendees=[{"email":"a@e"}],
            reminders={"useDefault":True}
        )
        self.assertEqual(res, {"id":"ev1"})

    @patch("services.google_calendar.get_calendar_service")
    @patch("services.google_calendar.get_preferred_calendar_id")
    def test_update_event(self, mock_pref, mock_gcs):
        svc = MagicMock()
        svc.events().get().execute.return_value = {"id":"ev2","start":{},"end":{}}
        svc.events().update().execute.return_value = {"id": "ev2-upd"}
        mock_gcs.return_value = (svc, "suid")
        mock_pref.return_value = "calP"
        res = gc.update_event(
            self.user.id,
            event_id="ev2",
            calendar_id=None,
            summary="NewSum",
            start={"dateTime": datetime(2025,5,2,9,0), "timeZone": "America/New_York"}
        )
        self.assertEqual(res, {"id":"ev2-upd"})

    @patch("services.google_calendar.get_calendar_service")
    @patch("services.google_calendar.get_preferred_calendar_id")
    def test_delete_event_success_and_failure(self, mock_pref, mock_gcs):
        svc = MagicMock()
        # success path
        svc.events().delete().execute.return_value = None
        mock_gcs.return_value = (svc, "suid")
        mock_pref.return_value = "calD"
        ok = gc.delete_event(self.user.id, "ev3", calendar_id=None)
        self.assertTrue(ok)
        # failure path
        svc.events().delete().execute.side_effect = Exception("boom")
        bad = gc.delete_event(self.user.id, "ev3", calendar_id=None)
        self.assertFalse(bad)

    @patch("services.google_calendar.get_calendar_service")
    @patch("services.google_calendar.create_summit_calendar")
    def test_get_preferred_calendar_id(self, mock_create, mock_gcs):
        # when user.email present then calls through to create_summit_calendar
        mock_gcs.return_value = ("svc","suid")
        mock_create.return_value = "calNew"
        pid = gc.get_preferred_calendar_id(self.user.id)
        self.assertEqual(pid, "calNew")
        # simulate missing email on profile.user
        self.user.email = ""
        self.user.save()
        pid2 = gc.get_preferred_calendar_id(self.user.id)
        self.assertEqual(pid2, "primary")