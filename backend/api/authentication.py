import jwt
from django.conf import settings
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed
from django.contrib.auth import get_user_model

User = get_user_model()

class SupabaseJWTAuthentication(BaseAuthentication):
    def authenticate(self, request):
        auth_header = request.headers.get('Authorization')
        if not auth_header:
            return None  # No token provided

        parts = auth_header.split()
        if len(parts) != 2 or parts[0].lower() != 'bearer':
            raise AuthenticationFailed("Invalid Authorization header format")

        token = parts[1]
        try:
            payload = jwt.decode(token, settings.SUPABASE_JWT_SECRET, algorithms=["HS256"],audience="authenticated")
            print("Decoded JWT payload:", payload)
        except jwt.ExpiredSignatureError:
            raise AuthenticationFailed("Token has expired")
        except jwt.InvalidTokenError as e:
            print("JWT decode error:", e)
            raise AuthenticationFailed("Invalid token")

        # For example, assume the token’s "sub" claim is the unique user ID.
        user_id = payload.get("sub")
        if not user_id:
            raise AuthenticationFailed("Invalid token: subject missing")

        # Retrieve or create the Django user.
        user, created = User.objects.get_or_create(username=user_id, defaults={"email": payload.get("email", "")})
        # Optionally, you can update user fields if needed.

        return (user, token)