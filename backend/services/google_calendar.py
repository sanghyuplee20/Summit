import os
import json
import pickle
import traceback
from services.supabase_client import supabase
from googleapiclient.discovery import build
from google.auth.transport.requests import Request
from google_auth_oauthlib.flow import InstalledAppFlow
from googleapiclient.errors import HttpError
from datetime import datetime, timedelta
from google.oauth2.credentials import Credentials

from django.conf import settings
from api.models import UserProfile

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
    )
    
    if not creds.valid or creds.expired:
        try:
            creds.refresh(Request())
            # Update profile with new access token.
            profile.google_provider_token = creds.token
            # Sometimes Google returns a new refresh token; update if present.
            if creds.refresh_token and creds.refresh_token != profile.google_refresh_token:
                profile.google_refresh_token = creds.refresh_token
            profile.save()
            print("Credentials refreshed and user profile updated.")
        except Exception as e:
            print(f"Token refresh failed: {e}")
            raise Exception("Token refresh failed; please reauthorize your Google account.")
    
    return creds

def get_calendar_service(user_id):
    """
    Get an authorized Google Calendar API service instance.
    
    Args:
        user_id: The ID of the user for whom to set up the service.
        
    Returns:
        A Google Calendar API service object.
    """
    try:
        # Retrieve the user's profile containing Google tokens.
        profile = UserProfile.objects.get(user__id=user_id)
    except UserProfile.DoesNotExist:
        raise Exception("User profile not found.")

    if not profile.google_provider_token:
        raise Exception("Google provider token is missing from profile.")

    # Create a credentials object using the stored tokens and refresh if needed.
    creds = refresh_credentials_if_needed(profile)

    print("Starting Google Calendar API call for user_id:", user_id)
    
    # Build the Google Calendar API service.
    service = build("calendar", "v3", credentials=creds)
    print("Google Calendar API service built successfully.")
    return service, profile.supabase_uid

def create_summit_calendar(service, user_email, supabase_uid=None):
    """
    Create a dedicated 'Summit' calendar for the user if one doesn't already exist.
    Updates the user's profile in Supabase with the calendar ID if supabase_uid is provided.
    Returns the ID of the Summit calendar.
    """
    calendar_id = None
    try:
        # Check if a Summit calendar already exists
        print(f"Checking for existing 'Summit' calendar for user {user_email}...")
        calendars = service.calendarList().list().execute()
        for calendar in calendars.get('items', []):
            if calendar.get('summary') == 'Summit':
                calendar_id = calendar['id']
                print(f"Found existing Summit calendar with ID: {calendar_id}")
                break 

        # No Summit calendar exists, so create one
        if not calendar_id:
            print(f"No 'Summit' calendar found for {user_email}. Creating one...")
            calendar_body = {
                'summary': 'Summit',
                'description': 'Your dedicated calendar for Summit app events',
                'timeZone': 'America/New_York'
            }
            created_calendar = service.calendars().insert(body=calendar_body).execute()
            calendar_id = created_calendar['id']
            print(f"Created new Summit calendar with ID: {calendar_id}")

        if calendar_id and supabase_uid:
            print(f"Attempting to update profile for supabase_uid {supabase_uid} with calendar_id {calendar_id}")
            update_response = supabase.table('profiles') \
                                .update({'preferred_calendar_id': calendar_id}) \
                                .eq('id', supabase_uid) \
                                .execute()


        return calendar_id

    except Exception as e:
        print(f"Error creating Summit calendar: {e}")
        print(traceback.format_exc())
        raise

def get_preferred_calendar_id(user_id):
    """
    Gets the user's preferred calendar ID.
    If no preferred calendar is set, creates a Summit calendar.
    
    Args:
        user_id: The ID of the user.
        
    Returns:
        The ID of the preferred calendar.
    """
    try:
        # Get the user's email from Django UserProfile
        profile = UserProfile.objects.get(user__id=user_id)
        user_email = profile.user.email
        
        if not user_email:
            print("User email not found, falling back to primary calendar")
            return 'primary'
        
        # Create or get Summit calendar
        service, supabase_uid = get_calendar_service(user_id)
        calendar_id = create_summit_calendar(service, user_email, supabase_uid)
        
        return calendar_id
    except Exception as e:
        print(f"Error getting preferred calendar ID: {e}")
        print(traceback.format_exc())
        # Fallback to primary calendar
        return 'primary'

def list_calendars(user_id):
    """
    List all calendars available to the user.
    
    Args:
        user_id: The ID of the user.
        
    Returns:
        A list of calendar resources.
    """
    service, _ = get_calendar_service(user_id)
    
    # Call the Calendar API to get the list of calendars
    calendar_list = service.calendarList().list().execute()
    return calendar_list.get('items', [])

def list_upcoming_events(user_id, calendar_id=None, max_results=10):
    """
    Lists the user's upcoming events from the specified calendar.
    
    Args:
        user_id: The ID of the user.
        calendar_id: The ID of the calendar to fetch events from. Defaults to preferred calendar.
        max_results: The maximum number of events to return. Defaults to 10.
        
    Returns:
        A list of upcoming event resources.
    """
    service, _ = get_calendar_service(user_id)
    
    # Use preferred calendar if none specified
    if calendar_id is None:
        calendar_id = get_preferred_calendar_id(user_id)
    
    # Get the current time in RFC3339 timestamp format
    now = datetime.utcnow().isoformat() + 'Z'  # 'Z' indicates UTC time
    
    # Call the Calendar API to get upcoming events
    events_result = service.events().list(
        calendarId=calendar_id,
        timeMin=now,
        maxResults=max_results,
        singleEvents=True,
        orderBy='startTime'
    ).execute()
    
    return events_result.get('items', [])

def create_event(user_id, calendar_id=None, summary='', location='', description='', 
                 start_datetime=None, end_datetime=None, attendees=None, reminders=None):
    """
    Creates a new event in the user's calendar.
    
    Args:
        user_id: The ID of the user.
        calendar_id: The ID of the calendar to create the event in. Defaults to preferred calendar.
        summary: The title of the event.
        location: The location of the event.
        description: A description of the event.
        start_datetime: The start time as a datetime object.
        end_datetime: The end time as a datetime object.
        attendees: A list of dictionaries with attendee information (must contain 'email').
        reminders: A dictionary specifying notification settings.
        
    Returns:
        The created event resource.
    """
    service, _ = get_calendar_service(user_id)
    
    # Use preferred calendar if none specified
    if calendar_id is None:
        calendar_id = get_preferred_calendar_id(user_id)
    
    # Default reminders if not provided
    if reminders is None:
        reminders = {
            'useDefault': True
        }
    
    # Create event body
    event = {
        'summary': summary,
        'location': location,
        'description': description,
        'start': {
            'dateTime': start_datetime.isoformat() if start_datetime else None,
            'timeZone': 'America/New_York',  # Default timezone, can be made configurable
        },
        'end': {
            'dateTime': end_datetime.isoformat() if end_datetime else None,
            'timeZone': 'America/New_York',  # Default timezone, can be made configurable
        },
        'reminders': reminders,
    }
    
    # Add attendees if provided
    if attendees:
        event['attendees'] = attendees
    
    # Call the Calendar API to insert the event
    created_event = service.events().insert(calendarId=calendar_id, body=event).execute()
    return created_event

def update_event(user_id, event_id, calendar_id=None, **event_updates):
    """
    Updates an existing event in the user's calendar.
    
    Args:
        user_id: The ID of the user.
        event_id: The ID of the event to update.
        calendar_id: The ID of the calendar containing the event. Defaults to preferred calendar.
        **event_updates: Keyword arguments for fields to update.
        
    Returns:
        The updated event resource.
    """
    service, _ = get_calendar_service(user_id)
    
    # Use preferred calendar if none specified
    if calendar_id is None:
        calendar_id = get_preferred_calendar_id(user_id)
    
    # First, get the existing event
    event = service.events().get(calendarId=calendar_id, eventId=event_id).execute()
    
    # Update the specified fields
    for key, value in event_updates.items():
        if key in ['start', 'end'] and 'dateTime' in value:
            # Handle datetime conversions for start and end times
            event[key]['dateTime'] = value['dateTime'].isoformat() if hasattr(value['dateTime'], 'isoformat') else value['dateTime']
            if 'timeZone' in value:
                event[key]['timeZone'] = value['timeZone']
        else:
            event[key] = value
    
    # Call the Calendar API to update the event
    updated_event = service.events().update(calendarId=calendar_id, eventId=event_id, body=event).execute()
    return updated_event

def delete_event(user_id, event_id, calendar_id=None):
    """
    Deletes an event from the user's calendar.
    
    Args:
        user_id: The ID of the user.
        event_id: The ID of the event to delete.
        calendar_id: The ID of the calendar containing the event. Defaults to preferred calendar.
        
    Returns:
        True if deletion was successful, False otherwise.
    """
    service, _ = get_calendar_service(user_id)
    
    # Use preferred calendar if none specified
    if calendar_id is None:
        calendar_id = get_preferred_calendar_id(user_id)
    
    try:
        # Call the Calendar API to delete the event
        service.events().delete(calendarId=calendar_id, eventId=event_id).execute()
        return True
    except Exception as e:
        print(f"Error deleting event: {e}")
        return False 