import json
from services.chatbot.assistant import create_assistant, create_thread, add_message, run_assistant, run_assistant_stream, get_or_create_assistant_for_user

def handle_user_query(user_query: str, supabase_uid: str, thread_id: str = None) -> dict:
    if not thread_id:
        thread_id = create_thread().id
    
    add_message(thread_id, role="user", content=user_query)
    print("added user message")

    assistant = create_assistant()
    print("created assistant")
    
    assistant_response_content = run_assistant(thread_id, assistant.id, supabase_uid, instructions=assistant.instructions)
    print("ran assistant")
    print("assistant response content:", assistant_response_content)

    if isinstance(assistant_response_content, str):
        add_message(thread_id, role="assistant", content=assistant_response_content)
    else:
        print(f"Warning: Assistant response was not a string: {assistant_response_content}")
        add_message(thread_id, role="assistant", content=str(assistant_response_content))

    return {
        "thread_id": thread_id,
        "response": assistant_response_content
    }

def handle_user_query_stream(user_query: str, supabase_uid: str, thread_id: str = None):
    print(f"using thread: {thread_id}")
    if not thread_id:
        thread_id = create_thread().id

    add_message(thread_id, role="user", content=user_query)
    print("added user message")

    assistant = get_or_create_assistant_for_user(supabase_uid)
    print("created assistant")

    def event_generator():
        full_reply_parts: list[str] = []
        for chunk in run_assistant_stream(thread_id, assistant.id, supabase_uid):
            # from chunck to str
            obj = json.loads(chunk)
            text_delta = ""
            if obj.get("type") == "text":
                if isinstance(obj["delta"], str):
                    text_delta = obj["delta"]
                else:
                    text_delta = "".join(d.get("content", "") for d in obj["delta"])
            else:
                text_delta = obj.get("response", "")
            # append that str to full_reply
            full_reply_parts.append(text_delta)
            full_reply = "".join(full_reply_parts)

            yield f"data: {chunk}\n\n"
        # add full_reply of bot to message for maintaining full context
        if full_reply:
            add_message(thread_id, role="assistant", content=full_reply)

    print("streaming response")
    return thread_id, event_generator()