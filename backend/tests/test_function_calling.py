import importlib
from unittest.mock import MagicMock, patch

from django.test import SimpleTestCase

mod = importlib.import_module("services.chatbot.function_calling")


def _table_mock(return_data):
    tbl = MagicMock()
    tbl.select.return_value = tbl
    tbl.eq.return_value = tbl
    tbl.ilike.return_value = tbl
    tbl.order.return_value = tbl
    tbl.limit.return_value = tbl
    tbl.execute.return_value = MagicMock(data=return_data)
    return tbl


class FunctionCallingTests(SimpleTestCase):
    def setUp(self):
        self.sb_patch = patch.object(mod, "supabase")
        self.sb = self.sb_patch.start()
        self.embed_patch = patch.object(mod, "generate_embedding", return_value=[0.1, 0.2])
        self.embed_patch.start()

    def tearDown(self):
        self.sb_patch.stop()
        self.embed_patch.stop()

    def test_query_applications_basic(self):
        apps = [{"id": 1}]
        self.sb.table.return_value = _table_mock(apps)

        out = mod.query_applications("uid")

        self.sb.table.assert_called_with("applications")
        self.assertEqual(out, apps)

    def test_query_applications_company_ilike(self):
        tbl = _table_mock([])
        self.sb.table.return_value = tbl

        mod.query_applications("uid", filters={"company_name": "Adobe"})

        tbl.ilike.assert_called_once_with("company_name", "%Adobe%")

    def test_query_applications_cycle_name(self):
        apps_tbl = _table_mock([{"id": 2}])
        cycles_tbl = _table_mock([{"id": 77}])
        self.sb.table.side_effect = lambda name: cycles_tbl if name == "cycles" else apps_tbl

        res = mod.query_applications("uid", filters={"cycle": "Fall 2024"})

        cycles_tbl.ilike.assert_called_once()
        apps_tbl.eq.assert_any_call("cycle", 77)
        self.assertEqual(res, [{"id": 2}])

    def test_query_applications_cycle_not_found(self):
        apps_tbl = _table_mock([])
        cycles_tbl = _table_mock([])
        self.sb.table.side_effect = lambda n: cycles_tbl if n == "cycles" else apps_tbl

        res = mod.query_applications("uid", filters={"cycle": "Bad"})
        self.assertEqual(res, [])

    def test_search_jobs_deduplicates(self):
        data = [
            {"id": 1, "title": "A", "companies": {}},
            {"id": 1, "title": "A dup", "companies": {}},
            {"id": 2, "title": "B", "companies": {}},
        ]
        self.sb.rpc.return_value.execute.return_value = MagicMock(data=data)

        out = mod.search_jobs("python")

        self.sb.rpc.assert_called_with(
            "match_jobs",
            {
                "query_embedding": [0.1, 0.2],
                "match_threshold": 0.4,
                "match_count": 5,
            },
        )
        self.assertEqual({j["id"] for j in out}, {1, 2})
