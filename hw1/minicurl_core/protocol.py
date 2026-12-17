"""HTTP/1.x serialization and streaming response framing, without http.client."""
import re

TOKEN = re.compile(rb"^[!#$%&'*+.^_`|~0-9A-Za-z-]+$")
MAX_LINE = 65536
MAX_HEADERS = 100

class ProtocolError(Exception):
    """Malformed or unsupported HTTP message."""


def serialize(method, path, headers, body):
    line = f'{method} {path} HTTP/1.1'.encode('ascii')
    return b'\r\n'.join([line] + [f'{k}: {v}'.encode('latin-1') for k, v in headers.items()] + [b'', b'']) + (body or b'')


def read_line(stream):
    line = stream.readline(MAX_LINE + 1)
    if len(line) > MAX_LINE or not line.endswith(b'\r\n'):
        raise ProtocolError('invalid, incomplete or oversized HTTP line')
    return line[:-2]


def read_headers(stream):
    headers = []
    for _ in range(MAX_HEADERS + 1):
        line = read_line(stream)
        if not line:
            return headers
        name, sep, value = line.partition(b':')
        if not sep or not TOKEN.fullmatch(name):
            raise ProtocolError('invalid header field')
        if any(c < 32 and c != 9 or c == 127 for c in value):
            raise ProtocolError('invalid header value')
        headers.append((name.decode('ascii'), value.strip().decode('latin-1')))
    raise ProtocolError('too many headers')


def exact(stream, size):
    data = stream.read(size)
    if len(data) != size:
        raise ProtocolError('truncated response body')
    return data


class Response:
    def __init__(self, stream, method):
        self.stream = stream
        self.remaining = None
        self.chunk_remaining = 0
        self.done = False
        for _ in range(10):
            line = read_line(stream)
            match = re.fullmatch(rb'HTTP/(1\.[01]) ([0-9]{3})(?: ([^\r\n]*))?', line)
            if not match:
                raise ProtocolError('invalid or unsupported HTTP status line')
            self.version = 11 if match[1] == b'1.1' else 10
            self.status = int(match[2])
            self.reason = (match[3] or b'').decode('latin-1')
            self.headers = read_headers(stream)
            if self.status == 101:
                raise ProtocolError('protocol upgrades are unsupported')
            if not 100 <= self.status < 200:
                break
        else:
            raise ProtocolError('too many informational responses')
        if not 200 <= self.status <= 599:
            raise ProtocolError('invalid HTTP status')
        self.chunked = False
        if method == 'HEAD' or self.status in (204, 304):
            self.done = True
            return
        enc = self.getheader('Transfer-Encoding')
        length = self.getheader('Content-Length')
        if enc is not None:
            if length is not None:
                raise ProtocolError('ambiguous response framing: both TE and CL')
            if enc.lower().strip() != 'chunked':
                raise ProtocolError('unsupported transfer encoding')
            self.chunked = True
        elif length is not None:
            values = [v.strip() for v in length.split(',')]
            if any(not re.fullmatch(r'[0-9]{1,20}', v) for v in values) or len(set(map(int, values))) != 1:
                raise ProtocolError('invalid or conflicting Content-Length')
            self.remaining = int(values[0])

    def getheaders(self):
        return list(self.headers)

    def getheader(self, name):
        values = [v for k, v in self.headers if k.lower() == name.lower()]
        return ', '.join(values) if values else None

    def read(self, size=65536):
        if self.done or size <= 0:
            return b''
        if self.chunked:
            if not self.chunk_remaining:
                value = read_line(self.stream).split(b';', 1)[0]
                if not re.fullmatch(rb'[0-9a-fA-F]{1,16}', value):
                    raise ProtocolError('invalid chunk size')
                self.chunk_remaining = int(value, 16)
                if not self.chunk_remaining:
                    read_headers(self.stream)  # consume trailers
                    self.done = True
                    return b''
            count = min(size, self.chunk_remaining)
            data = exact(self.stream, count)
            self.chunk_remaining -= count
            if not self.chunk_remaining and exact(self.stream, 2) != b'\r\n':
                raise ProtocolError('missing chunk delimiter')
            return data
        if self.remaining is not None:
            count = min(size, self.remaining)
            data = exact(self.stream, count)
            self.remaining -= count
            self.done = self.remaining == 0
            return data
        data = self.stream.read(size)
        self.done = not data
        return data
