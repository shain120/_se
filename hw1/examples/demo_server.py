"""Local endpoints for demonstrating raw HTTP requests; no Internet required."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
class Demo(BaseHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def handle_request(self):
        if self.path == '/chunked':
            self.send_response(200); self.send_header('Transfer-Encoding','chunked'); self.end_headers()
            if self.command != 'HEAD':
                for part in [b'Hello ',b'MiniCurl!']:
                    self.wfile.write(f'{len(part):x}\r\n'.encode()+part+b'\r\n'); self.wfile.flush()
                self.wfile.write(b'0\r\n\r\n')
            return
        if self.path == '/redirect':
            self.send_response(302); self.send_header('Location','/echo'); self.send_header('Content-Length','0'); self.end_headers(); return
        body=self.rfile.read(int(self.headers.get('Content-Length','0')))
        result=json.dumps({'method':self.command,'path':self.path,'body':body.decode('utf-8','replace')},ensure_ascii=False).encode()
        self.send_response(404 if self.path=='/error' else 200); self.send_header('Content-Type','application/json'); self.send_header('Content-Length',str(len(result))); self.end_headers()
        if self.command!='HEAD': self.wfile.write(result)
    do_GET=do_HEAD=do_POST=do_PUT=do_PATCH=do_DELETE=handle_request
if __name__=='__main__':
    print('Demo server: http://127.0.0.1:8080')
    ThreadingHTTPServer(('127.0.0.1',8080),Demo).serve_forever()
