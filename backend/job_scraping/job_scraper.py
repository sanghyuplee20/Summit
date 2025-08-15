import pandas as pd
from jobspy import scrape_jobs
from supabase import create_client, Client
import os
import time
import random
from tqdm import tqdm
from dotenv import load_dotenv

load_dotenv()
SUPABASE_URL = os.getenv("SUPABASE_URL", "https://vdsembylkzdexfanjatb.supabase.co")
SUPABASE_KEY = os.getenv("SUPABASE_KEY", "secret-key")

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

def get_or_create_company(company_name):
    if not company_name or pd.isna(company_name):
        return None
    
    try:
        response = supabase.table("companies") \
            .select("id") \
            .eq("name", company_name) \
            .limit(1) \
            .execute()
        
        if response.data:
            # ✅ Ensure ID is a valid integer
            company_id = response.data[0]["id"]
            if isinstance(company_id, float) or isinstance(company_id, str):
                company_id = int(float(company_id))
            return company_id
        else:
            new_company = {
                "name": company_name,
                "industry": None,
                "website": None,
                "address": None,
                "description": None,
                "logo_url": None,
                "num_emp_lower": None,
                "num_emp_upper": None
            }
            insert_response = supabase.table("companies").insert(new_company).execute()
            company_id = insert_response.data[0]["id"]
            if isinstance(company_id, float) or isinstance(company_id, str):
                company_id = int(float(company_id))
            return company_id
    except Exception as e:
        print(f"Error fetching company ID for '{company_name}': {e}")
        return None

def check_duplicate_site_id(site_id):
    try:
        response = supabase.table("job_list") \
            .select("site_id") \
            .eq("site_id", site_id) \
            .limit(1) \
            .execute()
        return bool(response.data)
    except Exception as e:
        print(f"Error checking duplicate for '{site_id}': {e}")
        return False

def save_jobs_to_csv(jobs, filename="scraped_jobs.csv"):
    if jobs.empty:
        print("No data to save.")
        return
    
    try:
        jobs.to_csv(filename, index=False)
        print(f"✅ Jobs saved to {filename}")
    except Exception as e:
        print(f"Error saving to CSV: {e}")

def insert_jobs_to_supabase(jobs):
    if jobs.empty:
        print("No valid jobs to insert.")
        return

    column_mapping = {
        "id": "site_id",
        "site": "site",
        "job_url": "job_url",
        "location": "location",
        "title": "title",
        "company": "company",
        "date_posted": "date_posted",
        "min_amount": "salary_min",
        "max_amount": "salary_max",
        "currency": "currency",
        "is_remote": "is_remote",
        "job_level": "job_level",
        "job_function": "job_function",
        "description": "description"
    }
    jobs.rename(columns=column_mapping, inplace=True)

    jobs["company"] = jobs["company"].apply(get_or_create_company)
    jobs["company"] = pd.to_numeric(jobs["company"], errors="coerce").astype("Int64")

    required_fields = ["site", "job_url", "title", "company", "location"]
    jobs = jobs.dropna(subset=required_fields)

    # ✅ Convert salary_min and salary_max to integers (strip decimals)
    jobs.loc[:, "salary_min"] = pd.to_numeric(jobs["salary_min"], errors="coerce").fillna(0).astype(int)
    jobs.loc[:, "salary_max"] = pd.to_numeric(jobs["salary_max"], errors="coerce").fillna(0).astype(int)

    jobs.loc[:, "date_posted"] = pd.to_datetime(jobs["date_posted"], errors="coerce").dt.strftime('%Y-%m-%dT%H:%M:%S')
    jobs.loc[:, "is_remote"] = jobs["is_remote"].astype(bool)

    jobs = jobs[~jobs["site_id"].apply(check_duplicate_site_id)]

    # ✅ Keep only mapped columns
    valid_columns = set(column_mapping.values())
    data = [
        {k: v for k, v in job.items() if k in valid_columns}
        for job in jobs.where(pd.notnull(jobs), None).to_dict(orient="records")
    ]

    for job in data:
        # ✅ Ensure company ID is a clean integer
        if job.get("company") is not None:
            try:
                job["company"] = int(float(job["company"]))
            except (ValueError, TypeError):
                job["company"] = None

        # ✅ Ensure salary_min and salary_max are integers
        if job.get("salary_min") is not None:
            try:
                job["salary_min"] = int(float(job["salary_min"]))
            except (ValueError, TypeError):
                job["salary_min"] = 0

        if job.get("salary_max") is not None:
            try:
                job["salary_max"] = int(float(job["salary_max"]))
            except (ValueError, TypeError):
                job["salary_max"] = 0

    if not data:
        print("No valid data to insert.")
        return

    chunk_size = 500
    with tqdm(total=len(data), desc="Uploading Jobs", unit="job") as pbar:
        for i in range(0, len(data), chunk_size):
            chunk = data[i:i + chunk_size]
            try:
                response = supabase.table("job_list") \
                    .insert(chunk) \
                    .execute()
                pbar.update(len(chunk))
            except Exception as e:
                print(f"\nError inserting chunk: {e}")


def scrape_and_store_jobs(location):
    try:
        print(f"Scraping jobs for {location}...")
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
            "Accept-Language": "en-US,en;q=0.9",
            "Accept-Encoding": "gzip, deflate, br",
            "Connection": "keep-alive",
        }
        PROXY = "http://6b2516cc505c8c89f73192c7a41f6593@proxy.scraperapi.com:8001"
        proxies = {
            "http": PROXY,
            "https": PROXY
        }
        jobs = scrape_jobs(
            site_name=["indeed", "linkedin", "zip_recruiter", "glassdoor", "google"],
            search_term="software engineer, data science",
            google_search_term="",
            location=location,
            results_wanted=20000,
            hours_old=24,
            country_indeed='USA',
            linkedin_fetch_description=True,
            headers=headers,
            proxies=proxies
        )
        
        if jobs is None or jobs.empty:
            print(f"No jobs found for {location}. Skipping...")
            return
        
        print(f"✅ Found {len(jobs)} jobs in {location}")
        
        # uncomment below to save jobs to CSV if needed

        # save_jobs_to_csv(jobs, f"jobs_{location.replace(' ', '_').replace(',', '')}.csv")

        insert_jobs_to_supabase(jobs)
        
    except Exception as e:
        print(f"Error while scraping {location}: {e}")

def main():
    major_cities = ["San Francisco, CA", "New York, NY", "Los Angeles, CA", "Chicago, IL", "Houston, TX", "Phoenix, AZ", 
                "Philadelphia, PA", "San Antonio, TX", "San Diego, CA", "Dallas, TX", "San Jose, CA", "Austin, TX", 
                "Jacksonville, FL", "Fort Worth, TX", "Columbus, OH", "Charlotte, NC", "Indianapolis, IN", "San Francisco, CA", 
                "Seattle, WA", "Denver, CO", "Washington, DC", "Boston, MA", "El Paso, TX", "Nashville, TN", "Detroit, MI", 
                "Oklahoma City, OK", "Portland, OR", "Las Vegas, NV", "Memphis, TN", "Louisville, KY", "Baltimore, MD", 
                "Milwaukee, WI", "Albuquerque, NM", "Tucson, AZ", "Fresno, CA", "Mesa, AZ", "Sacramento, CA", "Atlanta, GA", 
                "Kansas City, MO", "Colorado Springs, CO", "Omaha, NE", "Raleigh, NC", "Miami, FL", "Long Beach, CA", 
                "Virginia Beach, VA", "Oakland, CA", "Minneapolis, MN", "Tulsa, OK", "Arlington, TX", "Tampa, FL", 
                "New Orleans, LA", "Wichita, KS", "Cleveland, OH", "Bakersfield, CA", "Aurora, CO", "Anaheim, CA", 
                "Honolulu, HI", "Santa Ana, CA", "Riverside, CA", "Corpus Christi, TX", "Lexington, KY", "Stockton, CA", 
                "Henderson, NV", "Saint Paul, MN", "St. Louis, MO", "Cincinnati, OH", "Pittsburgh, PA", "Greensboro, NC", 
                "Lincoln, NE", "Anchorage, AK", "Plano, TX", "Orlando, FL", "Irvine, CA", "Newark, NJ", 
                "Durham, NC", "Chula Vista, CA", "Toledo, OH", "Fort Wayne, IN", "St. Petersburg, FL", 
                "Laredo, TX", "Jersey City, NJ", "Chandler, AZ", "Madison, WI"]

    with tqdm(total=len(major_cities), desc="Scraping Cities", unit="city") as pbar:
        for city in major_cities:
            scrape_and_store_jobs(city)
            sleep_time = random.uniform(2, 5)  # Random delay between 2-5 seconds
            print(f"✅ Finished scraping {city}. Sleeping for {sleep_time:.2f} seconds...")
            time.sleep(sleep_time)
            pbar.update(1)

if __name__ == "__main__":
    main()
