import json
import os
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

DELAY_SECONDS = float(os.environ.get("MOCK_DELAY_SECONDS", "1.5"))
PORT = int(os.environ.get("MOCK_PORT", "8090"))

ANSWER = json.dumps(
    {"recommendedMinutes": 30, "feedback": "계획한 시간에 맞춰 잘 마쳤어요."},
    ensure_ascii=False,
)
GEMINI_BODY = json.dumps(
    {"candidates": [{"content": {"parts": [{"text": ANSWER}]}}]},
    ensure_ascii=False,
).encode("utf-8")


class GeminiMockHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def do_GET(self):
        if self.path == "/health":
            self.respond(200, b'{"status":"UP"}')
            return
        self.respond(404, b"{}")

    def do_POST(self):
        self.discard_body()
        if not self.path.endswith(":generateContent"):
            self.respond(404, b"{}")
            return
        time.sleep(DELAY_SECONDS)
        self.respond(200, GEMINI_BODY)

    def discard_body(self):
        if self.headers.get("Transfer-Encoding", "").lower() == "chunked":
            while True:
                size = int(self.rfile.readline().split(b";")[0].strip(), 16)
                self.rfile.read(size)
                self.rfile.readline()
                if size == 0:
                    return
        self.rfile.read(int(self.headers.get("Content-Length", 0)))

    def respond(self, status, body):
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        return


class GeminiMockServer(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 128


if __name__ == "__main__":
    GeminiMockServer(("0.0.0.0", PORT), GeminiMockHandler).serve_forever()
