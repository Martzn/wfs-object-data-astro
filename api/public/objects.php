<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
ini_set('display_errors', '0');

// A cold dataset may require many detail and file requests.
set_time_limit(900);
ini_set('default_socket_timeout', '30');

// Request flow: load configuration, validate, fetch the dataset, send the response.
try {
    $config = loadConfig(dirname(__DIR__) . '/config.php');
    validateConfig($config);
    validateRequestData($config['operations']);
    $type = getRequestType();
    validateDatasetConfig($config, $type);

    require_once dirname(__DIR__) . '/dataset.php';
    $provider = new SoapDataProvider($config);
    $soapData = $provider->load($type);
    sendJson($soapData);
} catch (SnapshotUnavailable) {
    fail(503, 'snapshot_unavailable', 'The snapshot is missing, invalid, or references missing or damaged files.');
} catch (SoapFault $error) {
    require_once dirname(__DIR__) . '/soap-errors.php';
    $diagnostics = soapFaultDiagnostics($error, $config ?? []);
    error_log('SOAP request failed: ' . json_encode($diagnostics, JSON_INVALID_UTF8_SUBSTITUTE));
    if (($config['debug'] ?? false) === true) {
        sendJson(['error' => 'soap_request_failed', ...$diagnostics], 502);
        exit;
    }
    fail(502, 'soap_request_failed', 'The SOAP request failed. The service may be unavailable or may have rejected the request.');
} catch (Throwable $error) {
    error_log('SOAP dataset failed: ' . get_class($error));
    fail(502, 'soap_dataset_failed', 'The complete dataset could not be loaded or saved. Check the server logs for more information.');
}

function sendJson(array $data, int $status = 200): void
{
    $json = json_encode($data, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    http_response_code($status);
    echo $json;
}

function fail(int $status, string $code, string $message): never
{
    sendJson(['error' => $code, 'message' => $message], $status);
    exit;
}

function loadConfig(string $path): array
{
    if (!is_file($path)) {
        fail(503, 'soap_not_configured', 'The configuration file could not be found.');
    }

    try {
        $config = require $path;
    } catch (Throwable) {
        fail(503, 'invalid_soap_config', 'The configuration file could not be loaded.');
    }

    if (!is_array($config)) {
        fail(503, 'invalid_soap_config', 'The configuration file must return an array.');
    }

    return $config;
}

function validateConfig(array $config): void
{
    if (array_key_exists('debug', $config) && !is_bool($config['debug'])) {
        fail(503, 'invalid_soap_config', 'The debug setting in config.php must be a boolean (true or false).');
    }
    $mode = $config['data_mode'] ?? 'live';
    if (!in_array($mode, ['live', 'snapshot'], true)) {
        fail(503, 'invalid_data_mode', 'The data mode must be either live or snapshot.');
    }

    $operations = $config['operations'] ?? null;
    if (!is_array($operations) || $operations === []) {
        fail(503, 'invalid_soap_config', 'Configure at least one SOAP operation under the "operations" key in config.php.');
    }

    if ($mode === 'snapshot') {
        return;
    }

    if (!extension_loaded('soap')) {
        fail(503, 'soap_extension_missing', 'The PHP SOAP extension is required for live mode but is not available.');
    }

    $username = $config['username'] ?? null;
    $password = $config['password'] ?? null;
    if (!is_string($username) || $username === '' || !is_string($password) || $password === '') {
        fail(503, 'soap_credentials_missing', 'A non-empty SOAP username and password are required for live mode.');
    }
}

function validateRequestData(array $operations): void
{
    if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
        header('Allow: GET');
        fail(405, 'method_not_allowed', 'Only GET requests are supported.');
    }

    $type = $_GET['type'] ?? '';
    if (!is_string($type) || !array_key_exists($type, $operations)) {
        fail(400, 'invalid_type', 'The type query parameter must match a configured object type.');
    }

}

// Read the type after validateRequestData() has checked the request.
function getRequestType(): string
{
    return $_GET['type'];
}

function validateDatasetConfig(array $config, string $type): void
{
    if (($config['data_mode'] ?? 'live') === 'snapshot') {
        return;
    }

    $wsdl = $config['wsdl'] ?? null;
    $operation = $config['operations'][$type];
    if (!is_string($wsdl) || $wsdl === '' || !is_string($operation) || $operation === '') {
        fail(503, 'invalid_soap_config', 'A valid WSDL URL and SOAP operation are required for live mode.');
    }

    $arguments = $config['arguments'][$type] ?? null;
    if (!is_array($arguments) || !array_is_list($arguments)
        || count($arguments) !== 1 || !is_array($arguments[0])) {
        fail(503, 'invalid_soap_arguments', 'SOAP arguments must be a list containing exactly one request array.');
    }
}
