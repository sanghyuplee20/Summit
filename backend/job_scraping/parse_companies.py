import pandas as pd
import requests
from googlesearch import search
import time

# Load and work directly with companies.csv
input_file = "companies.csv"
df = pd.read_csv(input_file, dtype=str)

# Function to search for a company website
def get_company_website(company_name):
    try:
        query = f"{company_name} official site"
        for result in search(query, tld="com", num_results=1, pause=2):
            return result
    except Exception as e:
        print(f"Error searching website for {company_name}: {e}")
    return None

# Function to search for a company description
def get_company_description(company_name):
    try:
        query = f"{company_name} company description"
        for result in search(query, tld="com", num_results=1, pause=2):
            return result
    except Exception as e:
        print(f"Error searching description for {company_name}: {e}")
    return None

# Function to get company logo from Clearbit
def get_company_logo(website_url):
    if isinstance(website_url, str) and website_url.strip():  # Ensure website_url is a valid string
        domain = website_url.replace('https://', '').replace('http://', '').split('/')[0]
        logo_url = f"https://logo.clearbit.com/{domain}"
        response = requests.get(logo_url)
        if response.status_code == 200:
            return logo_url
    return None

# Update only missing values in the DataFrame
def update_company_data(df):
    for index, row in df.iterrows():
        company_name = row["company"]
        
        # Update website only if missing
        if pd.isna(row["company_url"]):
            website = get_company_website(company_name)
            if website:
                df.at[index, "company_url"] = website
                time.sleep(2)  # Avoid hitting Google too fast
        
        # Update description only if missing
        if pd.isna(row["company_description"]):
            description = get_company_description(company_name)
            if description:
                df.at[index, "company_description"] = description
                time.sleep(2)
        
        # Update logo only if missing and we have a website
        if pd.isna(row["company_logo"]) and not pd.isna(row["company_url"]):
            logo = get_company_logo(str(row["company_url"]))
            if logo:
                df.at[index, "company_logo"] = logo

# Run the update
update_company_data(df)

# Save directly back to companies.csv
df.to_csv(input_file, index=False)

print(f"Updated company data saved back to {input_file}")