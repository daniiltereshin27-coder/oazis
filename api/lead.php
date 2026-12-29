<?php
declare(strict_types=1);

use PHPMailer\PHPMailer\PHPMailer;

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
require_once __DIR__ . '/storage.php';
require_once __DIR__ . '/uploads.php';
require_once __DIR__ . '/phpmailer/Exception.php';
require_once __DIR__ . '/phpmailer/PHPMailer.php';
require_once __DIR__ . '/phpmailer/SMTP.php';

const RECIPIENT = 'oazis_ul@mail.ru';
const FORMS = ['callback' => 'Обратный звонок', 'compare' => 'Сравнение сметы', 'quiz' => 'Расчёт стоимости бассейна'];

function fail(int $status, string $reason): never
{
    http_response_code($status);
    echo json_encode(['ok' => false, 'error' => $reason]);
    exit;
}

// Временные счётчики не содержат телефона, IP или данных сметы.
function throttle(): void
{
    $dir = sys_get_temp_dir() . '/oasis-' . hash('sha256', __DIR__);
    if ((!is_dir($dir) && !@mkdir($dir, 0700) && !is_dir($dir)) || is_link($dir)) {
        throw new RuntimeException('Rate limit storage');
    }
    $key = hash('sha256', $_SERVER['REMOTE_ADDR'] ?? '');
    $fp = fopen("$dir/$key", 'c+');
    if (!$fp || !flock($fp, LOCK_EX)) throw new RuntimeException('Rate limit lock');
    $now = time();
    $hits = array_filter(json_decode(stream_get_contents($fp), true) ?: [], fn($t) => $t > $now - 600);
    if (count($hits) >= 10) fail(429, 'busy');
    $hits[] = $now;
    rewind($fp);
    ftruncate($fp, 0);
    fwrite($fp, json_encode(array_values($hits)));
    fclose($fp);
    if (random_int(1, 50) === 1) {
        foreach (glob("$dir/*") ?: [] as $path) {
            if (filemtime($path) < $now - 86400) @unlink($path);
        }
    }
}

function choice(mixed $value, array $choices): string
{
    if (!is_string($value) || !in_array($value, $choices, true)) fail(422, 'fields');
    return $value;
}

function quizLines(array $lead, array $config): array
{
    $a = $lead['answers'] ?? null;
    if (!is_array($a)) fail(422, 'fields');
    $place = choice($a['place'] ?? null, array_keys($config['materials']));
    $material = choice($a['material'] ?? null, $config['materials'][$place]);
    $when = choice($a['when'] ?? null, $config['when']);
    $gift = choice($lead['gift'] ?? null, $config['gifts']);
    foreach (['length', 'width'] as $key) {
        $n = $a[$key] ?? null;
        [$min, $max] = $config['limits'][$key];
        if ((!is_int($n) && !is_float($n)) || $n < $min || $n > $max ||
            abs(fmod($n - $min, $config['step'])) > 0.000001) fail(422, 'fields');
    }
    $extras = $a['extras'] ?? null;
    if (!is_array($extras) || !array_is_list($extras) || count($extras) > count($config['extras'])) fail(422, 'fields');
    foreach ($extras as $extra) choice($extra, $config['extras']);
    $extras = $extras ? implode(', ', array_unique($extras)) : 'Не выбрано';
    $area = round($a['length'] * $a['width'], 2);
    return [
        '', 'Параметры бассейна', "Расположение: $place",
        "Размеры: {$a['length']} × {$a['width']} м", "Площадь: $area м²",
        "Материал: $material", "Дополнительное оборудование: $extras",
        "Срок строительства: $when", "Подарок: $gift",
    ];
}

function singleLine(mixed $value): string
{
    if (!is_string($value)) return '';
    return trim(preg_replace('/[\p{C}\p{Z}]+/u', ' ', mb_substr($value, 0, 350, 'UTF-8')));
}

function mailer(): PHPMailer
{
    $mail = new PHPMailer(true);
    $mail->CharSet = 'UTF-8';
    $mail->Encoding = 'base64';
    $mail->Hostname = 'freebankcard.ru';
    $mail->setFrom(getenv('OASIS_FROM') ?: 'noreply@freebankcard.ru', 'Оазис');
    $mail->addAddress(RECIPIENT);
    if ($host = getenv('OASIS_SMTP_HOST')) {
        $mail->isSMTP();
        $mail->Host = $host;
        $mail->Port = (int)(getenv('OASIS_SMTP_PORT') ?: 465);
        $mail->SMTPSecure = $mail->Port === 465 ? PHPMailer::ENCRYPTION_SMTPS : PHPMailer::ENCRYPTION_STARTTLS;
        $mail->SMTPAuth = true;
        $mail->Username = getenv('OASIS_SMTP_USER') ?: $mail->From;
        $mail->Password = getenv('OASIS_SMTP_PASSWORD') ?: '';
        $mail->Timeout = 12;
    } else {
        $mail->isMail();
    }
    return $mail;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    fail(405, 'method');
}
if (($_SERVER['HTTP_X_OASIS_FORM'] ?? '') !== '1' ||
    ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin') !== 'same-origin') fail(403, 'origin');
if (!$_POST && (int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 65536) fail(413, 'limit');
$raw = $_POST['lead'] ?? null;
if (!is_string($raw) || strlen($raw) > 32768) fail(422, 'fields');
$lead = json_decode($raw, true, 8);
if (!is_array($lead)) fail(422, 'fields');

$saved = [];
try {
    $source = choice($lead['source'] ?? null, array_keys(FORMS));
    $phone = $lead['phone'] ?? null;
    if (!is_string($phone) || !preg_match('/^\+7[0-9]{10}$/D', $phone) || ($lead['consent'] ?? null) !== true) fail(422, 'fields');
    $config = json_decode(file_get_contents(__DIR__ . '/quiz-fields.json'), true, 16, JSON_THROW_ON_ERROR);
    $channel = choice($lead['channel'] ?? null, [...$config['channels'], 'Звонок']);
    $count = $lead['fileCount'] ?? 0;
    if (!is_int($count) || ($source === 'compare' ? $count < 1 : ($count !== 0 || !empty($_FILES)))) fail(422, 'files');
    $form = FORMS[$source];
    $time = (new DateTimeImmutable('now', new DateTimeZone('Europe/Samara')))->format('d.m.Y H:i:s');
    $lines = ["Оазис — $form", "Телефон: $phone", "Способ связи: $channel", "Время: $time (Ульяновск, UTC+4)"];
    $entries = [
        'header' => 'Шапка сайта', 'footer' => 'Подвал сайта', 'faq' => 'Частые вопросы',
        'quiz' => 'Консультация в квизе', 'large' => 'Бассейн большего размера — обсудить с инженером',
        'why' => 'Сравнить мою смету',
    ];
    $entry = $lead['entry'] ?? '';
    if (is_string($entry) && isset($entries[$entry])) $lines[] = 'Откуда заявка: ' . $entries[$entry];
    if ($source === 'quiz') array_push($lines, ...quizLines($lead, $config));
    throttle();
    $files = estimates($count);
    $mail = mailer();
    $mail->Subject = "Оазис — $form — $phone";
    $total = array_sum(array_column($files, 'size'));
    $links = $total > MAX_ATTACHMENT_BYTES;
    if ($links) {
        $storage = privateDir();
        $lock = fopen($storage . '/upload.lock', 'c+');
        if (!$lock || !flock($lock, LOCK_EX)) throw new RuntimeException('Upload lock');
        $used = cleanExpired($storage);
        if ($used + $total > 1024 * 1024 * 1024) fail(413, 'limit');
    }
    if ($files) {
        $lines[] = '';
        $lines[] = $links ? 'Смета — ссылки действуют 7 дней:' : 'Смета во вложении:';
        foreach ($files as $i => $file) {
            $lines[] = ($i + 1) . '. ' . $file['name'];
            if ($links) {
                $lines[] = storeEstimate($file, $saved);
            } else {
                $mail->addAttachment($file['tmp'], $file['name']);
            }
        }
    }
    if ($links) fclose($lock);
    $lines[] = '';
    $lines[] = 'Согласие на обработку данных: ' . ($source === 'quiz' ? 'при нажатии кнопки отправки в квизе' : 'отмечено в форме');
    foreach (['page' => 'Страница', 'referrer' => 'Переход с'] as $key => $label) {
        $url = singleLine($lead[$key] ?? '');
        if (preg_match('~^https?://~i', $url)) $lines[] = "$label: " . preg_split('/[?#]/', $url)[0];
    }
    foreach (['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as $key) {
        $value = singleLine($lead['utm'][$key] ?? '');
        if ($value !== '') $lines[] = "$key: $value";
    }
    $mail->Body = implode("\n", $lines);
    if (!$mail->send()) throw new RuntimeException('Mail rejected');
    echo '{"ok":true}';
} catch (Throwable $e) {
    foreach ($saved as $path) @unlink($path);
    error_log('Oasis: lead processing failed in ' . basename($e->getFile()) . ':' . $e->getLine());
    fail(503, 'unavailable');
}
