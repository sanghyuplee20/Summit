import mailbox
import json
import argparse
import os
import openai
from tqdm import tqdm
import dotenv

dotenv.load_dotenv()
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "secret-key")
client = openai.OpenAI(api_key=OPENAI_API_KEY)

def mbox_to_json(mbox_file, json_file, size):
    """
    Converts an MBOX file to JSON format.

    Args:
        mbox_file (str): Path to the input MBOX file.
        json_file (str): Path to save the output JSON file.
    """
    emails = []
    
    try:
        mbox = mailbox.mbox(mbox_file)
        email_count = 0
        for message in mbox:
            if email_count >= size:
                break
            email_data = {
                "subject": message["subject"],
                "from": message["from"],
                "to": message["to"],
                "date": message["date"],
                "body": get_email_body(message),
            }
            emails.append(email_data)
            email_count += 1

        # Save to JSON
        with open(json_file, "w", encoding="utf-8") as f:
            json.dump(emails, f, indent=4, ensure_ascii=False)

        print(f"Successfully converted {mbox_file} to {json_file}")

    except Exception as e:
        print(f"Error: {e}")

def additional_mbox_to_json(mbox_file, size):
    """
    Adds first 300 emails from an MBOX file to existing finetune_email_data.json with subject, from, body and label=0.

    Args:
        mbox_file (str): Path to the input MBOX file.
    """
    json_file = "./data/finetune_email_data.json"
    emails = []
    
    try:
        # Load existing data if file exists
        try:
            with open(json_file, "r", encoding="utf-8") as f:
                emails = json.load(f)
        except FileNotFoundError:
            emails = []  # Start with empty list if file doesn't exist
            
        mbox = mailbox.mbox(mbox_file)
        email_count = 0
        
        for message in mbox:
            if email_count >= size:
                break
                
            email_data = {
                "subject": message["subject"] if message["subject"] else "",
                "from": message["from"] if message["from"] else "",
                "body": get_email_body(message),
                "label": 0
            }
            emails.append(email_data)
            email_count += 1

        # Save updated data back to JSON
        with open(json_file, "w", encoding="utf-8") as f:
            json.dump(emails, f, indent=4, ensure_ascii=False)

        print(f"Successfully added {email_count} emails from {mbox_file} to {json_file}")

    except Exception as e:
        print(f"Error: {e}")

def get_email_body(message):
    """
    Extracts the email body from a message object.
    Handles multipart emails.

    Args:
        message (email.message.Message): Email message object.

    Returns:
        str: Email body as a string.
    """
    if message.is_multipart():
        for part in message.walk():
            content_type = part.get_content_type()
            if content_type == "text/plain":
                return part.get_payload(decode=True).decode(errors="ignore")
    else:
        return message.get_payload(decode=True).decode(errors="ignore")

    return ""

def classify_email_with_gpt(email_content):
    """Use GPT to classify if email is job application related"""
    try:
        prompt = f"""Classify if this email is related to a job application (1) or unrelated (0).
        Return only the number 1 or 0, nothing else.
        Email content:
        Subject: {email_content['subject']}
        From: {email_content['from']}
        To: {email_content['to']}
        Date: {email_content['date']}
        Body: {email_content.get('body', 'No body content')}
        """

        prompt = prompt[:500]
        
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",  # or "gpt-4" if you have access
            messages=[
                {"role": "system", "content": "You are a classifier that returns only 1 or 0."},
                {"role": "user", "content": prompt}
            ],
            max_tokens=1,
            temperature=0
        )
        
        return int(response.choices[0].message.content.strip())
    except Exception as e:
        print(f"GPT classification error: {str(e)}")
        return 0  # Default to unrelated if API fails

def process_emails_from_file(input_file='emails.json', output_file='processed_emails.json'):
    try:
        # Load JSON from file
        with open(input_file, 'r', encoding='utf-8') as f:
            email_data = json.load(f)
        
        # Process emails with progress bar
        processed_emails = []
        for email in tqdm(email_data, desc="Processing emails"):
            label = classify_email_with_gpt(email)
            print(label)
            processed_email = {
                "subject": email['subject'],
                "from": email['from'],
                "body": email['body'],
                "label": label,
            }
            processed_emails.append(processed_email)
        
        with open(output_file, 'w', encoding='utf-8') as f:
            json.dump(processed_emails, f, indent=2)
        print(f"\nProcessed data saved to {output_file}")
        
        return processed_emails
        
    except FileNotFoundError:
        print(f"Error: The file '{input_file}' was not found.")
        return None
    except json.JSONDecodeError:
        print(f"Error: The file '{input_file}' contains invalid JSON.")
        return None
    except Exception as e:
        print(f"An error occurred: {str(e)}")
        return None

def clean_json_file(input_file: str, output_file: str):
    # Load the JSON file
    with open(input_file, 'r', encoding='utf-8') as f:
        data = json.load(f)
    
    if not isinstance(data, list):
        print("The JSON file is not a list of items. Exiting.")
        return
    
    cleaned_data = []
    for item in data:
        if 'body' in item:
            item['body'] = item['body'].strip()

            if not item['body'].lower().startswith('<'):
                cleaned_data.append(item)
        else:
            cleaned_data.append(item)

    with open(output_file, 'w', encoding='utf-8') as f:
        json.dump(cleaned_data, f, indent=4, ensure_ascii=False)

    print(f"Cleaned data saved to {output_file}")

if __name__ == "__main__":
    # parser = argparse.ArgumentParser(description="Convert MBOX to JSON")
    # parser.add_argument("mbox_file", help="Path to the MBOX file")
    # parser.add_argument("json_file", help="Path to save the JSON file")
    
    # args = parser.parse_args()
    
    # if not os.path.exists(args.mbox_file):
    #     print("Error: MBOX file does not exist.")
    # else:
    #     mbox_to_json(args.mbox_file, args.json_file)
    # process_emails_from_file('./data/emails.json', './data/finetune_email_data.json')
    # mbox_file = "./data/additional_email.mbox"
    # additional_mbox_to_json(mbox_file)

    input_file = './data/validation_email_data_2.json'
    output_file = './data/validation_email_data_2.json'
    process_emails_from_file(input_file, output_file)
