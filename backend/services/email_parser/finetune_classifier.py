import json
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader
from transformers import BertTokenizer, BertForSequenceClassification
from sklearn.model_selection import train_test_split
from tqdm import tqdm

tokenizer = BertTokenizer.from_pretrained("bert-base-uncased")
model = BertForSequenceClassification.from_pretrained("bert-base-uncased", num_labels=2)

class EmailDataset(Dataset):
    def __init__(self, emails, labels):
        self.emails = emails
        self.labels = labels
        self.tokenizer = tokenizer

    def __len__(self):
        return len(self.emails)

    def __getitem__(self, idx):
        email_data = self.emails[idx]
        label = self.labels[idx]

        # Combine subject and body for the full email text
        email_text = f"Subject: {email_data['subject']}\n\n{email_data['body']}"
        
        inputs = self.tokenizer(
            email_text,
            return_tensors="pt",
            truncation=True,
            padding='max_length',
            max_length=512
        )
        
        input_ids = inputs['input_ids'].squeeze()
        attention_mask = inputs['attention_mask'].squeeze()
        
        return {
            'input_ids': input_ids,
            'attention_mask': attention_mask,
            'label': torch.tensor(label, dtype=torch.long)
        }

# Load the dataset
with open("./data/finetune_email_data.json", "r", encoding='utf-8') as f:
    data = json.load(f)

emails = [{"subject": entry["subject"], "body": entry["body"][:1000]} for entry in data]
labels = [entry["label"] for entry in data]

train_emails, test_emails, train_labels, test_labels = train_test_split(
    emails, labels, test_size=0.2, random_state=42
)

train_dataset = EmailDataset(train_emails, train_labels)
test_dataset = EmailDataset(test_emails, test_labels)

train_loader = DataLoader(train_dataset, batch_size=8, shuffle=True)
test_loader = DataLoader(test_dataset, batch_size=8, shuffle=False)

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
model.to(device)
optimizer = optim.AdamW(model.parameters(), lr=1e-5)
criterion = nn.CrossEntropyLoss()
epochs = 3

model.train()
for epoch in range(epochs):
    total_loss = 0
    for batch in tqdm(train_loader, desc=f"Training Epoch {epoch+1}/{epochs}"):
        input_ids = batch['input_ids'].to(device)
        attention_mask = batch['attention_mask'].to(device)
        labels = batch['label'].to(device)

        optimizer.zero_grad()
        
        outputs = model(input_ids=input_ids, attention_mask=attention_mask, labels=labels)
        loss = outputs.loss
        loss.backward()
        optimizer.step()
        
        total_loss += loss.item()
    
    print(f"Epoch {epoch+1}/{epochs} - Loss: {total_loss / len(train_loader)}")

# Save the fine-tuned model
model.save_pretrained("fine_tuned_bert")
tokenizer.save_pretrained("fine_tuned_bert")

# Evaluation
model.eval()
correct = 0
total = 0

with torch.no_grad():
    for batch in test_loader:
        input_ids = batch['input_ids'].to(device)
        attention_mask = batch['attention_mask'].to(device)
        labels = batch['label'].to(device)

        outputs = model(input_ids=input_ids, attention_mask=attention_mask)
        _, predicted = torch.max(outputs.logits, dim=1)
        
        total += labels.size(0)
        correct += (predicted == labels).sum().item()

print(f"Test Accuracy: {100 * correct / total:.2f}%")