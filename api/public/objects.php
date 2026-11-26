<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
ini_set('display_errors', '0');

function fail(int $status, string $code): never
{
    http_response_code($status);
    echo json_encode(['error' => $code]);
    exit;
}

// Configuration and SOAP client settings.
$configPath = dirname(__DIR__) . '/config.php';
if (!is_file($configPath)) {
    fail(503, 'soap_not_configured');
}
try {
    $config = require $configPath;
} catch (Throwable) {
    fail(503, 'invalid_soap_config');
}
if (!is_array($config)) {
    fail(503, 'invalid_soap_config');
}
$mode = $config['data_mode'] ?? 'live';
if (!in_array($mode, ['live', 'snapshot'], true)) {
    fail(503, 'invalid_data_mode');
}

$operations = $config['operations'] ?? null;

if (!is_array($operations) || $operations === []) {
    fail(503, 'invalid_soap_config');
}

if ($mode === 'live' && !extension_loaded('soap')) {
    fail(503, 'soap_extension_missing');
}


// A cold dataset requires one detail call per object.
set_time_limit(900);
ini_set('default_socket_timeout', '30');
$username = $config['username'] ?? null;
$password = $config['password'] ?? null;

if ($mode === 'live' && (!is_string($username) || $username === '' || !is_string($password) || $password === '')) {
    fail(503, 'soap_credentials_missing');
}

// Request handling. Allows only GET requests with a valid type parameter. The type must match one of the configured operations. The SOAP request is made with the configured WSDL, operation, and arguments, including user credentials. Errors are handled with appropriate HTTP status codes and JSON error messages.
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    fail(405, 'method_not_allowed');
}

// Validate the 'type' query parameter against the configured operations.
$type = $_GET['type'] ?? '';
if (!is_string($type) || !array_key_exists($type, $operations)) {
    fail(400, 'invalid_type');
}


$wsdl = $config['wsdl'] ?? null;
$operation = $operations[$type];
if ($mode === 'live' && (!is_string($wsdl) || $wsdl === '' || !is_string($operation) || $operation === '')) {
    fail(503, 'invalid_soap_config');
}

$arguments = $config['arguments'][$type] ?? null;
if ($mode === 'live' && (!is_array($arguments) || !array_is_list($arguments)
    || count($arguments) !== 1 || !is_array($arguments[0]))) {
    fail(503, 'invalid_soap_arguments');
}

try {
    require_once dirname(__DIR__) . '/dataset.php';
    $dataset = loadSoapDataset($config, $type);
    echo json_encode($dataset, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
} catch (SnapshotUnavailable) {
    fail(503, 'snapshot_unavailable');
} catch (SoapFault) {
    fail(502, 'soap_request_failed');
} catch (Throwable $error) {
    error_log('SOAP dataset failed: ' . get_class($error));
    fail(502, 'soap_dataset_failed');
}
