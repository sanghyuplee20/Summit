import logging
from datetime import datetime, timezone 

from django.http import StreamingHttpResponse
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from api.models import UserProfile
from api.tasks import run_email_processing
from services.fetch_gmail import setup_gmail_watch
from services.google_calendar import (
    list_calendars,
    list_upcoming_events,
    create_event,
    update_event,
    delete_event,
    create_summit_calendar,
    get_calendar_service
)
from datetime import datetime
from services.supabase_client import supabase
from services.chatbot.chat import handle_user_query, handle_user_query_stream

logger = logging.getLogger(__name__)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def save_token_view(request):
    provider_token = request.data.get("provider_token")
    refresh_token = request.data.get("refresh_token")
    supabase_uid = request.data.get("supabase_uid")

    user = request.user
    profile, created = UserProfile.objects.get_or_create(user=user)

    expires_at = request.data.get("expires_at")
    if expires_at is not None:
        ts = int(expires_at)
        if ts > 1e12:          # ms
            ts //= 1000
        profile.google_token_expiry = datetime.fromtimestamp(ts, tz=timezone.utc)
    
    if not provider_token:
        return Response({"error": "provider_token is required"}, status=400)
    
    user = request.user
    profile, created = UserProfile.objects.get_or_create(user=user)
    profile.google_provider_token = provider_token
    if refresh_token:
        profile.google_refresh_token = refresh_token
    if supabase_uid:
        profile.supabase_uid = supabase_uid
    profile.save()
    
    logger.info(f"UserProfile saved/updated for user {user.id}: created={created}, supabase_uid={supabase_uid}")
    
    watch_response = "Not an initial Login"
    if created:
        try:
            watch_response = setup_gmail_watch(user.id)
            profile.gmail_history_id = watch_response.get("historyId")
            profile.gmail_watch_expiration = watch_response.get("expiration")
            profile.save()
            logger.info("Gmail watch set up successfully: %s", watch_response)
            run_email_processing.delay(user.id, supabase_uid)
            logger.info("Initial inbox sync")
        except Exception as e:
            logger.exception("Failed to set up Gmail watch")
            return Response({"error": f"Token saved but watch setup failed: {str(e)}"}, status=500)
    
    # Test calendar access to ensure credentials are working
    calendar_status = {}
    try:
        # Check if the user needs a Summit calendar (new user)
        user_email = user.email
        logger.info(f"Checking if user {user_email} needs a Summit calendar")
        
        if user_email:
            if created:
                try:
                    logger.info("Creating Summit calendar for user")
                    service, supabase_uid = get_calendar_service(user.id)
                    summit_calendar_id = create_summit_calendar(service, user_email, supabase_uid)
                    logger.info(f"Created Summit calendar with ID: {summit_calendar_id}")
                    calendar_status["summit_calendar"] = f"Created dedicated Summit calendar with ID: {summit_calendar_id}"
                except Exception as e:
                    logger.exception("Failed to create Summit calendar")
                    calendar_status["summit_calendar_error"] = f"Error creating Summit calendar: {str(e)}"
        else:
            logger.warning("User email is not available, cannot check or create Summit calendar")
        
        # Just trying to list calendars will verify our credentials work
        calendars = list_calendars(user.id)
        calendar_status["calendar_verification"] = "Successfully verified Google Calendar access"
        calendar_status["calendar_count"] = len(calendars)
    except Exception as e:
        logger.exception("Failed to verify calendar access")
        calendar_status["calendar_verification"] = f"Error verifying calendar access: {str(e)}"
    
    return Response({
        "status": "Token saved and watch set up successfully",
        "watch_response": watch_response,
        "calendar_access": calendar_status
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def fetch_emails_view(request):
    user = request.user
    supabase_uid = user.userprofile.supabase_uid
    run_email_processing.delay(user.id, supabase_uid)
    return Response({"status": "Celery task initiated"})

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_calendars_view(request):
    user = request.user
    try:
        calendars = list_calendars(user.id)
        return Response({"calendars": calendars})
    except Exception as e:
        logger.exception("Failed to retrieve calendars")
        return Response({"error": str(e)}, status=500)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_events_view(request):
    user = request.user
    calendar_id = request.query_params.get('calendar_id', 'primary')
    max_results = int(request.query_params.get('max_results', 10))
    
    try:
        events = list_upcoming_events(user.id, calendar_id, max_results)
        return Response({"events": events})
    except Exception as e:
        logger.exception("Failed to retrieve events")
        return Response({"error": str(e)}, status=500)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_event_view(request):
    user = request.user
    
    # Extract event details from the request
    calendar_id = request.data.get('calendar_id', 'primary')
    summary = request.data.get('summary', '')
    location = request.data.get('location', '')
    description = request.data.get('description', '')
    start_datetime_str = request.data.get('start_datetime')
    end_datetime_str = request.data.get('end_datetime')
    attendees = request.data.get('attendees', [])
    reminders = request.data.get('reminders')
    
    # Validate required fields
    if not summary:
        return Response({"error": "Event summary is required"}, status=400)
    
    if not start_datetime_str or not end_datetime_str:
        return Response({"error": "Start and end times are required"}, status=400)
    
    try:
        # Convert datetime strings to datetime objects
        start_datetime = datetime.fromisoformat(start_datetime_str.replace('Z', '+00:00'))
        end_datetime = datetime.fromisoformat(end_datetime_str.replace('Z', '+00:00'))
        
        # Create the event
        event = create_event(
            user.id,
            calendar_id=calendar_id,
            summary=summary,
            location=location,
            description=description,
            start_datetime=start_datetime,
            end_datetime=end_datetime,
            attendees=attendees,
            reminders=reminders
        )
        
        return Response({"status": "Event created successfully", "event": event})
    except Exception as e:
        logger.exception("Failed to create event")
        return Response({"error": str(e)}, status=500)


@api_view(['PUT'])
@permission_classes([IsAuthenticated])
def update_event_view(request, event_id):
    user = request.user
    
    # Extract event details from the request
    calendar_id = request.data.get('calendar_id', 'primary')
    event_updates = {}
    
    # Add fields to update if provided
    if 'summary' in request.data:
        event_updates['summary'] = request.data['summary']
    
    if 'location' in request.data:
        event_updates['location'] = request.data['location']
    
    if 'description' in request.data:
        event_updates['description'] = request.data['description']
    
    if 'start_datetime' in request.data:
        start_datetime = datetime.fromisoformat(
            request.data['start_datetime'].replace('Z', '+00:00')
        )
        event_updates['start'] = {
            'dateTime': start_datetime,
            'timeZone': request.data.get('timezone', 'America/New_York')
        }
    
    if 'end_datetime' in request.data:
        end_datetime = datetime.fromisoformat(
            request.data['end_datetime'].replace('Z', '+00:00')
        )
        event_updates['end'] = {
            'dateTime': end_datetime,
            'timeZone': request.data.get('timezone', 'America/New_York')
        }
    
    if 'attendees' in request.data:
        event_updates['attendees'] = request.data['attendees']
    
    if 'reminders' in request.data:
        event_updates['reminders'] = request.data['reminders']
    
    try:
        # Update the event
        updated_event = update_event(user.id, event_id, calendar_id, **event_updates)
        return Response({"status": "Event updated successfully", "event": updated_event})
    except Exception as e:
        logger.exception("Failed to update event")
        return Response({"error": str(e)}, status=500)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_event_view(request, event_id):
    user = request.user
    calendar_id = request.query_params.get('calendar_id', 'primary')
    
    try:
        # Delete the event
        success = delete_event(user.id, event_id, calendar_id)
        if success:
            return Response({"status": "Event deleted successfully"})
        else:
            return Response({"error": "Failed to delete event"}, status=500)
    except Exception as e:
        logger.exception("Failed to delete event")
        return Response({"error": str(e)}, status=500)
      
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def chatbot_view(request):
    user = request.user
    data = request.data
    user_query = data.get("query")
    thread_id = data.get("thread_id")

    if not user_query:
        return Response({"error": "Missing 'query'"}, status=400)

    try:
        supabase_uid = getattr(user.userprofile, 'supabase_uid', None)
        if not supabase_uid:
            logger.error(f"Missing supabase_uid for user {user.id}")
            return Response({"error": "User profile configuration error."}, status=500)
        # respond with streaming
        return chatbot_api_response_value(user_query, supabase_uid, thread_id, True)
    
    except Exception as e:
        logger.exception("Error in chatbot_view while calling handle_user_query")
        return Response({"error": f"Internal server error: {str(e)}"}, status=500)
    
def chatbot_api_response_value(user_query, supabase_uid, thread_id, stream=True):
    if stream:
        thread_id, generator = handle_user_query_stream(user_query, supabase_uid, thread_id=thread_id)
        resp = StreamingHttpResponse(generator, content_type="text/event-stream")
        resp["Access-Control-Expose-Headers"] = "X-Thread-Id"
        resp["Cache-Control"]     = "no-cache"
        resp["X-Accel-Buffering"] = "no"
        resp["X-Thread-Id"] = thread_id
        return resp
    else:
        response_data = handle_user_query(user_query, supabase_uid, thread_id=thread_id)
        return Response(response_data, status=200)