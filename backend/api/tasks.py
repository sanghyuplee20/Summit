from celery import shared_task, chain

from datetime import datetime
from api.models import UserProfile

from services.supabase_client import supabase
from services.email_parser.email_parsing import parse_email
from services.email_parser.email_classifier import is_job_related
from services.fetch_gmail import fetch_emails_from_api, setup_gmail_watch, get_email_detail, get_email_text
from services.process_job_application import process_new_emails

'''
    Multiple emails
'''

@shared_task
def fetch_emails_task(user_id):
    print(f"Task started for user {user_id}")
    emails = fetch_emails_from_api(user_id)
    return (user_id, emails)

@shared_task
def run_email_processing(user_id, supabase_uid):
    # Check if email parsing is enabled for the user.
    resp = supabase.table("profiles") \
    .select("email_parsing_enabled") \
    .eq("id", supabase_uid) \
    .execute()
    if resp.data and not resp.data[0].get("email_parsing_enabled", True):
        print(
            f"Email parsing disabled for supabase_uid={supabase_uid}, aborting.",
            flush=True
        )
        return

    print("Starting email processing chain!", flush=True)
    workflow = chain(
        fetch_emails_task.s(user_id), 
        filter_emails_task.s(),
        process_job_related_emails_task.s(supabase_uid)
    )
    print("Dispatching chain...", flush=True)
    return workflow.apply_async()

'''
    Single email
'''

@shared_task
def run_single_email_processing(user_id, email_id, supabase_uid):
    # Check if email parsing is enabled for the user.
    resp = supabase.table("profiles") \
    .select("email_parsing_enabled") \
    .eq("id", supabase_uid) \
    .execute()
    if resp.data and not resp.data[0].get("email_parsing_enabled", True):
        print(
            f"Email parsing disabled for supabase_uid={supabase_uid}, aborting single.",
            flush=True
        )
        return

    print("Starting email processing chain!", flush=True)
    workflow = chain(
        filter_emails_task.s((user_id, [{"id" : email_id}])),
        process_job_related_emails_task.s(supabase_uid)
    )
    print("Dispatching chain...", flush=True)
    return workflow.apply_async()

'''
    Helpers for email processing
'''

@shared_task
def filter_emails_task(data):
    user_id, emails = data
    job_related_emails = []
    for email in emails:
        email_id = email.get("id")
        if email_id:
            detail = get_email_detail(user_id, email_id)
            text = get_email_text(detail)
            print(f"Email detail for {email_id}: {text}", flush=True)

            if not text:
                print(f"Email text is empty for {email_id}", flush=True)
                continue
            
            # Extract sent date from email detail
            sent_date = None
            if detail and 'payload' in detail:
                headers = detail['payload'].get('headers', [])
                for header in headers:
                    if header.get('name', '').lower() == 'date':
                        try:
                            # Parse the date string to ISO format
                            date_str = header.get('value', '')
                            sent_date = datetime.strptime(date_str, '%a, %d %b %Y %H:%M:%S %z').isoformat()
                        except Exception as e:
                            print(f"Failed to parse sent date: {e}")
                            sent_date = None
                        break
            
            # Pass sent_date to the parser
            parsed_data = parse_email(text, sent_date)
            if parsed_data["job_related"] == "Yes":
                # Convert string "null" to None for deadline
                deadline = parsed_data.get("deadline")
                if deadline == "null" or deadline == "Null":
                    deadline = None
                
                new_job_related_email = {
                    "company_name": parsed_data.get("company_name"),
                    "job_name": parsed_data.get("job_name"),
                    "job_id": parsed_data.get("job_id"),
                    "application_status": parsed_data.get("application_status"),
                    "deadline": deadline,
                    "sender_name": parsed_data.get("sender_name"),
                    "sender_email": parsed_data.get("sender_email"),
                    "additional_info": parsed_data.get("additional_info")
                }
                job_related_emails.append(new_job_related_email)
                print("----------PARSED JOB EMAIL-----------")
                print(new_job_related_email)
                print("-------------------------------------")
            else:
                print("Non-job related!!!")
       
        else:
            print("No email id")
    return (user_id, job_related_emails)

# Process the new emails and insert/update into appropriate tables.
@shared_task
def process_job_related_emails_task(data, supabase_uid):
    result = process_new_emails(data, supabase_uid)
    print("Job processing result:", result)
    return result

'''
    Gmail watch Sub
'''

@shared_task
def renew_gmail_watch_subscriptions():
    """
    This task checks for user profiles whose Gmail watch is about to expire
    (or already expired) and re-subscribes them by calling setup_gmail_watch.
    """
    now_ms = int(datetime.now().timestamp() * 1000)
    # Set a 7-day threshold
    threshold_ms = now_ms + 7 * (24 * 60 * 60 * 1000)
    
    # Filter profiles where gmail_watch_expiration is less than or equal to threshold.
    # You might also include profiles where gmail_watch_expiration is None.
    profiles = UserProfile.objects.filter(
        gmail_watch_expiration__lte=threshold_ms,
        google_refresh_token__isnull=False,
        google_provider_token__isnull=False
    )
    
    for profile in profiles:
        user_id = profile.user.id
        try:
            response = setup_gmail_watch(user_id)
            profile.gmail_history_id = response.get("historyId")
            profile.gmail_watch_expiration = response.get("expiration")
            profile.save()
            print(f"Watch renewed for user {user_id}")
        except Exception as e:
            print(f"Failed to renew watch for user {user_id}: {e}")