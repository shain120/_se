import json
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BINARY = bytes(range(256)) * 300

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def handle_request(self):
        if self.path == '/slow':
            time.sleep(0.3)
        if self.path in ('/redirect', '/loop', '/redirect307'):
            self.send_response(307 if self.path == '/redirect307' else 302)
            self.send_header('Location', '/loop' if self.path == '/loop' else '/echo')
            self.end_headers()
            return
        if self.path == '/error':
            status, body = 404, b'not found'
        elif self.path == '/binary':
            status, body = 200, BINARY
        else:
            data = self.rfile.read(int(self.headers.get('Content-Length', '0')))
            status, body = 200, json.dumps({'method': self.command, 'path': self.path, 'data': data.decode(), 'custom': self.headers.get('X-Test')}).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/octet-stream' if self.path == '/binary' else 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        if self.command != 'HEAD':
            try:
                self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError):
                pass

    do_GET = do_POST = do_PUT = do_PATCH = do_DELETE = do_HEAD = handle_request

class MiniCurlTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        cls.base = f'http://127.0.0.1:{cls.server.server_port}'
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def cli(self, *args):
        return subprocess.run([sys.executable, str(ROOT / 'minicurl.py'), *args], capture_output=True, timeout=10)

    def test_get(self):
        r = self.cli(self.base + '/echo?a=1')
        self.assertEqual(r.returncode, 0)
        self.assertEqual(json.loads(r.stdout)['path'], '/echo?a=1')

    def test_post_header(self):
        r = self.cli('-H', 'X-Test: ok', '-d', '{"n":1}', self.base + '/echo')
        self.assertEqual(r.returncode, 0)
        self.assertEqual(json.loads(r.stdout), {'method':'POST','path':'/echo','data':'{"n":1}','custom':'ok'})

    def test_methods(self):
        for method in ('PUT', 'PATCH', 'DELETE'):
            with self.subTest(method=method):
                self.assertEqual(json.loads(self.cli('-X', method, self.base + '/echo').stdout)['method'], method)

    def test_head(self):
        r = self.cli('-I', self.base + '/echo')
        self.assertEqual(r.returncode, 0)
        self.assertIn(b'200 OK', r.stdout)
        self.assertTrue(r.stdout.endswith(b'\r\n\r\n'))
        self.assertNotIn(b'"method"', r.stdout)

    def test_include(self):
        r = self.cli('-i', self.base + '/echo')
        self.assertEqual(json.loads(r.stdout.split(b'\r\n\r\n', 1)[1])['method'], 'GET')

    def test_redirect(self):
        self.assertEqual(self.cli('-i', self.base + '/redirect').stdout.split(b'\r\n')[0], b'HTTP/1.0 302 Found')
        r = self.cli('-L', '-d', 'a=1', self.base + '/redirect')
        self.assertEqual(json.loads(r.stdout)['method'], 'GET')
        r = self.cli('-L', '-d', 'a=1', self.base + '/redirect307')
        self.assertEqual(json.loads(r.stdout)['data'], 'a=1')

    def test_redirect_limit(self):
        self.assertEqual(self.cli('-L', self.base + '/loop').returncode, 47)

    def test_download(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'download.bin'
            r = self.cli('-o', str(path), self.base + '/binary')
            self.assertEqual(r.returncode, 0)
            self.assertEqual(path.read_bytes(), BINARY)
            self.assertEqual(r.stdout, b'')

    def test_file_data(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'data.txt'
            path.write_text('hello', encoding='utf-8')
            r = self.cli('-d', '@' + str(path), self.base + '/echo')
            self.assertEqual(json.loads(r.stdout)['data'], 'hello')

    def test_http_error(self):
        self.assertEqual(self.cli(self.base + '/error').stdout, b'not found')
        r = self.cli('-f', self.base + '/error')
        self.assertEqual(r.returncode, 22)
        self.assertEqual(r.stdout, b'')

    def test_invalid(self):
        self.assertEqual(self.cli('file:///etc/passwd').returncode, 2)
        self.assertEqual(self.cli('-H', 'invalid', self.base).returncode, 2)
        self.assertEqual(self.cli('--timeout', 'nan', self.base).returncode, 2)

    def test_timeout(self):
        self.assertEqual(self.cli('--timeout', '0.05', self.base + '/slow').returncode, 28)

    def test_verbose(self):
        r = self.cli('-v', '-H', 'Authorization: Bearer secret', self.base + '/echo')
        self.assertEqual(r.returncode, 0)
        self.assertIn(b'[redacted]', r.stderr)
        self.assertNotIn(b'Bearer secret', r.stderr)
        self.assertEqual(json.loads(r.stdout)['method'], 'GET')

if __name__ == '__main__':
    unittest.main()
