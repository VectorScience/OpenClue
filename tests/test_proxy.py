import json
import os
import unittest
from unittest.mock import patch

from proxy_api import stream


class ProxyTest(unittest.TestCase):
    def setUp(self):
        env = patch.dict(os.environ, {
            "OPENCLUE_API_URL": "http://127.0.0.1:8080/v1",
            "OPENCLUE_API_KEY": "example",
            "OPENCLUE_MODEL": "test-model",
        }, clear=True)
        env.start()
        self.addCleanup(env.stop)
        transport = patch("http.client.HTTPConnection")
        self.conn = transport.start().return_value
        self.addCleanup(transport.stop)
        self.response = self.conn.getresponse.return_value
        self.response.status = 200

    def test_responses(self):
        self.response.__iter__.return_value = [
            b'data: {"type":"response.output_text.delta","delta":"hello"}',
            b'data: {"type":"response.completed"}',
        ]
        self.assertEqual(list(stream("test")), ["hello"])
        _, path, body, headers = self.conn.request.call_args.args
        self.assertEqual(path, "/v1/responses")
        self.assertEqual(json.loads(body)["model"], "test-model")
        self.assertEqual(headers["Authorization"], "Bearer example")
        self.conn.close.assert_called_once()

    def test_chat(self):
        os.environ["OPENCLUE_API_URL"] += "/chat/completions"
        self.response.__iter__.return_value = [
            b'data: {"choices":[{"delta":{"content":"a"}}]}', b'data: [DONE]'
        ]
        self.assertEqual(list(stream("test")), ["a"])
        self.assertIn("messages", json.loads(self.conn.request.call_args.args[2]))

    def test_interrupted(self):
        with self.assertRaisesRegex(ValueError, "中断"):
            list(stream("test"))

    def test_no_redirect_or_retry(self):
        for code in [302, 401, 403, 404, 429]:
            self.response.status = code
            with self.assertRaisesRegex(ValueError, str(code)):
                list(stream("test"))
        self.assertEqual(self.conn.request.call_count, 5)

    def test_invalid_destination(self):
        for url in ["http://example.org", "https://user:pass@example.org", "https://example.org?key=x"]:
            os.environ["OPENCLUE_API_URL"] = url
            with self.assertRaises(ValueError):
                list(stream("test"))
        self.conn.request.assert_not_called()
