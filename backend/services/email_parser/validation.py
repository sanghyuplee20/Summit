import json
from email_classifier import is_job_related
from transformers import BertTokenizer, BertForSequenceClassification
import os

base_dir = os.path.dirname(os.path.abspath(__file__))
model_path = os.path.join(base_dir, "fine_tuned_bert")

tokenizer = BertTokenizer.from_pretrained(model_path, local_files_only=True)
model = BertForSequenceClassification.from_pretrained(model_path, num_labels=2)
model.eval()

def validate_emails(json_file):
    # Load validation data
    with open(json_file, "r", encoding="utf-8") as f:
        data = json.load(f)

    correct = 0
    total = len(data)

    actual_correct = 0
    predicted_correct_for_actual = 0

    print("----- Validation Results -----")
    for idx, item in enumerate(data, 1):
        # Concatenate the text fields into one string
        email_text = (
            f"Subject: {item.get('subject', '')}\n"
            f"From: {item.get('from', '')}\n"
            f"Body: {item.get('body', '')}"
        )

        # Get model prediction
        predicted_is_job_related = is_job_related(email_text, tokenizer, model)
        predicted_label = 1 if predicted_is_job_related else 0
        true_label = item["label"]

        if (true_label == 1):
            actual_correct += 1
            if predicted_label == 1:
                predicted_correct_for_actual += 1

        # Check correctness
        is_correct = (predicted_label == true_label)
        if is_correct:
            correct += 1

        # Print out details
        print(f"Email {idx}:")
        print(f"\nemail_subject: {item.get('subject', '')}")
        print(f"  Predicted: {predicted_label} | Actual: {true_label} | Correct: {is_correct}")
        print("-" * 40)

    accuracy = correct / total if total else 0
    accuracy_for_actual = predicted_correct_for_actual / actual_correct if actual_correct else 0
    print(f"\nAccuracy: {accuracy:.2f} ({correct}/{total})")
    print(f"Accuracy for actual job-related emails: {accuracy_for_actual:.2f} ({predicted_correct_for_actual}/{actual_correct})")

# 5. Run the validation when executing this script directly
if __name__ == "__main__":
    validate_emails("./data/validation_email_data.json")