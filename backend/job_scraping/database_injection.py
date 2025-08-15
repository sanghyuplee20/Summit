import pandas as pd
import re
from supabase import create_client, Client
import os
from dotenv import load_dotenv
import glob
from tqdm import tqdm

load_dotenv()
SUPABASE_URL = os.getenv("SUPABASE_URL", "https://vdsembylkzdexfanjatb.supabase.co")
SUPABASE_KEY = os.getenv("SUPABASE_KEY", "secret-key")

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

def parse_employee_range(emp_str):
    """
    Parse a string representing the number of employees.
    
    Examples:
      - "11 to 50" returns (11, 50)
      - "10,000" returns (10000, 10000)
      - Non-numeric or null values return (None, None)
    """
    if pd.isnull(emp_str):
        return None, None

    emp_str = str(emp_str).strip()
    
    if "to" in emp_str:
        parts = emp_str.split("to")
        try:
            lower = int(re.sub(r"[^\d]", "", parts[0]))
            upper = int(re.sub(r"[^\d]", "", parts[1]))
            return lower, upper
        except Exception:
            return None, None
    else:
        try:
            num = int(re.sub(r"[^\d]", "", emp_str))
            return num, num
        except Exception:
            return None, None

def upload_csv_to_supabase(csv_file_path: str):
    '''
    Uploads company data from a CSV file to the Supabase database

    Args:
        csv_file_path (str): The path to the CSV file.
    '''
    df = pd.read_csv(csv_file_path)
    
    # Map CSV columns to Supabase schema columns
    column_mapping = {
        "company": "name",
        "company_industry": "industry",
        "company_url_direct": "website",
        "company_logo": "logo_url",
        "company_addresses": "address",
        "company_description": "description"
    }
    df.rename(columns=column_mapping, inplace=True)
    
    # Process the employee count column to extract lower and upper bounds
    df[['num_emp_lower', 'num_emp_upper']] = df.apply(
        lambda row: pd.Series(parse_employee_range(row.get("company_num_employees"))), axis=1
    )
    
    # Convert employee count columns to nullable integer types
    df["num_emp_lower"] = df["num_emp_lower"].astype("Int64")
    df["num_emp_upper"] = df["num_emp_upper"].astype("Int64")
    
    # Drop columns that don't exist in the Supabase schema
    columns_to_drop = ["company_num_employees", "company_url", "company_revenue"]
    df.drop(columns=[col for col in columns_to_drop if col in df.columns], inplace=True)
    
    valid_columns = [
        "name", "industry", "website", "description", 
        "logo_url", "address", "num_emp_lower", "num_emp_upper"
    ]
    df = df[valid_columns]
    
    # Filter out rows with missing required fields, such as "name"
    df = df[df["name"].notnull()]
    
    # Replace NaN values with None so that JSON conversion works correctly
    data = df.where(pd.notnull(df), None).to_dict(orient='records')
    
    response = supabase.table("companies").insert(data).execute()
    print(response)
    

    import pandas as pd

def get_company_id(company_name):
    try:
        response = supabase.table("companies") \
            .select("id") \
            .eq("name", company_name) \
            .limit(1) \
            .execute()
        
        if response.data:
            return response.data[0]["id"]
        else:
            print(f"Company '{company_name}' not found. Skipping.")
            return None
    except Exception as e:
        print(f"Error fetching company ID for '{company_name}': {e}")
        return None

def upload_job_listings_to_supabase(csv_file_path: str):
    df = pd.read_csv(csv_file_path)
    
    # Map CSV columns to Supabase schema columns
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
    df.rename(columns=column_mapping, inplace=True)

    if df.empty:
        print(f"Skipping empty file: {csv_file_path}")
        return
    
    # Ensure all required fields are present
    required_fields = ["site", "job_url", "title", "company", "location"]
    missing_cols = [col for col in required_fields if col not in df.columns]
    if missing_cols:
        print(f"Missing required columns in {csv_file_path}: {missing_cols}")
        return
    
    df["site_id"] = df["site_id"].astype(str)
    df["salary_min"] = pd.to_numeric(df["salary_min"], errors="coerce").astype("Int64")
    df["salary_max"] = pd.to_numeric(df["salary_max"], errors="coerce").astype("Int64")
    df["is_remote"] = df["is_remote"].astype(bool)
    df["date_posted"] = pd.to_datetime(df["date_posted"], errors="coerce").dt.strftime('%Y-%m-%dT%H:%M:%SZ')

    # Drop rows with missing required fields
    df = df.dropna(subset=required_fields)

    df["company"] = df["company"].apply(get_company_id)
    df = df.dropna(subset=["company"])  # Drop rows where company ID is missing

    valid_columns = [
        "site_id", "site", "job_url", "location", "title", "company", 
        "date_posted", "salary_min", "salary_max", "currency", 
        "is_remote", "job_level", "job_function", "description"
    ]
    df = df[valid_columns]

    data = df.where(pd.notnull(df), None).to_dict(orient='records')

    if not data:
        print(f"No valid data in {csv_file_path}. Skipping.")
        return
    
    chunk_size = 500
    for i in range(0, len(data), chunk_size):
        chunk = data[i:i + chunk_size]
        try:
            response = supabase.table("job_list").insert(chunk).execute()
            print(f"Uploaded {len(chunk)} records from {csv_file_path}")
        except Exception as e:
            print(f"Error inserting chunk from {csv_file_path}: {e}")

if __name__ == "__main__":
    # upload_csv_to_supabase("final.csv")
    folder_path = "./csv"
    csv_files = glob.glob(os.path.join(folder_path, "*.csv"))

    with tqdm(total=len(csv_files), desc="Uploading Files", unit="file") as pbar:
        for csv_file in csv_files:
            try:
                upload_job_listings_to_supabase(csv_file)
                pbar.update(1)
            except Exception as e:
                print(f"\nError uploading {csv_file}: {e}")