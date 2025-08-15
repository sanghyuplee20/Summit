import importlib
import jwt
from types import SimpleNamespace
from unittest.mock import patch

from django.test import TestCase, override_settings
from rest_framework.exceptions import AuthenticationFailed
from django.contrib.auth import get_user_model


def _load_auth_module():
    for path in (
        "api.authentication.supabase_jwt_auth",  # first try the path you attempted
        "api.authentication",                    # or the parent if class lives there
        "services.supabase_jwt_auth",            # fallback used in previous answer
    ):
        try:
            return importlib.import_module(path)
        except ModuleNotFoundError:
            continue
    raise ImportError("SupabaseJWTAuthentication module not found")


auth_mod = _load_auth_module()
AuthClass = auth_mod.SupabaseJWTAuthentication
User = get_user_model()


class SupabaseJWTAuthTests(TestCase):
    jwt_secret = {"SUPABASE_JWT_SECRET": "top-secret"}

    def _request(self, header=None):
        return SimpleNamespace(headers={"Authorization": header} if header else {})

    def test_no_header(self):
        self.assertIsNone(AuthClass().authenticate(self._request()))

    def test_bad_header_format(self):
        with self.assertRaises(AuthenticationFailed):
            AuthClass().authenticate(self._request("BadHeader"))

    @override_settings(**jwt_secret)
    @patch.object(auth_mod.jwt, "decode", side_effect=jwt.ExpiredSignatureError)
    def test_expired_token(self, _patched):
        with self.assertRaises(AuthenticationFailed):
            AuthClass().authenticate(self._request("Bearer dead.token"))

    @override_settings(**jwt_secret)
    @patch.object(auth_mod.jwt, "decode", side_effect=jwt.InvalidTokenError("bad"))
    def test_invalid_token(self, _patched):
        with self.assertRaises(AuthenticationFailed):
            AuthClass().authenticate(self._request("Bearer bad.token"))

    @override_settings(**jwt_secret)
    @patch.object(auth_mod, "jwt")
    def test_missing_sub_claim(self, jwt_lib):
        jwt_lib.decode.return_value = {"email": "x@y.z"}
        with self.assertRaises(AuthenticationFailed):
            AuthClass().authenticate(self._request("Bearer good.token"))

    @override_settings(**jwt_secret)
    @patch.object(auth_mod, "jwt")
    def test_valid_token_user_creation_and_reuse(self, jwt_lib):
        payload = {"sub": "uid-123", "email": "u@ex.com"}
        jwt_lib.decode.return_value = payload

        req = self._request("Bearer live.token")
        user1, token1 = AuthClass().authenticate(req)
        self.assertEqual(user1.username, "uid-123")
        self.assertEqual(token1, "live.token")

        user2, _ = AuthClass().authenticate(req)
        self.assertEqual(user1.pk, user2.pk)
        self.assertEqual(User.objects.count(), 1)