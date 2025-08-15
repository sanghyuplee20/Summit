from services.supabase_client import supabase
from services.embedding import generate_embedding

tools = [
    {
        "type": "function",
        "function": {
            "name": "query_applications",
            "description": (
                "This function queries the job applications database to retrieve or aggregate data from the 'applications' table. "
                "It is designed to answer questions about your existing job applications, such as checking application status, deadlines, and interview dates. \n\n"
                "When using this function, all filtering criteria must be provided within the 'filters' object. Do not pass any filter parameters as top-level arguments. "
                "For example, if you want to filter by company name and application status, you should supply the following in the 'filters' object: \n\n"
                "  \"filters\": { \"company_name\": \"Adobe\", \"application_status\": \"Interview\" } \n\n"
                "Passing filters outside the 'filters' object (for instance, as a top-level key like \"application_status\") will cause an error such as: \n\n"
                "  {\"error\":\"query_applications() got an unexpected keyword argument 'application_status'\"} \n\n"
                "Optional parameters 'order_by' and 'limit' can be used to sort the results in descending order and to restrict the number of records returned, respectively."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "user_id": {
                        "type": "string",
                        "description": (
                            "The unique user identifier (UUID) that scopes the query to a specific user. "
                            "This parameter is set automatically and does not need to be provided in the function call."
                        )
                    },
                    "filters": {
                        "type": "object",
                        "description": (
                            "An object containing all filtering criteria. All specific search fields must be included as key-value pairs within this object. "
                            "Accepted fields include: \n"
                            "- id (number): Application ID (bigint) \n"
                            "- company_name (string): Name of the company (supports partial matches) \n"
                            "- job_name (string): Title of the job \n"
                            "- job_id (string): Job ID or external reference \n"
                            "- application_status (string): Status (e.g., 'Interview', 'Offer') \n"
                            "- deadline (string): Deadline in YYYY-MM-DD format \n"
                            "- created_at (string): Timestamp when the application was created \n"
                            "- updated_at (string): Timestamp when the application was last updated \n"
                            "- sender_name (string): Name of the recruiter or contact \n"
                            "- sender_email (string): Email address of the recruiter or contact \n"
                            "- cycle (number): Application cycle or year (e.g., 2024) \n\n"
                            "Example: { \"company_name\": \"Adobe\", \"application_status\": \"Interview\" }"
                        ),
                        "additionalProperties": { "type": "string" }
                    },
                    "order_by": {
                        "type": "string",
                        "description": (
                            "The field name to order the results by in descending order. "
                            "For example: 'deadline' or 'updated_at'."
                        )
                    },
                    "limit": {
                        "type": "integer",
                        "description": (
                            "The maximum number of records to return, useful for controlling the size of the response."
                        )
                    }
                },
                "required": []
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "search_jobs",
            "description": (
                "Search for new job listings using semantic matching based on a user query. "
                "This function is for discovering external job opportunities, NOT for querying applications the user has already saved."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "The free-form text query describing the desired job (e.g., 'software engineer intern remote', 'data analyst jobs in New York')."
                    }
                },
                "required": ["query"]
            }
        }
    }
]



def query_applications(
    user_id: str,
    filters: dict = None,
    order_by: str = None,
    limit: int = None,
) -> list:
    print(f"[DEBUG] Filtering for user_id: {user_id}")
    

    query = supabase.table("applications").select("*")
    
    query = query.eq("user_id", user_id)

    if filters:
        if "cycle" in filters:
            cycle_value = filters["cycle"]
            if not str(cycle_value).isdigit():
                cycle_result = (
                    supabase.table("cycles")
                    .select("id")
                    .eq("user_id", user_id)
                    .ilike("name", cycle_value)
                    .limit(1)
                    .execute()
                )
                if cycle_result.data:
                    filters["cycle"] = cycle_result.data[0]["id"]
                else:
                    print(f"[DEBUG] No cycle found with name '{cycle_value}' for user {user_id}")
                    return []

        for field, value in filters.items():
            if field == "company_name":
                query = query.ilike(field, f"%{value}%")
            else:
                query = query.eq(field, value)
    
    if order_by:
        query = query.order(order_by, desc=True)
    
    if limit:
        query = query.limit(limit)
    
    results = query.execute().data
    print(f"[DEBUG] Returned {len(results)} rows")
    return results



def search_jobs(query: str) -> list:
    match_threshold = 0.4
    
    query_embedding = generate_embedding(query)
    semantic_result = supabase.rpc("match_jobs", {
        "query_embedding": query_embedding,
        "match_threshold": match_threshold,
        "match_count": 5
    }).execute()

    jobs = semantic_result.data
    unique_jobs = {job["id"]: job for job in jobs}.values()

    print("Query:", query)
    print("Number of matches:", len(unique_jobs))
    print("Detailed results:")
    for job in unique_jobs:
        print(f"\nJob:")
        print(f"  Title: {job.get('title')}")
        print(f"  Company: {job.get('companies', {}).get('name')}")
        print(f"  Level: {job.get('job_level')}")
        print(f"  Location: {job.get('location')}")
        print(f"  All fields: {job}")

    return list(unique_jobs)
