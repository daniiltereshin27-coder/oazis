"""Integration check for dist/. All letters go to a local capture file."""
from email import message_from_bytes, policy
import http.client
import json
import os
from pathlib import Path
import re
import shlex
import socket
import subprocess
import tempfile
import time

php = os.getenv('PHP', 'php')
base = dict(phone='+70000000000', channel='MAX', consent=True, utm={'utm_source': 'test'})
pdf = b'%PDF-1.6\n%test\n%%EOF'


def request(method, path, status, body=None, headers=None):
    conn = http.client.HTTPConnection('127.0.0.1', port, timeout=15)
    conn.request(method, path, body, headers or {})
    response = conn.getresponse()
    content = response.read()
    conn.close()
    assert response.status == status, (response.status, content[:180])
    return content


def submit(source, status=200, files=(), **fields):
    letter.unlink(missing_ok=True)
    data = {**base, 'source': source, 'fileCount': len(files), **fields}
    parts = [b'Content-Disposition: form-data; name="lead"\r\n\r\n' + json.dumps(data).encode()]
    for name, content in files:
        header = f'Content-Disposition: form-data; name="files[]"; filename="{name}"\r\nContent-Type: application/octet-stream'
        parts.append(header.encode() + b'\r\n\r\n' + content)
    body = b'--oasis\r\n' + b'\r\n--oasis\r\n'.join(parts) + b'\r\n--oasis--\r\n'
    response = request('POST', '/api/lead.php', status, body, {
        'X-Oasis-Form': '1', 'Content-Type': 'multipart/form-data; boundary=oasis'})
    assert json.loads(response)['ok'] is (status == 200)
    if status != 200:
        assert not letter.exists()
        return
    mail = message_from_bytes(letter.read_bytes(), policy=policy.default)
    assert mail['From'].addresses[0].addr_spec == 'noreply@xn--73-6kc2af7ay.xn--p1ai'
    assert mail['To'] == 'oazis_ul@mail.ru'
    text = mail.get_body().get_content()
    assert all(v in text for v in ['+70000000000', 'MAX', 'utm_source: test', 'Согласие'])
    return text, [(a.get_filename(), a.get_payload(decode=True)) for a in mail.iter_attachments()]


def check():
    request('GET', '/api/lead.php', 405)
    request('POST', '/api/lead.php', 403)
    submit('callback', 422, consent=False)
    submit('callback', 422, phone='123')
    submit('quiz', 422, answers={})
    submit('compare', 422)
    submit('compare', 422, [('test.pdf', b'not a PDF')])
    submit('compare', 422, [('test.pdf', pdf)], fileCount=2)
    assert 'инженером' in submit('callback', entry='large')[0]
    answers = dict(place='В помещении', material='Бетон / мозаика / керамогранит',
                   length=8.5, width=3, area=1, extras=['Подсветка', 'Водопад'], when='Весной')
    text, _ = submit('quiz', answers=answers, gift='Проект бассейна')
    assert all(v in text for v in ['В помещении', '8.5 × 3', '25.5 м²', 'керамогранит',
                                  'Подсветка, Водопад', 'Весной', 'Проект бассейна'])
    docs = [('смета.pdf', pdf), ('цены.txt', 'Смета'.encode())]
    assert submit('compare', files=docs)[1] == docs
    large = [('проект.pdf', pdf + b' ' * (11 * 1024 * 1024))]
    (root / 'reject').touch()
    submit('compare', 503, large)
    assert not list(storage.glob('*.bin*'))
    (root / 'reject').unlink()
    text, attachments = submit('compare', files=large)
    assert not attachments
    path = re.search(r'/api/download.php\?file=[0-9a-f]{64}', text).group()
    assert 'https://xn--73-6kc2af7ay.xn--p1ai' + path in text
    assert request('GET', path, 200) == large[0][1]
    os.utime(next(storage.glob('*.bin')), (1, 1))
    request('GET', path, 404)
    subprocess.run([php, 'dist/api/storage.php'], check=True, env=env)
    assert not list(storage.glob('*.bin*'))
    for _ in range(3):
        submit('callback')
    submit('callback', 429)
    print('OK: callback, quiz, attachments, download, expiry, failure, validation, throttling')


with tempfile.TemporaryDirectory() as work:
    root = Path(work)
    letter = root / 'mail.eml'
    storage = root / 'estimates'
    capture = root / 'sendmail'
    capture.write_text('test ! -f "$TEST_DIR/reject" || exit 1\ncat > "$TEST_DIR/mail.eml"\n')
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    env = dict(os.environ, TEST_DIR=work, OASIS_STORAGE=str(storage), OASIS_FROM='',
               OASIS_SITE='', OASIS_SMTP_HOST='')
    server = subprocess.Popen([php, '-d', f'sys_temp_dir={work}', '-d', 'upload_max_filesize=30M',
                               '-d', 'post_max_size=155M', '-d', 'sendmail_path=/bin/sh ' + shlex.quote(str(capture)),
                               '-S', f'127.0.0.1:{port}', '-t', 'dist'], env=env)
    try:
        for i in range(100):
            try:
                with socket.create_connection(('127.0.0.1', port), 0.1):
                    break
            except OSError:
                time.sleep(0.05)
        check()
    finally:
        server.terminate()
        server.wait()
