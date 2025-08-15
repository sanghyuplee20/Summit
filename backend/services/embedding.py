import os
import time
from openai import OpenAI
from services.supabase_client import supabase

def generate_embedding(text: str) -> list[float]:
    client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
    response = client.embeddings.create(
        model="text-embedding-3-small",
        input=text
    )
    return response.data[0].embedding

def update_application_with_embedding(app_id: int, text: str):
    embedding = generate_embedding(text)
    try:
        response = supabase.table("applications").update({"embedding": embedding}).eq("id", app_id).execute()
    except Exception as e:
        print(f"Error updating embedding for application {app_id}: {e}")

def update_all_applications_with_embeddings():
    response = supabase.table("applications").select("*").execute()
    for app in response.data:
        if app.get("embedding"):
            continue
        parts = [
            f"Company: {app.get('company_name', 'N/A')}",
            f"Job Title: {app.get('job_name', 'N/A')}",
            f"Job ID: {app.get('job_id', 'N/A')}",
            f"Status: {app.get('application_status', 'N/A')}",
            f"Info: {app.get('additional_info', 'N/A')}",
            f"Deadline: {app.get('deadline', 'N/A')}",
            f"Last Updated: {app.get('updated_at', 'N/A')}",
            f"Sender: {app.get('sender_name', 'N/A')}",
            f"Sender Email: {app.get('sender_email', 'N/A')}",
            f"Application Cycle: {app.get('cycle', 'N/A')}",
        ]
        text_to_embed = "\n".join(part for part in parts if part)
        update_application_with_embedding(app["id"], text_to_embed)

def update_job_with_embedding(job_id: int, text: str):
    """Update a single job with its embedding"""
    embedding = generate_embedding(text)
    try:
        response = supabase.table("job_list").update({"embedding": embedding}).eq("id", job_id).execute()
        print(f"Successfully updated embedding for job {job_id}")
    except Exception as e:
        print(f"Error updating embedding for job {job_id}: {e}")

def update_all_jobs_with_embeddings():
    """Update all jobs in the database with embeddings"""
    print("Starting to update all jobs with embeddings...")
    
    page_size = 1000
    start = 0
    total_processed = 0
    
    while True:
        response = supabase.table("job_list").select(
            "id, title, description, location, job_level, job_function, is_remote, is_intern, date_posted, site, salary_min, salary_max, currency, companies(name, industry, website, description, num_emp_lower, num_emp_upper)"
        ).is_("embedding", "null").range(start, start + page_size - 1).execute()
        
        jobs = response.data
        
        if not jobs:
            print(f"\nFinished processing all jobs. Total jobs processed: {total_processed}")
            return
        
        print(f"\nProcessing batch of {len(jobs)} jobs starting at offset {start}")
        
        for job in jobs:
            parts = [
                f"Title: {job.get('title', 'N/A')}",
                f"Description: {job.get('description', 'N/A')}",
                f"Location: {job.get('location', 'N/A')}",
                f"Job Level: {job.get('job_level', 'N/A')}",
                f"Job Function: {job.get('job_function', 'N/A')}",
                f"Remote: {'Yes' if job.get('is_remote') else 'No'}",
                f"Internship: {'Yes' if job.get('is_intern') else 'No'}",
                f"Posted Date: {job.get('date_posted', 'N/A')}",
                f"Source: {job.get('site', 'N/A')}",
                f"Salary Range: {job.get('salary_min', 'N/A')} - {job.get('salary_max', 'N/A')} {job.get('currency', 'USD')}",
                f"Company: {job.get('companies', {}).get('name', 'N/A')}",
                f"Company Industry: {job.get('companies', {}).get('industry', 'N/A')}",
                f"Company Description: {job.get('companies', {}).get('description', 'N/A')}",
                f"Company Size: {job.get('companies', {}).get('num_emp_lower', 'N/A')} - {job.get('companies', {}).get('num_emp_upper', 'N/A')} employees"
            ]
            
            text_to_embed = "\n".join(part for part in parts if part and part != "N/A")
            
            update_job_with_embedding(job["id"], text_to_embed)
            total_processed += 1
            
            time.sleep(0.1)
        
        start += page_size

# if __name__ == "__main__":
#     print("Starting to update all jobs with embeddings...")
#     update_all_jobs_with_embeddings()
#     print("Finished updating all jobs with embeddings.")