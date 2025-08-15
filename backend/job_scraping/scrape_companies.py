import pandas as pd
import requests
from googlesearch import search
from bs4 import BeautifulSoup
from tqdm import tqdm
import time
import random

# Load and work directly with companies.csv
input_file = "companies.csv"
df = pd.read_csv(input_file, dtype=str)
HEADERS_LIST = [
    {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"},
    {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"},
    {"User-Agent": "Mozilla/5.0 (X11; Ubuntu; Linux x86_64)"},
    {"User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X)"}
]



# Function to search for a company website
def get_company_website(company_name):
    try:
        query = f"{company_name} official site"
        results = list(search(query))
        if results:
            return results[0]
    except Exception as e:
        print(f"Error searching website for {company_name}: {e}")
    return None

# Function to fetch and scrape a company description
def get_company_description(company_name):
    try:
        query = f"{company_name} site:linkedin.com/company"
        results = list(search(query, num=5))
        for url in results:
            if "linkedin.com/company" in url:
                headers = random.choice(HEADERS_LIST)
                response = requests.get(url, headers=headers, timeout=10)
                if response.status_code == 200:
                    soup = BeautifulSoup(response.text, 'html.parser')
                    
                    # Look for the OpenGraph or meta description
                    og_desc = soup.find("meta", property="og:description")
                    if og_desc and og_desc.get("content"):
                        return og_desc["content"]
                    
                    meta_desc = soup.find("meta", attrs={"name": "description"})
                    if meta_desc and meta_desc.get("content"):
                        return meta_desc["content"]
                    
                    # Fallback: get any <p> content
                    paragraphs = soup.find_all("p")
                    for p in paragraphs:
                        text = p.get_text(strip=True)
                        if 50 < len(text) < 500:
                            return text

                return url  # fallback to the page URL if parsing fails
    except Exception as e:
        print(f"Error getting LinkedIn description for {company_name}: {e}")
    return None


# Function to get company logo from Clearbit
def get_company_logo(website_url):
    if isinstance(website_url, str) and website_url.strip():
        domain = website_url.replace('https://', '').replace('http://', '').split('/')[0]
        logo_url = f"https://logo.clearbit.com/{domain}"
        response = requests.get(logo_url)
        if response.status_code == 200:
            return logo_url
    return None

# Update only missing values in the DataFrame with progress bar
def update_company_data(df):
    # Use tqdm to show progress bar over DataFrame rows
    for index in tqdm(range(len(df)), desc="Processing companies"):
        row = df.iloc[index]
        company_name = row["company"]
        
        # Update website only if missing
        if pd.isna(row["company_url_direct"]):
            website = get_company_website(company_name)
            if website:
                df.at[index, "company_url_direct"] = website
                time.sleep(2)
        
        # Update description only if missing
        if pd.isna(row["company_description"]):
            description = get_company_description(company_name)
            if description:
                df.at[index, "company_description"] = description
                time.sleep(2)
        
        # # Update logo only if missing and we have a website
        if pd.isna(row["company_logo"]) and not pd.isna(row["company_url_direct"]):
            logo = get_company_logo(str(row["company_url_direct"]))
            if logo:
                df.at[index, "company_logo"] = logo

# Run the update
update_company_data(df)

# Save directly back to companies.csv
df.to_csv(input_file, index=False)

print(f"Updated company data saved back to {input_file}")