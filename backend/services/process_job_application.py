from datetime import datetime
from enum import Enum
from services.supabase_client import supabase
import logging
from django.contrib.auth.models import User
from api.models import UserProfile
from services.google_calendar import create_event, update_event, delete_event, get_preferred_calendar_id

logger = logging.getLogger(__name__)

# Create an enum for application statuses with ordering
class ApplicationStatus(Enum):
    APPLIED = 1
    OA = 2  # Online Assessment
    INTERVIEW = 3
    OFFER = 4
    REJECTION = 5
    OTHER = 0  # Special case with no specific ordering

    @classmethod
    def from_string(cls, status_str):
        """Convert string status to enum value"""
        mapping = {
            "Applied": cls.APPLIED,
            "OA": cls.OA,
            "Interview": cls.INTERVIEW,
            "Offer": cls.OFFER,
            "Rejection": cls.REJECTION,
            "Other": cls.OTHER
        }
        return mapping.get(status_str, cls.OTHER)
    
    @classmethod
    def to_string(cls, status_enum):
        """Convert enum value to string status"""
        mapping = {
            cls.APPLIED: "Applied",
            cls.OA: "OA",
            cls.INTERVIEW: "Interview",
            cls.OFFER: "Offer",
            cls.REJECTION: "Rejection",
            cls.OTHER: "Other"
        }
        return mapping.get(status_enum, "Other")
    
    @classmethod
    def is_greater_status(cls, new_status_str, old_status_str):
        """Check if new status is 'greater' than old status"""
        new_status = cls.from_string(new_status_str)
        old_status = cls.from_string(old_status_str)
        
        # Special case: "Other" is never considered greater
        if new_status == cls.OTHER:
            return False
            
        # Regular comparison based on enum values
        return new_status.value > old_status.value

def create_or_update_calendar_event(user_id, application_data, event_id=None, calendar_id=None):
    """
    Create or update a Google Calendar event for a job application deadline.
    
    Args:
        user_id: The Django user ID
        application_data: Dictionary containing application details
        event_id: Existing event ID to update (if any)
        calendar_id: Calendar ID to use (if None, will use preferred calendar from Supabase)
        
    Returns:
        event_id: The ID of the created or updated calendar event, or None if failed
    """
    try:
        logger.info(f"Attempting to create/update calendar event for user_id: {user_id}")
        logger.info(f"Application data: {application_data}")
        
        # Get preferred calendar ID if none provided
        if calendar_id is None:
            try:
                calendar_id = get_preferred_calendar_id(user_id)
                logger.info(f"Using preferred calendar ID from Supabase: {calendar_id}")
            except Exception as e:
                logger.error(f"Error getting preferred calendar ID from Supabase: {str(e)}")
                # Fall back to the primary calendar if we can't get the preferred one
                calendar_id = 'primary'
                logger.info("Falling back to primary calendar")
        
        company_name = application_data.get("company_name", "")
        job_name = application_data.get("job_name", "")
        deadline = application_data.get("deadline")
        job_id = application_data.get("job_id", "")
        additional_info = application_data.get("additional_info", "")
        
        # Skip if no deadline
        if not deadline:
            logger.info("No deadline found, skipping calendar event creation")
            return None
            
        logger.info(f"Creating calendar event with deadline: {deadline}")
        
        # Create event summary and description
        summary = f"Deadline: {company_name} - {job_name}"
        description = f"Job ID: {job_id}\n\nAdditional Information:\n{additional_info}"
        
        # Parse deadline string to datetime object
        # Deadline could be in various formats (ISO, YYYY/MM/DD, etc.)
        try:
            logger.info(f"Parsing deadline: {deadline}")
            
            # Try different date formats
            if '/' in deadline:
                # Handle YYYY/MM/DD format
                parts = deadline.split('/')
                if len(parts) == 3:
                    year, month, day = int(parts[0]), int(parts[1]), int(parts[2])
                    deadline_datetime = datetime(year, month, day)
                    logger.info(f"Parsed deadline (YYYY/MM/DD format) to: {deadline_datetime}")
                else:
                    # Handle MM/DD/YYYY format
                    month, day, year = int(parts[0]), int(parts[1]), int(parts[2]) 
                    deadline_datetime = datetime(year, month, day)
                    logger.info(f"Parsed deadline (MM/DD/YYYY format) to: {deadline_datetime}")
            elif '-' in deadline:
                # Handle YYYY-MM-DD format
                try:
                    deadline_datetime = datetime.fromisoformat(deadline.replace('Z', '+00:00'))
                    logger.info(f"Parsed deadline (ISO format) to: {deadline_datetime}")
                except ValueError:
                    # Try a simple split for YYYY-MM-DD without time
                    parts = deadline.split('-')
                    if len(parts) == 3:
                        year, month, day = int(parts[0]), int(parts[1]), int(parts[2])
                        deadline_datetime = datetime(year, month, day)
                        logger.info(f"Parsed deadline (YYYY-MM-DD format) to: {deadline_datetime}")
                    else:
                        raise ValueError(f"Could not parse date format: {deadline}")
            else:
                # Try ISO format as a fallback
                try:
                    deadline_datetime = datetime.fromisoformat(deadline.replace('Z', '+00:00'))
                    logger.info(f"Parsed deadline to: {deadline_datetime}")
                except ValueError:
                    raise ValueError(f"Unrecognized date format: {deadline}")
            
        except Exception as e:
            logger.error(f"Failed to parse deadline '{deadline}': {str(e)}")
            return None
        
        # Set event time to the deadline day at 11:59 PM
        start_datetime = deadline_datetime.replace(hour=11, minute=59, second=0)
        end_datetime = start_datetime.replace(hour=23, minute=59, second=59)
        logger.info(f"Event times: Start={start_datetime}, End={end_datetime}")
        
        # If we have an existing event_id, update the event
        if event_id:
            logger.info(f"Updating existing event with ID: {event_id}")
            try:
                event = update_event(
                    user_id,
                    event_id,
                    calendar_id=calendar_id,
                    summary=summary,
                    description=description,
                    start={
                        'dateTime': start_datetime,
                        'timeZone': 'America/New_York'
                    },
                    end={
                        'dateTime': end_datetime,
                        'timeZone': 'America/New_York'
                    }
                )
                logger.info(f"Successfully updated calendar event for: {summary}")
                return event_id
            except Exception as e:
                logger.error(f"Failed to update calendar event: {str(e)}")
                logger.error(f"Will attempt to create new event instead")
                event_id = None
        
        # Create a new event if we don't have an existing one or update failed
        if not event_id:
            logger.info(f"Creating new calendar event for: {summary}")
            try:
                event = create_event(
                    user_id,
                    calendar_id=calendar_id,
                    summary=summary,
                    description=description,
                    start_datetime=start_datetime,
                    end_datetime=end_datetime,
                    reminders={'useDefault': True}
                )
                if event:
                    logger.info(f"Successfully created calendar event with ID: {event.get('id')}")
                    return event.get('id')
                else:
                    logger.error("Event creation returned None")
                    return None
            except Exception as e:
                logger.error(f"Failed to create calendar event: {str(e)}")
                return None
                
    except Exception as e:
        logger.error(f"Error in create_or_update_calendar_event: {str(e)}")
        import traceback
        logger.error(traceback.format_exc())
        return None

def process_new_emails(data: tuple, supabase_uid) -> dict:
    """
    Processes new parsed email data and inserts/updates records in either the applications
    table or the temp_applications table with the following rules:

    - If job_id is provided and matches an existing record, automatically update it
    - Otherwise, a job is considered the same if company_name and job_name match
    - Insert into applications if it's a completely new job application
    - Update applications if:
        - Same company_name and job_name AND
        - New application status is "greater" than existing (excluding "Other")
    - Insert into temp_applications if:
        - Same level status (e.g., Interview to Interview)
        - Missing key fields (company_name or job_name)
        - Other fields differ but status is not "greater"
    - When auto-updating an application, remove any related temp_applications


    Returns a summary dict with lists of actions taken.
    """
    summary = {
        "applications_inserted": [],
        "applications_updated": [],
        "temp_applications_inserted": [],
        "temp_applications_removed": [],
        "calendar_events_created": [],
        "calendar_events_updated": []
    }

    # Helper function to remove temp applications related to an application
    def remove_related_temp_applications(application_id):
        # Find temp applications that reference this application as origin
        query = supabase.table("temp_applications").select("*") \
            .eq("origin_id", application_id) \
            .execute()
            
        temp_apps = query.data if query.data is not None else []
        
        if temp_apps:
            print(f"Found {len(temp_apps)} related temp applications to remove")
            
            # Delete each temp application and add to summary
            for temp_app in temp_apps:
                delete_response = supabase.table("temp_applications") \
                    .delete() \
                    .eq("id", temp_app["id"]) \
                    .execute()
                    
                if delete_response.data:
                    summary["temp_applications_removed"].append(temp_app)
                    print(f"Removed temp application with ID: {temp_app['id']}")
            
            return len(temp_apps)
        return 0

    # Check if calendar integration is enabled for the user
    pref = supabase.table("profiles") \
    .select("calendar_integration_enabled") \
    .eq("id", supabase_uid) \
    .execute()
    calendar_enabled = True
    if pref.data:
        calendar_enabled = pref.data[0].get("calendar_integration_enabled", True)


    
    user_id, new_data = data
    print("------------------------------------------------------")
    
    # Get Django user ID from supabase_uid
    try:
        logger.info(f"Looking up UserProfile for supabase_uid: {supabase_uid}")
        user_profile = UserProfile.objects.get(supabase_uid=supabase_uid)
        django_user_id = user_profile.user.id
        logger.info(f"Found UserProfile, Django user ID: {django_user_id}")
    except UserProfile.DoesNotExist:
        logger.error(f"UserProfile not found for supabase_uid: {supabase_uid}")
        django_user_id = None
    
    if django_user_id is None:
        logger.warning("Calendar events will not be created because no Django user ID was found")
    
    # Helper function to check for duplicates in temp_applications based on key fields.
    def duplicate_temp_record_exists(company_name, job_name, job_id=None):
        query_builder = supabase.table("temp_applications").select("*")
        
        # If job_id is provided, use it for matching
        if job_id:
            query_builder = query_builder.eq("job_id", job_id)
            result = query_builder.execute()
            existing = result.data if result.data is not None else []
            if len(existing) > 0:
                return True
        
        # Fall back to company_name and job_name matching
        query_builder = supabase.table("temp_applications").select("*")
        if company_name is None:
            query_builder = query_builder.is_("company_name", None)
        else:
            query_builder = query_builder.eq("company_name", company_name)
        if job_name is None:
            query_builder = query_builder.is_("job_name", None)
        else:
            query_builder = query_builder.eq("job_name", job_name)
        
        result = query_builder.execute()
        existing = result.data if result.data is not None else []
        return len(existing) > 0

    for email in new_data:
        job_id = email.get("job_id")
        company_name = email.get("company_name")
        job_name = email.get("job_name")
        application_status = email.get("application_status")
        deadline = email.get("deadline")
        sender_name = email.get("sender_name")
        sender_email = email.get("sender_email")
        additional_info = email.get("additional_info")

        # Handle empty or null deadlines
        if deadline in ['', "", "null", "Null", None]:
            deadline = None
        print("deadline", deadline)
        print("company_name", company_name)
        print("job_name", job_name)
        print("job_id", job_id)
        print("application_status", application_status)
        print("sender_name", sender_name)
        print("sender_email", sender_email)
        print("additional_info", additional_info)
        # If any key field is missing, insert into temp_applications (unless duplicate exists)
        if not company_name or not job_name:
            temp_record = {
                "company_name": company_name,
                "job_name": job_name,
                "job_id": job_id,
                "application_status": application_status,
                "deadline": deadline,
                "sender_name": sender_name,
                "sender_email": sender_email,
                "additional_info": additional_info,
                "created_at": datetime.utcnow().isoformat(),
                "user_id": supabase_uid,
                "origin_id": None
            }
            if duplicate_temp_record_exists(company_name, job_name, job_id):
                print("Duplicate temp record found for missing key fields. Skipping insertion.")
            else:
                response = supabase.table("temp_applications").insert(temp_record).execute()
                summary["temp_applications_inserted"].append(response.data)
                print("temp_record", temp_record)
            continue  # Skip further processing for this email

        # All key fields exist. Check if this job exists in applications.
        # First, check if there's an existing application with the same job_id (if job_id is provided)
        existing_app_by_job_id = None
        if job_id:
            job_id_query = supabase.table("applications").select("*") \
                .eq("job_id", job_id) \
                .eq("user_id", supabase_uid) \
                .execute()
            
            if job_id_query.data and len(job_id_query.data) > 0:
                existing_app_by_job_id = job_id_query.data[0]
                print(f"Found existing application with same job_id: {job_id}")

        # If we found a match by job_id, automatically update it
        if existing_app_by_job_id:
            print("Auto-updating existing application with matching job_id")
            current_time = datetime.utcnow().isoformat()
            
            # Get current cycle for stats update
            cycle_response = supabase.table("cycles").select("*") \
                .lte("start_date", current_time) \
                .gte("end_date", current_time) \
                .eq("user_id", supabase_uid).execute()
            
            cycle_data = cycle_response.data[0] if cycle_response.data else None
            cycle_id = cycle_data["id"] if cycle_data else None
            
            # Handle status count updates if status is changing
            existing_status = existing_app_by_job_id.get("application_status")
            if existing_status != application_status and cycle_data:
                status_to_count_field = {
                    "Applied": "total_application_count",
                    "Interview": "total_interview_count",
                    "Offer": "total_offer_count",
                    "Rejection": "total_rejection_count",
                    "OA": "total_oa_count",
                    "Other": "total_other_count"
                }
                
                # Decrement old status count
                old_count_field = status_to_count_field.get(existing_status)
                if old_count_field:
                    old_count = cycle_data[old_count_field] if cycle_data[old_count_field] is not None else 0
                    if old_count > 0:
                        supabase.table("cycles").update({old_count_field: old_count - 1}).eq("id", cycle_id).execute()
                
                # Increment new status count
                new_count_field = status_to_count_field.get(application_status)
                if new_count_field:
                    new_count = cycle_data[new_count_field] if cycle_data[new_count_field] is not None else 0
                    supabase.table("cycles").update({new_count_field: new_count + 1}).eq("id", cycle_id).execute()
            
            # Update calendar event if deadline changed
            event_id = existing_app_by_job_id.get("event_id")
            if deadline != existing_app_by_job_id.get("deadline") and django_user_id and calendar_enabled:
                app_data = {
                    "company_name": company_name,
                    "job_name": job_name,
                    "job_id": job_id,
                    "deadline": deadline,
                    "additional_info": additional_info
                }
                
                # If deadline was removed, delete the event
                if not deadline and event_id:
                    try:
                        calendar_id = get_preferred_calendar_id(django_user_id)
                        delete_event(django_user_id, event_id, calendar_id)
                        logger.info(f"Deleted calendar event for application: {company_name} - {job_name}")
                        event_id = None
                    except Exception as e:
                        logger.error(f"Failed to delete calendar event: {str(e)}")
                
                # If deadline was added or changed, create or update the event
                elif deadline:
                    new_event_id = create_or_update_calendar_event(django_user_id, app_data, event_id)
                    if new_event_id:
                        event_id = new_event_id
                        if existing_app_by_job_id.get("event_id"):
                            summary["calendar_events_updated"].append(event_id)
                        else:
                            summary["calendar_events_created"].append(event_id)
            
            # Prepare update record
            update_record = {
                "company_name": company_name,  # Update company_name even if it differs
                "job_name": job_name,         # Update job_name even if it differs
                "application_status": application_status,
                "deadline": deadline,
                "sender_name": sender_name,
                "sender_email": sender_email,
                "additional_info": additional_info,
                "updated_at": current_time,
                "event_id": event_id
            }
            
            # Update the application
            response = supabase.table("applications").update(update_record).eq("id", existing_app_by_job_id["id"]).execute()
            summary["applications_updated"].append(response.data)
            
            # Remove any related temp applications since we're auto-updating
            removed_count = remove_related_temp_applications(existing_app_by_job_id["id"])
            print(f"Removed {removed_count} related temp applications for job_id {job_id}")
            
            print(f"Updated application with job_id {job_id}: {existing_status} -> {application_status}")
            continue  # Skip to next email since we've handled this one
        
        # If no job_id match, check for company_name and job_name match as before
        query = supabase.table("applications").select("*") \
            .eq("company_name", company_name) \
            .eq("job_name", job_name) \
            .eq("user_id", supabase_uid) \
            .execute()
        existing_apps = query.data if query.data is not None else []
        if existing_apps != []:
            print("existing apps", existing_apps)
        
        # If no matching application exists, insert into applications.
        if not existing_apps:
            created_at = datetime.utcnow()

            cycle_response = supabase.table("cycles").select("*") \
                .lte("start_date", created_at.isoformat()) \
                .gte("end_date", created_at.isoformat()) \
                .eq("user_id", supabase_uid).execute()

            cycle_data = cycle_response.data[0] if cycle_response.data else None
            cycle_id = cycle_data["id"] if cycle_data else None

            # If we have a deadline, create a calendar event
            event_id = None
            if deadline and django_user_id and calendar_enabled:
                logger.info(f"Creating calendar event for application: {company_name} - {job_name}")
                logger.info(f"Deadline: {deadline}, Django User ID: {django_user_id}")
                
                app_data = {
                    "company_name": company_name,
                    "job_name": job_name,
                    "job_id": job_id,
                    "deadline": deadline,
                    "additional_info": additional_info
                }
                
                event_id = create_or_update_calendar_event(django_user_id, app_data)
                
                if event_id:
                    logger.info(f"Successfully created calendar event with ID: {event_id}")
                    summary["calendar_events_created"].append(event_id)
                else:
                    logger.error("Failed to create calendar event, returned None")

            new_record = {
                "company_name": company_name,
                "job_name": job_name,
                "job_id": job_id,
                "application_status": application_status,
                "deadline": deadline,
                "user_id": supabase_uid,
                "sender_name": sender_name,
                "sender_email": sender_email,
                "additional_info": additional_info,
                "created_at": created_at.isoformat(),
                "updated_at": created_at.isoformat(),
                "cycle": cycle_id,  # add the cycle ID as foreign key
                "event_id": event_id  # store the Google Calendar event ID
            }

            response = supabase.table("applications").insert(new_record).execute()
            summary["applications_inserted"].append(response.data)

            print(cycle_data)
            if cycle_data == None: continue

            # map application_status to the corresponding count field in cycles table
            status_to_count_field = {
                "Applied": "total_application_count",
                "Interview": "total_interview_count",
                "Offer": "total_offer_count",
                "Rejection": "total_rejection_count",
                "OA": "total_oa_count",
                "Other": "total_other_count"
            }
            count_field = status_to_count_field.get(application_status)

            # update stats in supabase
            if count_field:
                current_count = cycle_data[count_field] if cycle_data[count_field] is not None else 0                
                updated_count = current_count + 1                
                supabase.table("cycles").update({count_field: updated_count}).eq("id", cycle_id).execute()
            else:
                print(f"Warning: Invalid application_status '{application_status}'. No count updated.")

        else:
            # there is an existing application - check if we should auto-update or put in temp_applications
            print("Existing application found by company and job name, checking status")
            existing_app = existing_apps[0]
            existing_status = existing_app.get("application_status")
            
            # check if the new status is "greater" than the existing one (excluding "Other")
            if ApplicationStatus.is_greater_status(application_status, existing_status):
                # auto update the application with new status and any other changed fields
                print("Auto-updating existing application")
                current_time = datetime.utcnow().isoformat()
                
                # get current cycle for stats update
                cycle_response = supabase.table("cycles").select("*") \
                    .lte("start_date", current_time) \
                    .gte("end_date", current_time) \
                    .eq("user_id", supabase_uid).execute()
                
                cycle_data = cycle_response.data[0] if cycle_response.data else None
                cycle_id = cycle_data["id"] if cycle_data else None
                
                # update calendar event if deadline changed
                event_id = existing_app.get("event_id")
                if deadline != existing_app.get("deadline") and django_user_id and calendar_enabled:
                    app_data = {
                        "company_name": company_name,
                        "job_name": job_name,
                        "job_id": job_id,
                        "deadline": deadline,
                        "additional_info": additional_info
                    }
                    
                    # if deadline was removed, delete the event
                    if not deadline and event_id:
                        try:
                            # Get preferred calendar ID
                            calendar_id = get_preferred_calendar_id(django_user_id)
                            delete_event(django_user_id, event_id, calendar_id)
                            logger.info(f"Deleted calendar event for application: {company_name} - {job_name}")
                            event_id = None
                        except Exception as e:
                            logger.error(f"Failed to delete calendar event: {str(e)}")
                    
                    # if deadline was added or changed, create or update the event
                    elif deadline:
                        new_event_id = create_or_update_calendar_event(django_user_id, app_data, event_id)
                        if new_event_id:
                            event_id = new_event_id
                            if existing_app.get("event_id"):
                                summary["calendar_events_updated"].append(event_id)
                            else:
                                summary["calendar_events_created"].append(event_id)
                
                # prepare update record
                update_record = {
                    "application_status": application_status,
                    "deadline": deadline,
                    "sender_name": sender_name,
                    "sender_email": sender_email,
                    "additional_info": additional_info,
                    "updated_at": current_time,
                    "event_id": event_id,
                    "job_id": job_id  # Update job_id if it's different
                }
                
                # update the application
                response = supabase.table("applications").update(update_record).eq("id", existing_app["id"]).execute()
                summary["applications_updated"].append(response.data)
                
                # Remove any related temp applications since we're auto-updating
                removed_count = remove_related_temp_applications(existing_app["id"])
                print(f"Removed {removed_count} related temp applications for {company_name} - {job_name}")
                
                if cycle_data:
                    # handle status count updates - decrement old status, increment new status
                    status_to_count_field = {
                        "Applied": "total_application_count",
                        "Interview": "total_interview_count",
                        "Offer": "total_offer_count",
                        "Rejection": "total_rejection_count",
                        "OA": "total_oa_count",
                        "Other": "total_other_count"
                    }
                    
                    # decrement old status count if it exists
                    old_count_field = status_to_count_field.get(existing_status)
                    if old_count_field:
                        old_count = cycle_data[old_count_field] if cycle_data[old_count_field] is not None else 0
                        if old_count > 0:  # Avoid negative counts
                            supabase.table("cycles").update({old_count_field: old_count - 1}).eq("id", cycle_id).execute()
                    
                    # increment new status count
                    new_count_field = status_to_count_field.get(application_status)
                    if new_count_field:
                        new_count = cycle_data[new_count_field] if cycle_data[new_count_field] is not None else 0
                        supabase.table("cycles").update({new_count_field: new_count + 1}).eq("id", cycle_id).execute()
                
                print(f"Auto-updated application from {existing_status} to {application_status}")
                    
            else:
                # same or lower status level, or same status (like Interview to Interview)
                # add to temp_applications for user review
                print("Adding to temp_applications for review")
                temp_record = {
                    "company_name": company_name,
                    "job_name": job_name,
                    "job_id": job_id,
                    "application_status": application_status,
                    "deadline": deadline,
                    "sender_name": sender_name,
                    "sender_email": sender_email,
                    "additional_info": additional_info,
                    "created_at": datetime.utcnow().isoformat(),
                    "user_id": supabase_uid,
                    "origin_id": existing_app["id"]
                }
                
                if duplicate_temp_record_exists(company_name, job_name, job_id):
                    print("Duplicate temp record found. Skipping insertion.")
                else:
                    response = supabase.table("temp_applications").insert(temp_record).execute()
                    summary["temp_applications_inserted"].append(response.data)
                    print(f"Added to temp_applications for review: status {existing_status} -> {application_status}")
                    
    return summary
