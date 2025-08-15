import openai
import json
from tqdm import tqdm
from pydantic import BaseModel
import dotenv
import os
from . import email_classifier
from transformers import BertTokenizer, BertForSequenceClassification

dotenv.load_dotenv()
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "secret-key")
client = openai.OpenAI(api_key=OPENAI_API_KEY)
# with open("job_email_parsing_prompt.txt", "r", encoding="utf-8") as file:
#     prompt_string = file.read()

base_dir = os.path.dirname(os.path.abspath(__file__))
file_path = os.path.join(base_dir, "job_email_parsing_prompt.txt")

model_path = os.path.join(base_dir, "fine_tuned_bert")

tokenizer = BertTokenizer.from_pretrained(model_path, local_files_only=True)
model = BertForSequenceClassification.from_pretrained(model_path, num_labels=2)
model.eval()

with open(file_path, "r", encoding="utf-8") as file:
    content = file.read()

class ParsedEmail(BaseModel):
    job_related: str
    company_name: str | None
    job_name: str | None
    job_id: str | None
    application_status: str
    deadline: str | None
    sender_name: str | None
    sender_email: str | None
    additional_info: str | None

def parse_email(email, sent_date=None):
    if email is None:
        return
    if not email_classifier.is_job_related(email, tokenizer, model):
        return ParsedEmail(
            job_related="No",
            company_name="null",
            job_name="null",
            job_id="null",
            application_status="null",
            deadline="null",
            sender_name="null",
            sender_email="null",
            additional_info="null"
        ).dict()
    try:
        email_content = email
        # Add sent date to the prompt if available
        if sent_date:
            email_content = f"""
            Email sent date: {sent_date}
            
            {email_content}
            """
        
        response = client.beta.chat.completions.parse(
            model="gpt-4o-2024-08-06",
            messages=[
                {"role": "system", "content": content},
                {"role": "user", "content": email_content}
            ],
            response_format=ParsedEmail,
        )
        return response.choices[0].message.parsed.dict()
    except Exception as e:
        return {"error": str(e)}

def parse_emails_from_json(file_path, output_path="actual_data.json"):
    try:
        with open(file_path, "r", encoding="utf-8") as file:
            emails = json.load(file)
        
        if not isinstance(emails, list):
            return "Error: JSON must be a list of email objects."
        
        parsed_emails = []
        for email in tqdm(emails, desc="Parsing emails"):
            parsed_emails.append(parse_email(email))
        
        with open(output_path, "w", encoding="utf-8") as output_file:
            json.dump(parsed_emails, output_file, indent=4)
        
        return parsed_emails
    except json.JSONDecodeError as e:
        return f"Error decoding JSON: {str(e)}"
    except Exception as e:
        return f"Unexpected error: {str(e)}"

def compare_json_files(expected_json_path, actual_json_path):
    try:
        with open(expected_json_path, "r", encoding="utf-8") as expected_file:
            expected_data = json.load(expected_file)
        
        with open(actual_json_path, "r", encoding="utf-8") as actual_file:
            actual_data = json.load(actual_file)
        
        mismatches = [record for record in expected_data if record not in actual_data]
        missing_entries = [entry for entry in actual_data if entry not in expected_data]
        
        return {
            "mismatches": mismatches,
            "missing_entries": missing_entries,
            "parsed_emails": actual_data
        }
    except Exception as e:
        return {"error": str(e)}

def compute_accuracy(expected_json_path, actual_json_path):
    comparison_results = compare_json_files(expected_json_path, actual_json_path)
    if "error" in comparison_results:
        return comparison_results
    
    expected_records = comparison_results["mismatches"] + comparison_results["parsed_emails"]
    actual_records = comparison_results["parsed_emails"]
    
    if not expected_records or not actual_records:
        return {"accuracy_score": 0, "message": "No valid records to compare."}
    
    correct_matches = sum(1 for record in expected_records if record in actual_records)
    total_records = len(expected_records)
    
    accuracy = correct_matches / total_records if total_records > 0 else 0
    
    return {
        "accuracy_score": accuracy,
        "correct_matches": correct_matches,
        "total_records": total_records
    }

def main():
    # json_file_path = "emails.json"
    # expected_data_path = "expected_data.json"
    # actual_data_path = "actual_data.json"
    
    # print("Parsing emails from JSON...")
    # #parse_emails_from_json(json_file_path, actual_data_path)
    
    # print("Comparing JSON files...")
    # comparison_results = compare_json_files(expected_data_path, actual_data_path)
    # print(json.dumps(comparison_results["mismatches"], indent=4))
    
    # print("Computing Accuracy...")
    # accuracy_results = compute_accuracy(expected_data_path, actual_data_path)
    # print(json.dumps(accuracy_results, indent=4))
    email = """
    Dear John Doe,
    Thank you for your application for the Software Engineer position at Tech Innovations Inc. We appreciate your interest in joining our team.
    We are currently reviewing applications and will be in touch with you soon regarding the next steps in the hiring process.
    If you have any questions, please feel free to reach out.
    Best regards,
    Jane Smith
    HR Manager
    Tech Innovations Inc.
    """

    print(parse_email(None))

if __name__ == "__main__":
    main()
