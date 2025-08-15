import torch


def is_job_related(email_text, tokenizer, model):
    inputs = tokenizer(email_text, return_tensors="pt", truncation=True, padding=True, max_length=512)
    
    with torch.no_grad():
        outputs = model(**inputs)
        logits = outputs.logits
    
    probs = torch.softmax(logits, dim=1).tolist()[0]  # [P(class 0), P(class 1)]
    prediction = torch.argmax(logits, dim=1).item()
    
    return prediction == 1  