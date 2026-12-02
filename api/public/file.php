<?php
declare(strict_types=1);
ini_set('display_errors', '0');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
function fileError(int $status, string $code): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => $code]);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'GET') { header('Allow: GET'); fileError(405, 'method_not_allowed'); }
$type = $_GET['type'] ?? null;
$id = $_GET['object'] ?? null;
$key = $_GET['key'] ?? null;
if (!is_string($type) || !preg_match('/^[a-z]+$/D', $type) || !is_string($id) || !ctype_digit($id)
    || !is_string($key) || !preg_match('/^[a-f0-9]{64}\.(jpg|png|gif|webp|pdf)$/D', $key)) fileError(400, 'invalid_file_request');
try {
    require_once dirname(__DIR__) . '/dataset.php';
    $config = require dirname(__DIR__) . '/config.php';
    if (!array_key_exists($type, $config['operations'] ?? [])) fileError(400, 'invalid_type');
    set_time_limit(900);
    ini_set('default_socket_timeout', '30');
    $provider = new SoapDataProvider($config);
    $soapData = $provider->load($type);
    foreach ($soapData['records'] as $record) {
        if ((string) $record->identifier !== $id) continue;
        foreach ($record->files ?? [] as $file) {
            if ($file->key !== $key) continue;
            $path = dirname(__DIR__) . '/var/files/' . $key;
            if (!is_file($path) || hash_file('sha256', $path) !== $file->sha256) fileError(503, 'file_unavailable');
            header('Content-Type: ' . $file->mimeType);
            header('Content-Length: ' . filesize($path));
            $disposition = $file->kind === 'document' ? 'attachment' : 'inline';
            header("Content-Disposition: " . $disposition . "; filename=\"" . $key . "\"; filename*=UTF-8''" . rawurlencode($file->name));
            readfile($path);
            exit;
        }
    }
    fileError(404, 'file_not_found');
} catch (SnapshotUnavailable) { fileError(503, 'snapshot_unavailable');
} catch (Throwable) { fileError(502, 'file_request_failed'); }
