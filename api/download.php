<?php
declare(strict_types=1);

ini_set('display_errors', '0');
require_once __DIR__ . '/storage.php';
header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'none'; sandbox");

$token = $_GET['file'] ?? '';
if (!is_string($token) || !preg_match('/^[a-f0-9]{64}$/D', $token)) {
    http_response_code(404);
    exit;
}
$path = privateDir() . "/$token.bin";
if (!is_file($path) || !is_file($path . '.json') || filemtime($path) <= time() - LINK_TTL) {
    http_response_code(404);
    exit;
}
$name = json_decode(file_get_contents($path . '.json'), true, 2, JSON_THROW_ON_ERROR);
header('Content-Type: application/octet-stream');
header("Content-Disposition: attachment; filename*=UTF-8''" . rawurlencode($name));
header('Content-Length: ' . filesize($path));
readfile($path);
