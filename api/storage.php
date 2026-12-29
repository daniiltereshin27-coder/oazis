<?php
declare(strict_types=1);

// Файлы крупных смет находятся вне каталога сайта. Ссылка действует семь суток.
const SITE_HOST = 'xn--73-6kc2af7ay.xn--p1ai';
const LINK_TTL = 7 * 86400;
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

function privateDir(): string
{
    $dir = getenv('OASIS_STORAGE') ?: dirname(__DIR__, 2) . '/.oasis-private';
    if (!is_dir($dir) && !@mkdir($dir, 0700) && !is_dir($dir)) {
        throw new RuntimeException('Storage unavailable');
    }
    $dir = realpath($dir);
    $root = realpath($_SERVER['DOCUMENT_ROOT'] ?: dirname(__DIR__));
    if (!$dir || !$root || str_starts_with("$dir/", "$root/") || !is_writable($dir)) {
        throw new RuntimeException('Invalid storage');
    }
    return $dir;
}

function cleanExpired(string $dir): int
{
    $used = 0;
    foreach (glob($dir . '/*.bin') ?: [] as $path) {
        if (!preg_match('/^[a-f0-9]{64}\.bin$/D', basename($path))) continue;
        if (filemtime($path) <= time() - LINK_TTL) {
            @unlink($path);
            @unlink($path . '.json');
        } else {
            $used += filesize($path);
        }
    }
    return $used;
}

function storeEstimate(array $file, array &$saved): string
{
    $dir = privateDir();
    $token = bin2hex(random_bytes(32));
    $path = "$dir/$token.bin";
    if (!move_uploaded_file($file['tmp'], $path)) {
        throw new RuntimeException('Cannot save estimate');
    }
    $saved[] = $path;
    $saved[] = $path . '.json';
    if (!file_put_contents($path . '.json', json_encode($file['name'], JSON_THROW_ON_ERROR))) {
        throw new RuntimeException('Cannot save filename');
    }
    $site = rtrim(getenv('OASIS_SITE') ?: 'https://' . SITE_HOST, '/');
    return $site . '/api/download.php?file=' . $token;
}

if (PHP_SAPI === 'cli' && realpath($_SERVER['SCRIPT_FILENAME']) === __FILE__) {
    cleanExpired(privateDir());
}
