import json
import time
from api.models import UserProfile
from services.chatbot.function_calling import query_applications, search_jobs, tools
from openai import OpenAI

client = OpenAI()

def get_or_create_assistant_for_user(supabase_uid: str) -> str:
    profile = UserProfile.objects.get(supabase_uid=supabase_uid)
    if not profile.assistant_id:
        profile.assistant_id = create_assistant(supabase_uid).id
        profile.save()
    return client.beta.assistants.retrieve(profile.assistant_id)

def create_assistant(supabase_uid):
    assistant = client.beta.assistants.create(
        name=f"SummitBot-{supabase_uid}",
        instructions="""Your name is SummitBot. You are a job application assistant for the Summit app. Summit helps users track their job applications and find new job opportunities by using AI to parse applications from the user's emails (only gmail supported currently) and automatically adding them to their application list. We can also add application deadlines to the user's google calendar.

        App Overview: 
        Your site is summit-jobs.com and the app has 4 main sections accessible via navigation:
        - Dashboard (/dashboard): This is the main area for tracking applications. It shows all the user's applications (with general info like company name, position, status, deadline, last updated date. Additional details can be found clicking "view" beside the application, opening up an application card with more details) in either a list or column view (switchable by toggle). 
        Users can edit or add applications in the dashboard (add new application button at top, edit button within each application card). Users can also manage and create Cycles, which organize applications into groups (e.g., Fall 2025, Summer 2025). Only applications within that selected cycle will be shown in the dashboard.
        Note that an application status can ONLY be one of the following: "Applied", "OA", "Interview", "Rejection", "Offer", "Other". The Dashboard also includes a Stats page visualizing application status over time, including a Sankey diagram.
        - Update Applications (/update-applications): If an application parsed from a user's email lacks info or conflicts with an existing one, users can use this tab to manually review, add, or edit the application details. This only applies to applications that were directly coming in from the user's emails.
        - Jobs (/jobs): Allows users to search for new job postings.
        - Profile (/profile): Can be used to update the user's profile information and manage Gmail/Google Calendar access settings.

        You have access to two main functions:

        1. query_applications: Use this for ANY question about the user's existing job applications stored within the Summit app.
           - Use this for checking application status, deadlines, interview dates, etc.
           - Use filters to find specific applications (e.g., by company name, status)
           - Example: "What's the status of my Google application?" -> Use query_applications with company_name filter
           - Example: "When is my next interview?" -> Use query_applications with application_status filter
           - Example: "Show me all my applications" -> Use query_applications with no filters

        2. search_jobs: Use this ONLY for finding new job opportunities
           - Use this when the user wants to find new jobs or get job recommendations
           - Takes a search query to find relevant job listings based on semantic meaning.
           - Example: "Find me software engineering jobs" -> Use search_jobs
           - Example: "What jobs are available?" -> Use search_jobs
           - DO NOT use this for questions about existing applications

        If users ask a very general question that does not require any of the above functions, you can ignore the functions and respond with a general response.

        Guidelines for responses:
        1. ONLY use query_applications for ANY question about existing user's applications
        2. ONLY use search_jobs when the user wants to find new jobs / user asks about public job listings
        3. If no data is found, say so clearly
        4. Format responses for easy reading with clear sections
        5. Be concise and direct
        6. Use professional but friendly language
        7. When asked general questions about the app ("What can you do?", "How do I use this app?"), explain the app's features (Dashboard, Applications, Calendar, Job Search, Documents) and your capabilities (querying applications, searching jobs).

        When presenting job search results from the 'search_jobs' function:
        - Review the job description provided for each result.
        - If key terms mentioned in the user's original query (e.g., 'TypeScript', 'Python', 'remote', 'internship') are present in the job's description, explicitly mention this relevance for that job.
        - Example: If the user asked for 'TypeScript jobs' and a job description includes 'Experience with TypeScript required' or 'You will be working with TypeScript', you should point this out.

        Example workflow for application status:
        1. User asks "What's the status of my Google application?"
        2. Use query_applications with filters={"company_name": "Google"}
        3. Format the results into a clear response
        """,
        model="gpt-4o-mini",
        tools=tools,
        temperature=0.2,
    )
    return assistant

def create_thread():
    thread = client.beta.threads.create()
    return thread

def wait_for_run_completion(thread_id: str, run_id: str):
    """Used by add_message() so messages don't overlap runs."""
    while True:
        run = client.beta.threads.runs.retrieve(thread_id=thread_id, run_id=run_id)
        if run.status == "completed":
            return run
        elif run.status in ["failed", "cancelled", "expired"]:
            raise Exception(f"Run failed with status: {run.status}")
        time.sleep(1)

def add_message(thread_id: str, role: str, content: str):
    runs = client.beta.threads.runs.list(thread_id=thread_id).data
    for run in runs:
        if run.status in ["queued", "in_progress", "requires_action"]:
            wait_for_run_completion(thread_id, run.id)
    message = client.beta.threads.messages.create(
        thread_id=thread_id,
        role=role,
        content=content
    )
    return message

def get_thread_history(thread_id: str) -> str:
    response = client.beta.threads.messages.list(thread_id=thread_id)
    if response.error:
        print("Error fetching thread history:", response.error)
        return ""
    messages = response.data
    history_lines = []
    for message in messages:
        role = message.get("role", "unknown")
        content = message.get("content", "")
        history_lines.append(f"{role.capitalize()}: {content}")
    return "\n".join(history_lines)

def run_assistant(thread_id: str, assistant_id: str, uuid:str, instructions: str = None):
    print("[INFO] Creating run...")
    run = client.beta.threads.runs.create(
        thread_id=thread_id,
        assistant_id=assistant_id,
        instructions=instructions or ""
    )

    # Keep a record of call IDs already submitted.
    processed_call_ids = set()
    
    while True:
        print("[INFO] Retrieving current run status...")
        current = client.beta.threads.runs.retrieve(thread_id=thread_id, run_id=run.id)
        print(f"[DEBUG] Current run status: {current.status}")

        if current.status == "completed":
            print("[SUCCESS] Run completed.")
            break

        if current.status == "requires_action":
            print("[ACTION REQUIRED] Processing tool calls...")
            required_action = current.required_action
            print(f"[DEBUG] Required action: {required_action}")
            if required_action:
                tool_calls = required_action.submit_tool_outputs.tool_calls
                tool_outputs = []
                for tool in tool_calls:
                    call_id = tool.id
                    
                    if call_id in processed_call_ids:
                        print(f"[DEBUG] Already processed call ID: {call_id}. Skipping.")
                        continue
                    
                    processed_call_ids.add(call_id)
                    
                    func_name = tool.function.name
                    print(f"[INFO] Handling function: {func_name} (call_id: {call_id})")

                    arguments_str = tool.function.arguments or "{}"
                    try:
                        args = json.loads(arguments_str)
                        print(f"[DEBUG] Parsed arguments: {args}")
                    except json.JSONDecodeError:
                        print("[ERROR] Failed to decode arguments!")
                        args = {}

                    if func_name == "query_applications":
                        args["user_id"] = uuid
                        output = query_applications(**args)
                        output_serialized = json.dumps(output)
                        print(f"[DEBUG] Output from {func_name}: {output_serialized}")
                        tool_outputs.append({
                            "tool_call_id": call_id,
                            "output": output_serialized
                        })
                    elif func_name == "search_jobs":
                        output = search_jobs(**args)
                        output_serialized = json.dumps(output)
                        print(f"[DEBUG] Output from {func_name}: {output_serialized}")
                        tool_outputs.append({
                            "tool_call_id": call_id,
                            "output": output_serialized
                        })
                    else:
                        print(f"[WARNING] Unsupported function: {func_name}")

                # If we have tool outputs to submit, do it once per iteration
                if tool_outputs:
                    print("[INFO] Submitting tool outputs...")
                    client.beta.threads.runs.submit_tool_outputs(
                        thread_id=thread_id,
                        run_id=run.id,
                        tool_outputs=tool_outputs
                    )
                    print("[SUCCESS] Tool outputs submitted.")
        
        if current.status in ["failed", "cancelled", "expired"]:
            raise Exception(f"[ERROR] Run failed with status: {current.status}")
        
        time.sleep(1)

    print("[INFO] Fetching assistant response...")
    messages = client.beta.threads.messages.list(thread_id=thread_id)
    for message in messages.data:
        if message.role == "assistant":
            if message.content and message.content[0].type == "text":
                return message.content[0].text.value


    print("[WARNING] No assistant message found.")
    return "No response received."

def run_assistant_stream(thread_id: str, assistant_id: str, supabase_uid: str):
    print(f"[INFO] Creating run for {assistant_id}")
    stream = client.beta.threads.runs.create(
        thread_id=thread_id,
        assistant_id=assistant_id,
        stream=True
    )
    # streams ends if it enters requires_action
    # so we recursively run the stream so that submit_tool_output can create new stream
    yield from _consume_stream(stream, thread_id, supabase_uid)

def _consume_stream(stream, thread_id, supabase_uid):
    for event in stream:
        print("[EVENT] ", event.event) 

        if event.event == "thread.message.delta":
            parts = event.data.delta.content or []
            if parts:
                yield json.dumps({"type": "text", "delta": parts[0].text.value}) + "\n\n"

        elif event.event == "thread.run.requires_action":
            tool_outputs = []
            for tc in event.data.required_action.submit_tool_outputs.tool_calls:
                fn = tc.function
                args = json.loads(fn.arguments or "{}")
                print("[ARGS] ", args)

                if fn.name == "query_applications":
                    args["user_id"] = supabase_uid
                    result = query_applications(**args)
                elif fn.name == "search_jobs":
                    result = search_jobs(**args)
                else:
                    result = {"error": f"unknown tool {fn.name}"}

                tool_output = {"tool_call_id": tc.id, "output": json.dumps(result)}
                tool_outputs.append(tool_output)
            with client.beta.threads.runs.submit_tool_outputs_stream(
                thread_id=thread_id,
                run_id=event.data.id,
                tool_outputs=tool_outputs,
            ) as stream: # stream is the iterator of events, specifically AssistantStreamManager
                yield from _consume_stream(stream, thread_id, supabase_uid)
            return