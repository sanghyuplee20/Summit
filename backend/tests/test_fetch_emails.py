from datetime import timedelta, datetime, timezone
from unittest.mock import MagicMock, patch

from django.contrib.auth.models import User
from django.test import TestCase

import services.fetch_gmail as fg
from api.models import UserProfile


# ---------------------------------------------------------------------------
# helpers for faking google-client errors (used in fetch_history_since)
# ---------------------------------------------------------------------------
class _FakeResp:         # mimics httplib2.Response
    def __init__(self, status):
        self.status = status


class _FakeHttp404(Exception):  # looks like googleapiclient.errors.HttpError
    def __init__(self, status=404):
        self.resp = _FakeResp(status)


# ---------------------------------------------------------------------------
# test-suite
# ---------------------------------------------------------------------------
class FetchGmailExtraCoverage(TestCase):
    """Extra happy-path & edge-case tests aimed purely at bumping coverage."""

    def setUp(self):
        self.user = User.objects.create_user(
            username="cov-user", password="pw", email="x@y.z", id=77
        )
        self.profile = UserProfile.objects.create(
            user=self.user,
            supabase_uid="sup-77",
            google_provider_token="tok-old",
            google_refresh_token="ref-old",
            google_token_expiry=datetime.now(timezone.utc) - timedelta(days=1),  # expired
        )

    # --------------------------------------------------------------------- #
    # 1.  refresh_credentials_if_needed –– token refresh & profile update   #
    # --------------------------------------------------------------------- #
    @patch("services.fetch_gmail.Credentials")           # isolate google-lib
    @patch("services.fetch_gmail.settings", spec=True)   # supply fake secrets
    def test_refresh_credentials_updates_profile(
        self, fake_settings, cred_cls
    ):
        # arrange: credentials are expired ⇒ refresh() will fire
        fake_settings.GOOGLE_CLIENT_ID = "cid"
        fake_settings.GOOGLE_CLIENT_SECRET = "csec"

        cred_obj = MagicMock()
        cred_obj.valid = False
        cred_obj.expired = True
        cred_obj.expiry = datetime.now(timezone.utc) - timedelta(hours=1)
        cred_obj.token = "tok-new"
        cred_obj.refresh_token = "ref-new"

        cred_cls.return_value = cred_obj

        # act
        returned = fg.refresh_credentials_if_needed(self.profile)

        # assert
        cred_obj.refresh.assert_called_once()
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.google_provider_token, "tok-new")
        self.assertEqual(self.profile.google_refresh_token, "ref-new")
        self.assertIs(returned, cred_obj)  # same object handed back

    # --------------------------------------------------------------------- #
    # 2.  setup_gmail_watch –– happy-path, history_id & expiry persisted    #
    # --------------------------------------------------------------------- #
    @patch("services.fetch_gmail.build")
    @patch("services.fetch_gmail.refresh_credentials_if_needed")
    def test_setup_gmail_watch_stores_history_id(self, mock_refresh, mock_build):
        svc = MagicMock()
        watch_resp = {"historyId": "9001", "expiration": "1234567890"}
        svc.users().watch().execute.return_value = watch_resp
        mock_build.return_value = svc

        out = fg.setup_gmail_watch(self.user.id)

        self.assertEqual(out, watch_resp)
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.gmail_history_id, "9001")
        self.assertEqual(self.profile.gmail_watch_expiration, 1234567890)

    # --------------------------------------------------------------------- #
    # 3.  get_email_detail –– simply wires through to build().              #
    # --------------------------------------------------------------------- #
    @patch("services.fetch_gmail.build")
    @patch("services.fetch_gmail.refresh_credentials_if_needed")
    def test_get_email_detail(self, _, mock_build):
        svc = MagicMock()
        svc.users().messages().get().execute.return_value = {"id": "abc"}
        mock_build.return_value = svc

        out = fg.get_email_detail(self.user.id, "abc")
        self.assertEqual(out, {"id": "abc"})
        svc.users().messages().get.assert_called_with(
            userId="me", id="abc", format="full"
        )

    # --------------------------------------------------------------------- #
    # 4.  get_email_text –– multipart / nested extraction branch.           #
    # --------------------------------------------------------------------- #
    def test_get_email_text_nested_parts(self):
        b64 = fg.base64.urlsafe_b64encode(b"hi-nested").decode()
        detail = {
            "payload": {
                "parts": [
                    {
                        "mimeType": "multipart/alternative",
                        "parts": [
                            {"mimeType": "text/plain", "body": {"data": b64}}
                        ],
                    }
                ]
            }
        }
        self.assertEqual(fg.get_email_text(detail), "hi-nested")

    # --------------------------------------------------------------------- #
    # 5.  fetch_history_since –– a) normal pagination                       #
    # --------------------------------------------------------------------- #
    @patch("services.fetch_gmail.build")
    @patch("services.fetch_gmail.refresh_credentials_if_needed")
    def test_fetch_history_since_pagination(self, _, mock_build):
        page1 = {
            "history": [
                {"messagesAdded": [{"message": {"id": "m1"}}]},
                {"messagesAdded": [{"message": {"id": "m2"}}]},
            ],
            "nextPageToken": "next-1",
        }
        page2 = {
            "history": [
                {"messagesAdded": [{"message": {"id": "m2"}}]},  # duplicate
                {"messagesAdded": [{"message": {"id": "m3"}}]},
            ]
            # no token ⇒ stop
        }
        svc = MagicMock()
        svc.users().history().list().execute.side_effect = [page1, page2]
        mock_build.return_value = svc

        out = fg.fetch_history_since(self.user.id, "start-id")
        self.assertEqual(
            out, [{"id": "m1"}, {"id": "m2"}, {"id": "m3"}]
        )

    # --------------------------------------------------------------------- #
    # 6.  fetch_history_since –– b) 404 ⇒ full sync branch (+ profile updt) #
    # --------------------------------------------------------------------- #
    @patch("services.fetch_gmail.HttpError", _FakeHttp404)  # swap real error
    @patch("services.fetch_gmail.build")
    @patch("services.fetch_gmail.refresh_credentials_if_needed")
    def test_fetch_history_since_stale_history_id_fallback(
        self, _mock_refresh, mock_build
    ):
        # history().list().execute raises 404 once
        svc = MagicMock()
        svc.users().history().list().execute.side_effect = _FakeHttp404()

        # The full inbox pull we expect when 404 happens
        svc.users().messages().list().execute.return_value = {
            "messages": [{"id": "z1"}]
        }
        svc.users().getProfile().execute.return_value = {"historyId": "new-hid"}
        mock_build.return_value = svc

        result = fg.fetch_history_since(self.user.id, "old-hid")

        self.assertEqual(result, [{"id": "z1"}])
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.gmail_history_id, "new-hid")

    def setUp(self):
        self.user = User.objects.create_user("edge", "e@x.com", "pw", id=66)
        self.profile = UserProfile.objects.create(
            user=self.user,
            supabase_uid="sup-edge",
            google_provider_token="tok",
            google_refresh_token="ref",
            google_token_expiry=datetime.now(timezone.utc) + timedelta(hours=2),  # still valid
        )

    # --------------------------------------------------------------------- #
    # 1. refresh_credentials_if_needed –– happy but *no* refresh branch     #
    # --------------------------------------------------------------------- #
    @patch("services.fetch_gmail.Credentials")
    @patch("services.fetch_gmail.settings", spec=True)
    def test_refresh_credentials_skips_refresh(self, fake_settings, cred_cls):
        fake_settings.GOOGLE_CLIENT_ID = "cid"
        fake_settings.GOOGLE_CLIENT_SECRET = "csec"

        cred_obj = MagicMock()
        cred_obj.valid = True
        cred_obj.expired = False
        cred_obj.expiry = self.profile.google_token_expiry  # plenty of time left
        cred_cls.return_value = cred_obj

        returned = fg.refresh_credentials_if_needed(self.profile)

        cred_obj.refresh.assert_not_called()  # <–– this branch was not hit before
        self.assertIs(returned, cred_obj)

    # --------------------------------------------------------------------- #
    # 2. refresh_credentials_if_needed –– refresh raises ⇒ propagated       #
    # --------------------------------------------------------------------- #
    @patch("services.fetch_gmail.Credentials")
    @patch("services.fetch_gmail.settings", spec=True)
    def test_refresh_credentials_error_path(self, fake_settings, cred_cls):
        fake_settings.GOOGLE_CLIENT_ID = "cid"
        fake_settings.GOOGLE_CLIENT_SECRET = "csec"

        cred_obj = MagicMock()
        cred_obj.valid = False
        cred_obj.expired = True
        cred_obj.expiry = datetime.now(timezone.utc) - timedelta(hours=1)
        cred_obj.refresh.side_effect = RuntimeError("boom")
        cred_cls.return_value = cred_obj

        with self.assertRaises(Exception):  # wrapper converts to generic Exception
            fg.refresh_credentials_if_needed(self.profile)

    # --------------------------------------------------------------------- #
    # 3. get_email_text –– decoding error branch returns None               #
    # --------------------------------------------------------------------- #
    def test_get_email_text_bad_base64(self):
        bad_b64 = "!!not-base64!!"
        detail = {"payload": {"body": {"data": bad_b64}}}
        self.assertIsNone(fg.get_email_text(detail))  # prints “Decoding error: …”

    # --------------------------------------------------------------------- #
    # 4. fetch_emails_from_api –– multi-page loop + log on exception        #
    # --------------------------------------------------------------------- #
    @patch("services.fetch_gmail.build")
    @patch("services.fetch_gmail.refresh_credentials_if_needed")
    def test_fetch_emails_pagination_and_error(self, _mock_refresh, mock_build):
        # a) successful pagination to hit the loop again
        svc_ok = MagicMock()
        svc_ok.users().messages().list().execute.side_effect = [
            {"messages": [{"id": "a"}], "nextPageToken": "t1"},
            {"messages": [{"id": "b"}]},  # no token => exit
        ]
        mock_build.return_value = svc_ok
        msgs = fg.fetch_emails_from_api(self.user.id)
        self.assertEqual(msgs, [{"id": "a"}, {"id": "b"}])

        # b) same call but API blows up inside try-block ⇒ reraises
        svc_err = MagicMock()
        svc_err.users().messages().list().execute.side_effect = RuntimeError("API down")
        mock_build.return_value = svc_err
        with self.assertRaises(RuntimeError):
            fg.fetch_emails_from_api(self.user.id)