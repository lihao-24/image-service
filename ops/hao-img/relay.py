"""Private SSH stream-local bridge, running in the same network namespace as Magpie."""
import base64
import http.client
import ipaddress
import json
import os
import re
import socket
import socketserver
import ssl
import sys
import threading
import uuid
from http.server import BaseHTTPRequestHandler
from urllib.parse import urlsplit

MAX_IMAGE = 32 * 1024 * 1024
MAX_JSON = MAX_IMAGE * 2 + 65536
UPLOAD_HOST = 'upload-z2.qiniup.com'
KEY = re.compile(r'focal/\d{4}-\d{2}-\d{2}/[a-f0-9-]{36}\Z')


def bounded(response, limit):
    data = response.read(limit + 1)
    if len(data) > limit:
        raise ValueError('response_too_large')
    return data


def format_of(image):
    for prefix, fmt in ((b'\x89PNG\r\n\x1a\n', 'png'), (b'\xff\xd8\xff', 'jpeg'),
                        (b'GIF87a', 'gif'), (b'GIF89a', 'gif')):
        if image.startswith(prefix):
            return fmt
    if image[:4] == b'RIFF' and image[8:12] == b'WEBP':
        return 'webp'
    raise ValueError('invalid_image')


def fetch_public_image(url):
    # Resolve once and pin the connection while keeping TLS verification/SNI for the hostname.
    parts = urlsplit(url)
    if parts.scheme != 'https' or not parts.hostname or parts.username or parts.password or parts.port not in (None, 443):
        raise ValueError('invalid_image_url')
    addresses = socket.getaddrinfo(parts.hostname, 443, socket.AF_INET, socket.SOCK_STREAM)
    ips = [a[4][0] for a in addresses]
    if not ips or not all(ipaddress.ip_address(ip).is_global for ip in ips):
        raise ValueError('invalid_image_host')
    conn = http.client.HTTPSConnection(parts.hostname, timeout=60)
    try:
        with socket.create_connection((ips[0], 443), timeout=60) as tcp:
            conn.sock = ssl.create_default_context().wrap_socket(tcp, server_hostname=parts.hostname)
            path = parts.path or '/'
            conn.request('GET', path + ('?' + parts.query if parts.query else ''))
            res = conn.getresponse()
            if res.status != 200:
                raise ValueError('image_fetch_failed')
            return bounded(res, MAX_IMAGE)
    finally:
        conn.close()


def upload(image, fmt, key, token):
    boundary = uuid.uuid4().hex
    def field(name, value):
        return f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n'.encode()
    form = b''.join([field('key', key), field('token', token),
                     f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="image"\r\nContent-Type: image/{fmt}\r\n\r\n'.encode(),
                     image, f'\r\n--{boundary}--\r\n'.encode()])
    conn = http.client.HTTPSConnection(UPLOAD_HOST, timeout=75)
    try:
        conn.connect()
        # Also bound a slow progressing response/upload, independently of generation.
        sock = conn.sock
        def abort():
            try:
                sock.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass
        deadline = threading.Timer(75, abort)
        deadline.start()
        try:
            conn.request('POST', '/', form, {'Content-Type': 'multipart/form-data; boundary=' + boundary})
            res = conn.getresponse()
            if res.status != 200 or json.loads(bounded(res, 8192)).get('key') != key:
                raise ValueError('upload_failed')
        finally:
            deadline.cancel()
    finally:
        conn.close()


def deliver(payload, edit, key, token):
    data = payload['data']
    items = data[1:2] + data[:1] if edit else data[:1]
    item = next(x for x in items if isinstance(x, dict) and (x.get('b64_json') or x.get('url')))
    image = base64.b64decode(item['b64_json'], validate=True) if item.get('b64_json') else fetch_public_image(item['url'])
    if len(image) > MAX_IMAGE:
        raise ValueError('image_too_large')
    fmt = format_of(image)
    try:
        if not token:
            raise ValueError('missing_grant')
        upload(image, fmt, key, token)
    except (ValueError, OSError, http.client.HTTPException):
        return {'delivery': 'inline', 'format': fmt, 'b64_json': base64.b64encode(image).decode('ascii')}
    return {'delivery': 'qiniu', 'format': fmt, 'key': key}


class Handler(BaseHTTPRequestHandler):
    # No request, body, URL, credential or exception logging.
    def log_message(self, *_):
        pass

    def reply(self, status, obj):
        data = json.dumps(obj, separators=(',', ':')).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        self.reply(200 if self.path == '/health' else 404, {'service': 'focal-hao-img'})

    def do_POST(self):
        if self.path not in ('/v1/images/generations', '/v1/images/edits'):
            return self.reply(404, {})
        key, token = self.headers.get('X-Focal-Key', ''), self.headers.get('X-Focal-Grant', '')
        size = int(self.headers.get('Content-Length') or 0)
        if not 0 < size <= 11 * 1024 * 1024 or not KEY.fullmatch(key):
            return self.reply(400, {})
        conn = http.client.HTTPConnection('127.0.0.1', int(os.environ.get('MAGPIE_PORT', '3425')), timeout=480)
        try:
            # Exactly one POST. The grant never reaches Magpie or its upstream providers.
            conn.request('POST', self.path, self.rfile.read(size), {
                'Authorization': self.headers['Authorization'], 'Content-Type': self.headers['Content-Type']})
            res = conn.getresponse()
            if res.status != 200:
                return self.reply(res.status if res.status in (401, 403, 429) else 502, {})
            result = deliver(json.loads(bounded(res, MAX_JSON)), self.path.endswith('/edits'), key, token)
            self.reply(200, result)
        except (OSError, ValueError, KeyError, TypeError, AttributeError, StopIteration, http.client.HTTPException):
            self.reply(502, {})
        finally:
            conn.close()


class Server(socketserver.ThreadingMixIn, socketserver.UnixStreamServer):
    daemon_threads = True

    def handle_error(self, *_):
        pass


if __name__ == '__main__':
    path = sys.argv[1]
    os.umask(0o077)
    if os.path.exists(path):
        os.unlink(path)
    with Server(path, Handler) as server:
        server.serve_forever()
