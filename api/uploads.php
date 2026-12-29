<?php
declare(strict_types=1);

// Не доверяем присланному браузером Content-Type.
function validFile(string $tmp, string $ext, string $mime): bool
{
    if ($ext === 'docx' || $ext === 'xlsx') {
        $zip = new ZipArchive();
        if ($zip->open($tmp, ZipArchive::RDONLY) !== true) return false;
        $valid = $zip->locateName('[Content_Types].xml') !== false
            && $zip->locateName($ext === 'docx' ? 'word/document.xml' : 'xl/workbook.xml') !== false;
        $zip->close();
        return $valid;
    }
    return match ($ext) {
        'pdf' => $mime === 'application/pdf',
        'jpg', 'jpeg' => $mime === 'image/jpeg',
        'png', 'webp' => $mime === "image/$ext",
        'heic', 'heif' => in_array($mime, ['image/heic', 'image/heif', 'image/heic-sequence', 'image/heif-sequence'], true),
        'txt', 'csv' => in_array($mime, ['text/plain', 'text/csv'], true),
        'doc', 'xls' => in_array($mime, ['application/msword', 'application/vnd.ms-excel', 'application/x-ole-storage', 'application/CDFV2'], true),
        default => false,
    };
}

function estimates(int $expected): array
{
    $upload = $_FILES['files'] ?? [];
    $names = $upload['name'] ?? [];
    if (!is_array($names) || !array_is_list($names) || count($names) !== $expected || $expected > 5) {
        fail(422, 'files');
    }
    $files = [];
    foreach ($names as $i => $name) {
        $error = $upload['error'][$i] ?? UPLOAD_ERR_NO_FILE;
        if ($error === UPLOAD_ERR_INI_SIZE) fail(413, 'limit');
        $tmp = $upload['tmp_name'][$i] ?? '';
        if ($error !== UPLOAD_ERR_OK || !is_string($name) || !is_string($tmp) || !is_uploaded_file($tmp)) {
            fail(422, 'files');
        }
        $size = filesize($tmp);
        if (!$size || $size > 30 * 1024 * 1024) fail(422, 'files');
        $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
        $mime = (new finfo(FILEINFO_MIME_TYPE))->file($tmp);
        if (!$mime || !validFile($tmp, $ext, $mime)) fail(422, 'files');
        $stem = preg_replace('/[^\p{L}\p{N} ()_-]+/u', '_', pathinfo($name, PATHINFO_FILENAME));
        $name = (mb_substr(trim($stem ?? ''), 0, 60, 'UTF-8') ?: 'Смета') . '.' . $ext;
        $files[] = compact('name', 'tmp', 'size');
    }
    return $files;
}
