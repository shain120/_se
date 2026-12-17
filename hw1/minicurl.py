#!/usr/bin/env python3
"""MiniCurl: a small HTTP/HTTPS command-line client."""
import argparse
from minicurl_core.transport import Connection
from minicurl_core.protocol import ProtocolError
import math
import re
import ssl
import sys
import time
import json
from pathlib import Path
from urllib.parse import urlsplit, urljoin

VERSION = '2.0.0'
TOKEN = re.compile(r"^[!#$%&'*+.^_`|~0-9A-Za-z-]+$")
REDIRECTS = {301, 302, 303, 307, 308}


def positive_float(value):
    try:
        number = float(value)
        if not math.isfinite(number) or number <= 0:
            raise ValueError
        return number
    except ValueError:
        raise argparse.ArgumentTypeError('timeout must be a positive number')


def parse_args(argv=None):
    p = argparse.ArgumentParser(prog='minicurl', description='A lightweight HTTP/HTTPS client')
    p.add_argument('url', help='HTTP or HTTPS URL')
    p.add_argument('-X', '--request', metavar='METHOD', help='HTTP method (default GET, or POST with -d)')
    p.add_argument('-H', '--header', action='append', default=[], metavar='HEADER', help='Custom header: Name: Value (repeatable)')
    p.add_argument('-d', '--data', action='append', default=None, metavar='DATA', help='Request body or @filename (repeatable; joined with &)')
    display = p.add_mutually_exclusive_group()
    display.add_argument('-i', '--include', action='store_true', help='Include response headers in output')
    display.add_argument('-I', '--head', action='store_true', help='Send HEAD and output headers only')
    p.add_argument('-L', '--location', action='store_true', help='Follow redirects (up to 10)')
    p.add_argument('-o', '--output', metavar='FILE', help='Save output to FILE, or - for stdout')
    p.add_argument('-v', '--verbose', action='store_true', help='Show request and response metadata on stderr')
    p.add_argument('--timeout', type=positive_float, default=15.0, metavar='SECONDS', help='Socket operation timeout (default 15)')
    p.add_argument('-f', '--fail', action='store_true', help='Exit 22 on HTTP status >= 400, without printing body')
    p.add_argument('--cacert', metavar='FILE', help='Trust a custom CA certificate (PEM)')
    p.add_argument('--stats', action='store_true', help='Print transfer statistics as JSON on stderr')
    p.add_argument('--version', action='version', version=f'MiniCurl {VERSION}')
    args = p.parse_args(argv)
    if args.head and (args.data is not None or (args.request and args.request.upper() != 'HEAD')):
        p.error('-I cannot be combined with -d or a non-HEAD method')
    if args.request and not TOKEN.fullmatch(args.request):
        p.error('invalid HTTP method')
    return args


def set_header(headers, name, value):
    for existing in list(headers):
        if existing.lower() == name.lower():
            del headers[existing]
    headers[name] = value


def remove_headers(headers, names):
    return {k: v for k, v in headers.items() if k.lower() not in names}


def prepare(args):
    headers = {'User-Agent': f'MiniCurl/{VERSION}', 'Accept': '*/*'}
    body = None
    if args.data is not None:
        body = b'&'.join(Path(part[1:]).read_bytes() if part.startswith('@') else part.encode('utf-8') for part in args.data)
        headers['Content-Type'] = 'application/x-www-form-urlencoded'
    for item in args.header:
        name, sep, value = item.partition(':')
        name, value = name.strip(), value.strip()
        if not sep or not TOKEN.fullmatch(name) or any(ord(c) < 32 and c != '\t' or ord(c) == 127 for c in value):
            raise ValueError(f'invalid header: {name!r}')
        # Framing is managed by the wire protocol module, not user-supplied lengths.
        if name.lower() in {'content-length', 'transfer-encoding'}:
            raise ValueError('Content-Length and Transfer-Encoding are managed automatically')
        set_header(headers, name, value)
    method = 'HEAD' if args.head else (args.request.upper() if args.request else ('POST' if body is not None else 'GET'))
    return method, headers, body


def parse_url(url):
    if any(ord(c) <= 32 or ord(c) == 127 for c in url):
        raise ValueError('URL contains whitespace or control characters; percent-encode them')
    parts = urlsplit(url)
    if parts.scheme.lower() not in {'http', 'https'} or not parts.hostname:
        raise ValueError('URL must start with http:// or https:// and include a hostname')
    if parts.username is not None or parts.password is not None:
        raise ValueError('credentials in URLs are not supported')
    port = parts.port or (443 if parts.scheme == 'https' else 80)
    if parts.port == 0:
        raise ValueError('invalid port')
    return parts, port


def status_line(response):
    version = {10: '1.0', 11: '1.1'}.get(response.version, '1.1')
    return f'HTTP/{version} {response.status} {response.reason}'


def debug_line(prefix, name, value):
    sensitive = {'authorization', 'proxy-authorization', 'cookie', 'set-cookie', 'x-api-key'}
    print(f'{prefix} {name}: {"[redacted]" if name.lower() in sensitive else value}', file=sys.stderr)


def write_response(response, output, args, method):
    if args.include or args.head:
        lines = [status_line(response)] + [f'{k}: {v}' for k, v in response.getheaders()]
        output.write(('\r\n'.join(lines) + '\r\n\r\n').encode('iso-8859-1'))
    size = 0
    if method != 'HEAD':
        while True:
            chunk = response.read(65536)
            if not chunk:
                break
            output.write(chunk)
            size += len(chunk)
    output.flush()
    return size


def run(args):
    method, headers, body = prepare(args)
    url = args.url
    start = time.monotonic()
    for hop in range(11):
        parts, port = parse_url(url)
        path = parts.path or '/'
        if parts.query:
            path += '?' + parts.query
        connection = Connection(parts.hostname, port, args.timeout, secure=parts.scheme == 'https', cafile=args.cacert)
        try:
            if args.verbose:
                print(f'* Connecting to {parts.hostname}:{port}', file=sys.stderr)
                print(f'> {method} {path} HTTP/1.1', file=sys.stderr)
                for k, v in headers.items():
                    debug_line('>', k, v)
            connection.request(method, path, body=body, headers=headers)
            response = connection.getresponse()
            if args.verbose:
                print(f'< {status_line(response)}', file=sys.stderr)
                for k, v in response.getheaders():
                    debug_line('<', k, v)
            location = response.getheader('Location')
            if args.location and response.status in REDIRECTS and location:
                if hop == 10:
                    print('minicurl: too many redirects', file=sys.stderr)
                    return 47
                new_url = urljoin(url, location)
                new_parts, new_port = parse_url(new_url)
                if (parts.scheme, parts.hostname, port) != (new_parts.scheme, new_parts.hostname, new_port):
                    headers = remove_headers(headers, {'authorization', 'proxy-authorization', 'cookie', 'host', 'x-api-key'})
                if (response.status == 303 and method != 'HEAD') or (response.status in (301, 302) and method == 'POST'):
                    method, body = 'GET', None
                    headers = remove_headers(headers, {'content-type', 'content-encoding'})
                url = new_url
                continue
            if args.fail and response.status >= 400:
                print(f'minicurl: HTTP error {response.status}', file=sys.stderr)
                return 22
            if args.output and args.output != '-':
                with open(args.output, 'wb') as output:
                    size = write_response(response, output, args, method)
            else:
                size = write_response(response, sys.stdout.buffer, args, method)
            if args.stats:
                print(json.dumps({'status': response.status, 'body_bytes': size, 'elapsed_ms': round((time.monotonic()-start)*1000, 2), 'redirects': hop, 'final_url': url}), file=sys.stderr)
            return 0
        finally:
            connection.close()


def main(argv=None):
    args = parse_args(argv)
    try:
        return run(args)
    except ssl.SSLError as exc:
        print(f'minicurl: TLS error: {exc}', file=sys.stderr)
        return 60
    except (ValueError, UnicodeError) as exc:
        print(f'minicurl: {exc}', file=sys.stderr)
        return 2
    except TimeoutError as exc:
        print(f'minicurl: network timeout: {exc}', file=sys.stderr)
        return 28
    except ProtocolError as exc:
        print(f'minicurl: HTTP protocol error: {exc}', file=sys.stderr)
        return 52
    except OSError as exc:
        print(f'minicurl: {exc}', file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        return 130


if __name__ == '__main__':
    sys.exit(main())
