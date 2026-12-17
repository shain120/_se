import shutil, ssl, subprocess, sys, tempfile, threading, unittest
from pathlib import Path
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
ROOT = Path(__file__).resolve().parents[1]
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        self.send_response(200); self.send_header('Content-Length','6'); self.end_headers(); self.wfile.write(b'tls-ok')
@unittest.skipUnless(shutil.which('openssl'), 'OpenSSL CLI required to generate test certificate')
class TLSTests(unittest.TestCase):
    def test_tls_trust(self):
        with tempfile.TemporaryDirectory() as d:
            cert, key = str(Path(d)/'cert.pem'), str(Path(d)/'key.pem')
            subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-days','1','-keyout',key,'-out',cert,'-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost'],check=True,capture_output=True)
            server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
            ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); ctx.load_cert_chain(cert,key)
            server.socket=ctx.wrap_socket(server.socket,server_side=True)
            thread=threading.Thread(target=server.serve_forever,daemon=True); thread.start()
            try:
                cmd=[sys.executable,str(ROOT/'minicurl.py')]
                url=f'https://localhost:{server.server_port}/'
                bad=subprocess.run(cmd+[url],capture_output=True,timeout=10)
                self.assertEqual(bad.returncode,60,bad.stderr)
                good=subprocess.run(cmd+['--cacert',cert,url],capture_output=True,timeout=10)
                self.assertEqual(good.returncode,0,good.stderr); self.assertEqual(good.stdout,b'tls-ok')
            finally:
                server.shutdown(); server.server_close(); thread.join()
