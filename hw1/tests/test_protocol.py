import io
import unittest
from minicurl_core.protocol import Response, ProtocolError, serialize

class WireTests(unittest.TestCase):
    def response(self, wire, method='GET'):
        return Response(io.BytesIO(wire), method)
    def body(self, response):
        return b''.join(iter(lambda: response.read(2), b''))
    def test_serialize(self):
        self.assertEqual(serialize('POST','/a',{'Host':'localhost','Content-Length':'3'},b'abc'), b'POST /a HTTP/1.1\r\nHost: localhost\r\nContent-Length: 3\r\n\r\nabc')
    def test_chunked(self):
        r = self.response(b'HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n3;x=y\r\nabc\r\n2\r\nde\r\n0\r\nX-Trailer: yes\r\n\r\n')
        self.assertEqual(self.body(r), b'abcde')
    def test_length(self):
        self.assertEqual(self.body(self.response(b'HTTP/1.1 200 OK\r\nContent-Length: 3\r\n\r\nabcEXTRA')), b'abc')
    def test_close_delimited(self):
        self.assertEqual(self.body(self.response(b'HTTP/1.0 200 OK\r\n\r\nabc')), b'abc')
    def test_truncated(self):
        with self.assertRaises(ProtocolError):
            self.body(self.response(b'HTTP/1.1 200 OK\r\nContent-Length: 5\r\n\r\nabc'))
    def test_conflicting_length(self):
        with self.assertRaises(ProtocolError):
            self.response(b'HTTP/1.1 200 OK\r\nContent-Length: 3\r\nContent-Length: 4\r\n\r\n')
    def test_ambiguous_framing(self):
        with self.assertRaises(ProtocolError):
            self.response(b'HTTP/1.1 200 OK\r\nContent-Length: 3\r\nTransfer-Encoding: chunked\r\n\r\n')
    def test_informational(self):
        r=self.response(b'HTTP/1.1 100 Continue\r\n\r\nHTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\nok')
        self.assertEqual(self.body(r), b'ok')
    def test_no_body(self):
        for method, status in [('HEAD',200),('GET',204),('GET',304)]:
            with self.subTest(method=method,status=status):
                self.assertEqual(self.body(self.response(f'HTTP/1.1 {status} OK\r\nContent-Length: 50\r\n\r\n'.encode(),method)), b'')
    def test_bad_chunk(self):
        with self.assertRaises(ProtocolError):
            self.body(self.response(b'HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\nZ\r\n'))
