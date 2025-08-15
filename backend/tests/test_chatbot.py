from django.test import TestCase
from django.contrib.auth import get_user_model
from unittest.mock import patch, MagicMock

from api.models import UserProfile
import services.chatbot.assistant as asst
import services.chatbot.chat as chat

User = get_user_model()

class ChatbotSimpleTest(TestCase):
    def setUp(self):
        # create a user and profile with no assistant_id
        self.user = User.objects.create_user(username="u", password="p")
        self.profile = UserProfile.objects.create(
            user=self.user,
            supabase_uid="su",
            assistant_id=None
        )

    @patch("services.chatbot.assistant.client")
    @patch("services.chatbot.assistant.create_assistant")
    def test_get_or_create_assistant_for_user_creates(self, mock_create, mock_client):
        # no assistant_id then create_assistant called
        fake_assist = MagicMock(id="aid")
        mock_create.return_value = fake_assist
        mock_client.beta.assistants.retrieve.return_value = "bot"
        result = asst.get_or_create_assistant_for_user("su")
        self.assertEqual(result, "bot")

    @patch("services.chatbot.assistant.client")
    def test_create_assistant_returns(self, mock_client):
        fake = MagicMock(id="xid")
        mock_client.beta.assistants.create.return_value = fake
        out = asst.create_assistant("foobar")
        self.assertIs(out, fake)

    @patch("services.chatbot.assistant.client")
    def test_create_thread(self, mock_client):
        fake_thread = MagicMock(id="tid")
        mock_client.beta.threads.create.return_value = fake_thread
        thread = asst.create_thread()
        self.assertIs(thread, fake_thread)

    @patch("services.chatbot.assistant.client")
    def test_get_thread_history(self, mock_client):
        msgs = [
            {"role": "user", "content": "hi"},
            {"role": "assistant", "content": "hey there"}
        ]
        mock_client.beta.threads.messages.list.return_value = MagicMock(error=None, data=msgs)
        hist = asst.get_thread_history("t1")
        self.assertIn("User: hi", hist)
        self.assertIn("Assistant: hey there", hist)

    @patch("services.chatbot.chat.create_thread", return_value=MagicMock(id="t2"))
    @patch("services.chatbot.chat.add_message")
    @patch("services.chatbot.chat.create_assistant", return_value=MagicMock(id="aid", instructions="ins"))
    @patch("services.chatbot.chat.run_assistant", return_value="response-text")
    def test_handle_user_query(self, run_mock, ca_mock, am_mock, ct_mock):
        out = chat.handle_user_query("hello", "su")
        self.assertEqual(out["thread_id"], "t2")
        self.assertEqual(out["response"], "response-text")

    @patch("services.chatbot.chat.create_thread", return_value=MagicMock(id="t3"))
    @patch("services.chatbot.chat.add_message")
    @patch("services.chatbot.chat.get_or_create_assistant_for_user", return_value=MagicMock(id="aid"))
    @patch("services.chatbot.chat.run_assistant_stream", return_value=iter(['{"type":"text","delta":"X"}']))
    def test_handle_user_query_stream(self, stream_mock, get_mock, am_mock, ct_mock):
        tid, gen = chat.handle_user_query_stream("ping", "su")
        self.assertEqual(tid, "t3")
        data = list(gen)
        self.assertTrue(any("X" in d for d in data))