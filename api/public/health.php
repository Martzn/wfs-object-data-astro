<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    http_response_code(405);
    echo json_encode(['error' => 'method_not_allowed']);
    exit;
}

$soapAvailable = extension_loaded('soap');
http_response_code($soapAvailable ? 200 : 503);
echo json_encode(['status' => $soapAvailable ? 'ok' : 'unavailable', 'soap' => $soapAvailable]);
