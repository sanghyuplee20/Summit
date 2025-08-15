import importlib
from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock, patch

from django.test import SimpleTestCase


# --------------------------------------------------------------------------- #
# Dynamically import the target module (services.embedding).                  #
# Change the string if your filename is different.                            #
# --------------------------------------------------------------------------- #
emb = importlib.import_module("services.embedding")  # <── adjust if needed


# helper to stub a two-step Supabase update chain: .update(...).eq(...).execute()
def _make_update_chain(mock_table):
    mock_update = MagicMock()
    mock_update.eq.return_value.execute.return_value = MagicMock(data={})
    mock_table.update.return_value = mock_update
    return mock_update


class EmbeddingCoverageTests(SimpleTestCase):
    """Fast, purely-in-memory tests that maximise line/branch coverage."""

    # --------------------------------------------------------------------- #
    # 1. generate_embedding – happy path                                    #
    # --------------------------------------------------------------------- #
    @patch.dict("os.environ", {"OPENAI_API_KEY": "fake-key"}, clear=True)
    @patch.object(emb, "OpenAI")
    def test_generate_embedding_success(self, mock_openai):
        fake_emb = [0.1, 0.2, 0.3]
        mock_openai.return_value.embeddings.create.return_value = MagicMock(
            data=[MagicMock(embedding=fake_emb)]
        )

        result = emb.generate_embedding("hello world")

        mock_openai.assert_called_once_with(api_key="fake-key")
        self.assertEqual(result, fake_emb)

    # --------------------------------------------------------------------- #
    # 2. update_application_with_embedding – success path                   #
    # --------------------------------------------------------------------- #
    @patch.object(emb, "generate_embedding", return_value=[9.9])
    @patch.object(emb, "supabase")
    def test_update_application_with_embedding(self, mock_supabase, _):
        apps_table = MagicMock()
        mock_supabase.table.return_value = apps_table
        update_chain = _make_update_chain(apps_table)

        emb.update_application_with_embedding(42, "text")

        mock_supabase.table.assert_called_with("applications")
        update_chain.eq.assert_called_with("id", 42)
        update_chain.eq.return_value.execute.assert_called_once()

    # --------------------------------------------------------------------- #
    # 3. update_application_with_embedding – error branch (swallowed)       #
    # --------------------------------------------------------------------- #
    @patch.object(emb, "generate_embedding", return_value=[7.7])
    @patch.object(emb, "supabase")
    def test_update_application_update_error(self, mock_supabase, _):
        apps_table = MagicMock()
        # simulate DB failure
        apps_table.update.side_effect = RuntimeError("db down")
        mock_supabase.table.return_value = apps_table

        # should NOT raise – function prints and returns None
        emb.update_application_with_embedding(99, "text")

    # --------------------------------------------------------------------- #
    # 4. update_all_applications_with_embeddings – skips existing           #
    # --------------------------------------------------------------------- #
    # @patch.object(emb, "update_application_with_embedding")
    # @patch.object(emb, "supabase")
    # def test_update_all_applications_loops_and_skips(self, mock_supabase, mock_upd):
    #     # ❶ id 1 has no embedding ❷ id 2 already embedded
    #     apps = [
    #         {"id": 1, "company_name": "A", "job_name": "Dev", "embedding": None},
    #         {"id": 2, "company_name": "B", "job_name": "Mgr", "embedding": [0.0]},
    #     ]
    #     apps_table = MagicMock()
    #     apps_table.select.return_value.execute.return_value = MagicMock(data=apps)
    #     mock_supabase.table.return_value = apps_table

    #     emb.update_all_applications_with_embeddings()

    #     mock_upd.assert_called_once_with(1, str)  # called once, with id 1
    #     args, _ = mock_upd.call_args
    #     self.assertEqual(args[0], 1)              # id argument
    #     self.assertIn("Company: A", args[1])      # generated text contains fields

    # --------------------------------------------------------------------- #
    # 5. update_job_with_embedding – success                                 #
    # --------------------------------------------------------------------- #
    @patch.object(emb, "generate_embedding", return_value=[1.1])
    @patch.object(emb, "supabase")
    def test_update_job_with_embedding_success(self, mock_supabase, _):
        jobs_table = MagicMock()
        update_chain = _make_update_chain(jobs_table)
        mock_supabase.table.return_value = jobs_table

        emb.update_job_with_embedding(7, "txt")

        mock_supabase.table.assert_called_with("job_list")
        update_chain.eq.assert_called_with("id", 7)

    # --------------------------------------------------------------------- #
    # 6. update_all_jobs_with_embeddings – pagination loop + sleep patched  #
    # --------------------------------------------------------------------- #
    @patch.object(emb, "update_job_with_embedding")
    @patch.object(emb, "supabase")
    @patch("services.embedding.time.sleep", lambda _x: None)  # no delay
    def test_update_all_jobs_paged(self, mock_supabase, mock_upd_job):
        # Two pages: first has 2 jobs, second empty ⇒ stop
        job1 = {"id": 11, "title": "Eng", "description": "d", "is_remote": True, "is_intern": False,
                "salary_min": 1, "salary_max": 2, "companies": {}}
        job2 = {"id": 12, "title": "QA", "description": "d2", "is_remote": False, "is_intern": True,
                "salary_min": 3, "salary_max": 4, "companies": {}}
        page1 = MagicMock(data=[job1, job2])
        page2 = MagicMock(data=[])

        job_table = MagicMock()
        # chain: .select(...).is_('embedding','null').range(...).execute()
        job_table.select.return_value = job_table
        job_table.is_.return_value = job_table
        job_table.range.return_value = job_table
        job_table.execute.side_effect = [page1, page2]

        mock_supabase.table.return_value = job_table

        emb.update_all_jobs_with_embeddings()

        # update_job_with_embedding called twice with the two job ids
        called_ids = [c.args[0] for c in mock_upd_job.call_args_list]
        self.assertEqual(called_ids, [11, 12])