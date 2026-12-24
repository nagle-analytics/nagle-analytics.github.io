"""Tests for the feed transport and the archived standings reconstruction."""
import csv
import importlib.util
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import requests

spec = importlib.util.spec_from_file_location("fetch_usl", Path(__file__).with_name("fetch-usl-standings.py"))
fetch_usl = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = fetch_usl
spec.loader.exec_module(fetch_usl)


def response(status=200, text="ok"):
    r = requests.Response()
    r.status_code = status
    r._content = text.encode()
    r.url = "https://example.com/feed"
    return r


class FeedTests(unittest.TestCase):
    @patch.object(fetch_usl.time, "sleep")
    @patch.object(fetch_usl.requests, "get")
    def test_transient_timeout_and_503_then_success(self, get, sleep):
        get.side_effect = [requests.Timeout(), response(503), response(text="valid")]
        self.assertEqual(fetch_usl.fetch_text("https://example.com/feed"), "valid")
        self.assertEqual(get.call_count, 3)
        self.assertEqual(sleep.call_count, 2)

    @patch.object(fetch_usl.time, "sleep")
    @patch.object(fetch_usl.requests, "get")
    def test_empty_response_then_success(self, get, sleep):
        get.side_effect = [response(text=""), response(text="valid")]
        self.assertEqual(fetch_usl.fetch_text("https://example.com/feed"), "valid")
        self.assertEqual(get.call_count, 2)

    @patch.object(fetch_usl.time, "sleep")
    @patch.object(fetch_usl.requests, "get")
    def test_permanent_http_failure_is_not_retried(self, get, sleep):
        get.return_value = response(404)
        with self.assertRaises(requests.HTTPError):
            fetch_usl.fetch_text("https://example.com/feed")
        self.assertEqual(get.call_count, 1)
        sleep.assert_not_called()

    @patch.object(fetch_usl.time, "sleep")
    @patch.object(fetch_usl.requests, "get")
    def test_exhausted_retries_fail(self, get, sleep):
        get.side_effect = requests.ConnectionError("unavailable")
        with self.assertRaises(requests.ConnectionError):
            fetch_usl.fetch_text("https://example.com/feed")
        self.assertEqual(get.call_count, 3)

    def test_bad_response_does_not_overwrite_existing_data(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            current, history = root / "current.json", root / "history.csv"
            current.write_text("last good JSON")
            history.write_text("last good CSV")
            with patch.multiple(fetch_usl, DATA_DIR=root, CURRENT_JSON_PATH=current, HISTORY_CSV_PATH=history), patch.object(fetch_usl, "fetch_text", side_effect=requests.Timeout()):
                with self.assertRaises(requests.Timeout):
                    fetch_usl.main()
            self.assertEqual(current.read_text(), "last good JSON")
            self.assertEqual(history.read_text(), "last good CSV")


if __name__ == "__main__":
    unittest.main()
