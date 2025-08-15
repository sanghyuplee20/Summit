import importlib
import json
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from django.test import SimpleTestCase

mod = importlib.import_module("services.chatbot.assistant")


def _mock_client():
    c = MagicMock()
    c.beta = MagicMock()
    c.beta.assistants.retrieve.return_value = "ASSISTANT"
    c.beta.assistants.create.return_value = SimpleNamespace(id="new-id")
    c.beta.threads.create.return_value = SimpleNamespace(id="thread-id")
    runs = c.beta.threads.runs
    runs.list.return_value = SimpleNamespace(data=[])
    runs.retrieve.return_value = SimpleNamespace(status="completed")
    runs.create.return_value = SimpleNamespace(id="run-id", status="completed")
    msgs = c.beta.threads.messages
    msgs.create.return_value = "MESSAGE"
    msgs.list.return_value = SimpleNamespace(
        error=None,
        data=[SimpleNamespace(role="assistant", content=[SimpleNamespace(type="text", text=SimpleNamespace(value="hi"))])],
    )
    return c


class AssistantTests(SimpleTestCase):
    def setUp(self):
        self.client_patcher = patch.object(mod, "client", _mock_client())
        self.client_patcher.start()
        self.profile = MagicMock(supabase_uid="su", assistant_id="")
        self.user_patcher = patch.object(mod, "UserProfile")
        self.mock_user = self.user_patcher.start()
        self.mock_user.objects.get.return_value = self.profile

    def tearDown(self):
        self.client_patcher.stop()
        self.user_patcher.stop()

    @patch.object(mod, "create_assistant", return_value=SimpleNamespace(id="new-id"))
    def test_get_or_create_creates(self, _):
        aid = mod.get_or_create_assistant_for_user("su")
        self.profile.save.assert_called_once()
        self.assertEqual(aid, "ASSISTANT")

    @patch.object(mod, "create_assistant")
    def test_get_or_create_existing(self, mock_create):
        self.profile.assistant_id = "aid"
        mod.get_or_create_assistant_for_user("su")
        mock_create.assert_not_called()

    @patch.object(mod.time, "sleep")
    def test_wait_for_run_completion(self, _):
        run = mod.wait_for_run_completion("t", "r")
        self.assertEqual(run.status, "completed")

    @patch.object(mod.time, "sleep")
    def test_wait_for_run_failure(self, _):
        mod.client.beta.threads.runs.retrieve.return_value = SimpleNamespace(status="failed")
        with self.assertRaises(Exception):
            mod.wait_for_run_completion("t", "r")

    @patch.object(mod, "wait_for_run_completion")
    def test_add_message(self, mock_wait):
        queued = SimpleNamespace(id="1", status="queued")
        mod.client.beta.threads.runs.list.return_value = SimpleNamespace(data=[queued])
        out = mod.add_message("tid", "user", "hello")
        mock_wait.assert_called_once_with("tid", "1")
        self.assertEqual(out, "MESSAGE")

    def test_run_assistant_returns(self):
        resp = mod.run_assistant("tid", "aid", "uuid")
        self.assertEqual(resp, "hi")

    def test_consume_stream(self):
        text_ev = SimpleNamespace(
            event="thread.message.delta",
            data=SimpleNamespace(delta=SimpleNamespace(content=[SimpleNamespace(text=SimpleNamespace(value="yo"))])),
        )
        tc = SimpleNamespace(
            id="c1",
            function=SimpleNamespace(name="query_applications", arguments="{}"),
        )
        act_data = SimpleNamespace(
            id="run-id",
            required_action=SimpleNamespace(submit_tool_outputs=SimpleNamespace(tool_calls=[tc])),
        )
        ra_ev = SimpleNamespace(event="thread.run.requires_action", data=act_data)
        empty_ctx = MagicMock()
        empty_ctx.__enter__.return_value = []
        empty_ctx.__exit__.return_value = False
        mod.client.beta.threads.runs.submit_tool_outputs_stream.return_value = empty_ctx
        with patch.object(mod, "query_applications", return_value={"ok": True}):
            stream = mod._consume_stream(iter([text_ev, ra_ev]), "tid", "uid")
            out = list(stream)
        self.assertTrue(any("yo" in s for s in out))
