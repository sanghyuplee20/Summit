import json
import os
import tempfile
from django.test import SimpleTestCase
from unittest.mock import patch, MagicMock

from services.email_parser import email_parsing as ep

class EmailParsingSimpleTest(SimpleTestCase):
    def test_parse_none_returns_none(self):
        self.assertIsNone(ep.parse_email(None))

    @patch('services.email_parser.email_parsing.email_classifier.is_job_related', return_value=False)
    def test_parse_not_job_returns_default_dict(self, mock_is_job):
        res = ep.parse_email("some random text")
        self.assertIsInstance(res, dict)
        self.assertIn('job_related', res)
        self.assertEqual(res['job_related'], 'No')

    @patch('services.email_parser.email_parsing.email_classifier.is_job_related', return_value=True)
    @patch('services.email_parser.email_parsing.client')
    def test_parse_email_success(self, mock_client, mock_is_job):
        fake_parsed = {
            "job_related": "Yes",
            "company_name": "ACME",
            "job_name": "Engineer",
            "job_id": "123",
            "application_status": "Applied",
            "deadline": "2025-05-01",
            "sender_name": "HR",
            "sender_email": "hr@acme.com",
            "additional_info": "None"
        }
        choice = MagicMock(
            message=MagicMock(
                parsed=MagicMock(dict=MagicMock(return_value=fake_parsed))
            )
        )
        fake_response = MagicMock(choices=[choice])
        mock_client.beta.chat.completions.parse.return_value = fake_response

        res = ep.parse_email("dummy email text", sent_date="2025-01-01T00:00:00Z")
        self.assertEqual(res['job_related'], 'Yes')
        self.assertEqual(res['company_name'], 'ACME')
        self.assertEqual(res['deadline'], '2025-05-01')

    def test_compare_json_files_struct(self):
        td = tempfile.mkdtemp()
        expected = os.path.join(td, "exp.json")
        actual   = os.path.join(td, "act.json")
        json.dump([{"a":1}], open(expected, 'w'))
        json.dump([{"b":2}], open(actual,   'w'))

        out = ep.compare_json_files(expected, actual)
        self.assertIsInstance(out, dict)
        self.assertIn("mismatches", out)
        self.assertIn("missing_entries", out)
        self.assertIn("parsed_emails", out)

    def test_compute_accuracy_empty_lists(self):
        td = tempfile.mkdtemp()
        e = os.path.join(td, "e.json")
        a = os.path.join(td, "a.json")
        json.dump([], open(e, 'w'))
        json.dump([], open(a, 'w'))

        out = ep.compute_accuracy(e, a)
        self.assertIsInstance(out, dict)
        self.assertEqual(out.get("accuracy_score"), 0)