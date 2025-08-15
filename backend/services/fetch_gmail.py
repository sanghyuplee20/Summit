from google.oauth2.credentials import Credentials
from google.auth.transport.requests import Request
from googleapiclient.discovery import build
from google.auth.exceptions import RefreshError
from googleapiclient.errors import HttpError
from django.conf import settings
from api.models import UserProfile

import logging
logger = logging.getLogger(__name__)

def fetch_emails_from_api(user_id):
    try:
        # Retrieve the user's profile and token from the database.
        try:
            profile = UserProfile.objects.get(user__id=user_id)
        except UserProfile.DoesNotExist:
            raise Exception("User profile not found.")

        provider_token = profile.google_provider_token
        if not provider_token:
            raise Exception("Google provider token is missing from profile.")

        # Build credentials using the token (and refresh token if stored).
        creds = refresh_credentials_if_needed(profile)

        print("Starting Gmail API call for user_id:", user_id)

        # Build the Gmail API service.
        service = build('gmail', 'v1', credentials=creds)

        emails = []
        try:
            # Initial fetch with a specified maxResults.
            response = service.users().messages().list(userId='me', maxResults=500).execute()
            emails.extend(response.get('messages', []))

            # Handle pagination if more results exist.
            while 'nextPageToken' in response:
                page_token = response['nextPageToken']
                response = service.users().messages().list(userId='me', pageToken=page_token, maxResults=500).execute()
                emails.extend(response.get('messages', []))
        except Exception as e:
            print(f"Error fetching emails for user id {user_id}: {e}")
            raise

        print("Gmail API call completed. Fetched emails:", emails)
        return emails
    except RefreshError as e:
        logger.error("Token refresh failed for user %s: %s", user_id, e)
        raise Exception("Token refresh failed; please reauthorize your Gmail account.")

def setup_gmail_watch(user_id):
    """
    Sets up a Gmail watch on the user's inbox so that Gmail sends notifications
    to the specified Pub/Sub topic when new emails arrive.
    """
    try:
        # Retrieve the user's profile containing Gmail tokens.
        profile = UserProfile.objects.get(user__id=user_id)
    except UserProfile.DoesNotExist:
        raise Exception("User profile not found.")

    if not profile.google_provider_token:
        raise Exception("Google provider token is missing from profile.")

    # Create a credentials object using the stored tokens.
    creds = refresh_credentials_if_needed(profile)
    # Build the Gmail API service.
    service = build("gmail", "v1", credentials=creds)

    # Create the watch request.
    watch_request = {
        "labelIds": ["INBOX"],  # Watch the Inbox label.
        "topicName": "projects/summit-gmail-fetch/topics/gmail-notifications"
    }

    # Call the Gmail API to set up the watch.
    response = service.users().watch(userId="me", body=watch_request).execute()

    profile.gmail_history_id = response["historyId"]
    profile.gmail_watch_expiration = int(response["expiration"])
    profile.save(update_fields=["gmail_history_id", "gmail_watch_expiration"])
    
    return response

# Example how email content can be retreived using email_id

def get_email_detail(user_id, email_id):
    profile = UserProfile.objects.get(user__id=user_id)
    provider_token = profile.google_provider_token
    if not provider_token:
        raise Exception("Google provider token is missing from profile.")
    
    creds = refresh_credentials_if_needed(profile)
    
    service = build('gmail', 'v1', credentials=creds)
    detail = service.users().messages().get(userId='me', id=email_id, format='full').execute()
    return detail

import base64

# def get_email_text(email_detail):
#     """
#     Extracts and decodes the plain text content from an email detail response.
#     """
#     payload = email_detail.get("payload", {})
    
#     # If the email is multipart, look for a text/plain part.
#     if "parts" in payload:
#         for part in payload["parts"]:
#             if part.get("mimeType") == "text/plain":
#                 data = part.get("body", {}).get("data")
#                 if data:
#                     # Decode the web-safe base64 encoded string.
#                     decoded_bytes = base64.urlsafe_b64decode(data.encode("ASCII"))
#                     return decoded_bytes.decode("utf-8")
#     else:
#         # If not multipart, try to decode the body directly.
#         data = payload.get("body", {}).get("data")
#         if data:
#             decoded_bytes = base64.urlsafe_b64decode(data.encode("ASCII"))
#             return decoded_bytes.decode("utf-8")
#     return None

def get_email_text(email_detail):
    """
    Extracts and decodes the plain text content from an email detail response,
    recursively searching through nested parts.
    """
    def extract_text_from_parts(parts):
        for part in parts:
            mime_type = part.get("mimeType", "")
            if mime_type == "text/plain":
                data = part.get("body", {}).get("data")
                if data:
                    try:
                        decoded_bytes = base64.urlsafe_b64decode(data.encode("ASCII"))
                        return decoded_bytes.decode("utf-8")
                    except Exception as e:
                        print(f"Decoding error: {e}")
            # If there are nested parts, search recursively.
            if "parts" in part:
                result = extract_text_from_parts(part["parts"])
                if result:
                    return result
        return None

    payload = email_detail.get("payload", {})
    # Check if the email is multipart
    if "parts" in payload:
        text = extract_text_from_parts(payload["parts"])
        if text:
            return text
    # If not multipart, try to decode the body directly.
    data = payload.get("body", {}).get("data")
    if data:
        try:
            decoded_bytes = base64.urlsafe_b64decode(data.encode("ASCII"))
            return decoded_bytes.decode("utf-8")
        except Exception as e:
            print(f"Decoding error: {e}")
    return None

def fetch_history_since(user_id, start_history_id):
    """
    Uses Gmail's history.list API to retrieve new messages added since start_history_id.
    Returns a list of new message objects.
    """
    try:
        profile = UserProfile.objects.get(user__id=user_id)
    except UserProfile.DoesNotExist:
        raise Exception("User profile not found.")

    if not profile.google_provider_token:
        raise Exception("Google provider token is missing from profile.")

    creds = refresh_credentials_if_needed(profile)

    service = build("gmail", "v1", credentials=creds)

    new_ids, seen, page_token, pages, max_pages = [], set(), None, 0, 50
    try:
        while True:
            response = service.users().history().list(
                userId="me",
                startHistoryId=start_history_id,
                labelId="INBOX",
                historyTypes=["messageAdded"],
                pageToken=page_token,
                maxResults=500
            ).execute()

            for record in response.get("history", []):
                for added in record.get("messagesAdded", []):
                    mid = added.get("message", {}).get("id")
                    if mid and mid not in seen:
                        new_ids.append({"id": mid})
                        seen.add(mid)

            page_token = response.get("nextPageToken")
            pages += 1
            if not page_token or pages >= max_pages:
                break

    except HttpError as err:
        if err.resp.status == 404:
            logger.warning(
                "HistoryId %s is stale for user %s – performing full sync",
                start_history_id, user_id
            )
            # full inbox pull
            response = service.users().messages().list(
                userId="me",
                labelIds=["INBOX"],
                maxResults=500
            ).execute()
            new_ids = response.get("messages", [])
            # reset stored historyId
            latest_profile = service.users().getProfile(userId="me").execute()
            profile.gmail_history_id = latest_profile.get("historyId")
            profile.save(update_fields=["gmail_history_id"])
        else:
            raise
    return new_ids

def refresh_credentials_if_needed(profile):
    """
    If the credentials are expired (or invalid), refresh them.
    If a new refresh token is returned, update the profile.
    Then return the (refreshed) Credentials object.
    """
    creds = Credentials(
        token=profile.google_provider_token,
        refresh_token=profile.google_refresh_token,
        token_uri="https://oauth2.googleapis.com/token",
        client_id=settings.GOOGLE_CLIENT_ID,
        client_secret=settings.GOOGLE_CLIENT_SECRET,
        expiry=profile.google_token_expiry,
    )
    
    from datetime import datetime, timedelta, timezone
    
    if (not creds.valid) or creds.expired or (
        creds.expiry and creds.expiry - timedelta(minutes=5) < datetime.now(timezone.utc)
    ):
        try:
            creds.refresh(Request())
        except Exception as e:
            print(f"Token refresh failed: {e}")
            raise Exception("Token refresh failed; please reauthorize your Gmail account.")
        # Update profile with new token and expiry.
        profile.google_provider_token = creds.token
        profile.google_token_expiry = creds.expiry
        # Sometimes Google returns a new refresh token; update if present.
        if creds.refresh_token and creds.refresh_token != profile.google_refresh_token:
            profile.google_refresh_token = creds.refresh_token
        profile.save(update_fields=[
            "google_provider_token", "google_token_expiry", "google_refresh_token"
        ])
        print("Credentials refreshed and user profile updated.")
    
    return creds