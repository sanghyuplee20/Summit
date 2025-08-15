from services.supabase_client import supabase

def insert_test_application():
    test_data = {
        "company_name": "Google",
        "job_name": "Software Engineer Intern",
        "job_id": "123456",
        "application_status": "Interview",
        "deadline": "2025-03-15",
        "sender_name": "John Doe",
        "sender_email": "john.doe@google.com",
        "additional_info": None,
        "user_id": "f2855dd7-d9f1-4d20-87ec-7a6b5e4523d8"
    }

    response = supabase.table("applications").insert(test_data).execute()
    print("Insert response:", response)

if __name__ == "__main__":
    insert_test_application()
