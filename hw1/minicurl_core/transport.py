"""TCP, TLS, and wire-level HTTP transport."""
import socket
import ssl
from .protocol import Response, serialize

class Connection:
    def __init__(self, host, port, timeout, secure=False, cafile=None):
        self.host, self.port, self.timeout = host, port, timeout
        self.secure, self.cafile = secure, cafile
        self.sock = self.stream = None
        self.method = None

    def request(self, method, path, body=None, headers=None):
        headers = dict(headers or {})
        lower = {k.lower() for k in headers}
        host = self.host.encode('idna').decode('ascii')
        if ':' in host:
            host = '[' + host + ']'
        if self.port != (443 if self.secure else 80):
            host += ':' + str(self.port)
        if 'host' not in lower:
            headers['Host'] = host
        # This client deliberately uses one connection per request.
        headers = {k: v for k, v in headers.items() if k.lower() != 'connection'}
        headers['Connection'] = 'close'
        if body is not None or method in ('POST', 'PUT', 'PATCH'):
            headers['Content-Length'] = str(len(body or b''))
        wire = serialize(method, path, headers, body)
        self.method = method
        self.sock = socket.create_connection((self.host, self.port), self.timeout)
        if self.secure:
            context = ssl.create_default_context(cafile=self.cafile)
            context.set_alpn_protocols(['http/1.1'])
            self.sock = context.wrap_socket(self.sock, server_hostname=self.host)
        self.sock.sendall(wire)
        self.stream = self.sock.makefile('rb')

    def getresponse(self):
        return Response(self.stream, self.method)

    def close(self):
        try:
            if self.stream is not None:
                self.stream.close()
        finally:
            if self.sock is not None:
                self.sock.close()
