from django.test import TestCase
from unittest.mock import patch

from api.tasks import filter_emails_task, process_job_related_emails_task


class FilterEmailsTaskTest(TestCase):
    @patch("api.tasks.get_email_detail")
    @patch("api.tasks.get_email_text")
    @patch("api.tasks.parse_email")
    def test_filter_emails_task_job_related(self, mock_parse_email, mock_get_email_text, mock_get_email_detail):
        user_id = 1
        email_id = "email123"
        emails = [{"id": email_id}]

        mock_get_email_detail.return_value = {}
        mock_get_email_text.return_value = "Sample email text"
        mock_parse_email.return_value = {
            "job_related": "Yes",
            "company_name": "Test Co",
            "job_name": "Engineer",
            "job_id": "job123",
            "application_status": "Applied",
            "deadline": "2025-01-01",
            "sender_name": "Recruiter",
            "sender_email": "recruiter@test.com",
            "additional_info": "None"
        }

        result = filter_emails_task((user_id, emails))
        self.assertEqual(result[0], user_id)
        self.assertEqual(len(result[1]), 1)
        self.assertEqual(result[1][0]["company_name"], "Test Co")


class ProcessJobRelatedEmailsTaskTest(TestCase):
    @patch("api.tasks.process_new_emails")
    def test_process_job_related_emails_task(self, mock_process_new_emails):
        data = (1, [{
            "company_name": "Test Co",
            "job_name": "Engineer",
            "job_id": "job123",
            "application_status": "Applied",
            "deadline": "2025-01-01",
            "sender_name": "Recruiter",
            "sender_email": "recruiter@test.com",
            "additional_info": "None"
        }])
        supabase_uid = "dummy_supabase_uid"
        mock_process_new_emails.return_value = {"status": "success"}

        result = process_job_related_emails_task(data, supabase_uid)
        self.assertEqual(result, {"status": "success"})
        mock_process_new_emails.assert_called_once_with(data, supabase_uid)