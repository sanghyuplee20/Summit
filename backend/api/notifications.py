import base64
import json
import logging

from django.views.decorators.csrf import csrf_exempt
from rest_framework.decorators import api_view
from rest_framework.response import Response

from services.supabase_client import supabase
from api.models import UserProfile
from api.tasks import run_single_email_processing, run_email_processing
from services.fetch_gmail import fetch_history_since, fetch_emails_from_api


logger = logging.getLogger(__name__)

@csrf_exempt
@api_view(['POST'])
def gmail_notification_view(request):
    logger.info("Received POST request at gmail_notification_view")
    try:
        envelope = request.data
        if not envelope or 'message' not in envelope:
            logger.error("Invalid Pub/Sub message: missing 'message' field. Envelope: %s", envelope)
            return Response({"error": "Missing 'message' field"}, status=400)
        
        message = envelope['message']
        if 'data' not in message:
            logger.error("Invalid Pub/Sub message: missing 'data' field. Message: %s", message)
            return Response({"error": "Missing 'data' field in message"}, status=400)
        
        decoded_data = base64.urlsafe_b64decode(message['data']).decode('utf-8')
        notification_data = json.loads(decoded_data)
        logger.debug("Notification data JSON: %s", notification_data)

        email_address = notification_data.get('emailAddress')
        if not email_address:
            logger.error("Invalid notification payload: 'emailAddress' missing. Data: %s", notification_data)
            return Response({"error": "emailAddress missing in notification"}, status=400)

        current_history_id = notification_data.get('historyId')
        messages_added = notification_data.get('messagesAdded') or notification_data.get('messages')
        
        profiles = UserProfile.objects.filter(user__email=email_address)
        if not profiles.exists():
            logger.info("No user found with email: %s", email_address)
            return Response({"status": "No matching user found"}, status=200)
        
        if messages_added: 
            for profile in profiles:
                # Check if email parsing is enabled for the user.
                resp = supabase.table("profiles") \
                    .select("email_parsing_enabled") \
                    .eq("id", profile.supabase_uid) \
                    .execute()
                enabled = True
                if resp.data:
                    enabled = resp.data[0].get("email_parsing_enabled", True)
                if not enabled:
                    logger.info(
                        f"Email parsing disabled for user {profile.user.email}, skipping."
                    )
                    continue

                # Update the stored history ID with the current one from the notification.
                profile.gmail_history_id = current_history_id
                profile.save()

                for message_wrapper in messages_added:
                    message = message_wrapper.get("message", {})
                    email_id = message.get("id")
                    if email_id:
                        logger.info("Triggering processing for new email %s for user %s (direct)", email_id, profile.user.email)
                        run_single_email_processing(profile.user.id, email_id, profile.supabase_uid)
                    else:
                        logger.warning("Message item missing 'id': %s", message_wrapper)
            return Response({"status": "Triggered processing for new emails"}, status=200)
        else:
            # No detailed messages; use the history API.
            logger.info("Notification contains only historyId. Using history API for user %s", email_address)
            for profile in profiles:
                stored_history = profile.gmail_history_id
                if stored_history:
                    try:
                        new_ids = fetch_history_since(profile.user.id, stored_history)
                        logger.info("Fetched %d new messages from history for user %s", len(new_ids), profile.user.email)
                    except Exception as e:
                        logger.error("Error fetching history for user %s: %s", profile.user.email, e)
                        new_ids = []
                else:
                    logger.info("No stored history for user %s. Fetching full inbox.", profile.user.email)
                    new_ids = fetch_emails_from_api(profile.user.id)
                
                # Update the stored history ID with the current one from the notification.
                profile.gmail_history_id = current_history_id
                profile.save()

                # Process each new message retrieved from history.
                for message in new_ids:
                    email_id = message.get("id")
                    if email_id:
                        logger.info("Triggering processing for new email %s for user %s (from history API)", email_id, profile.user.email)
                        run_single_email_processing(profile.user.id, email_id, profile.supabase_uid)
            return Response({"status": "Triggered history-based email processing"}, status=200)

    except Exception as e:
        logger.exception("Error handling Gmail notification")
        return Response({"error": str(e)}, status=500)