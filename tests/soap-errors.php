<?php
declare(strict_types=1);
require __DIR__ . '/../api/soap-errors.php';

$password = 'test&secret';
$username = 'test-user';
$error = new SoapFault('S:Client', 'Rejected ' . $username . ': ' . $password . ' ' . rawurlencode($password),
    null, (object) ['private' => 'Do not expose']);
$diagnostics = soapFaultDiagnostics($error, ['username' => $username, 'password' => $password]);
if ($diagnostics['faultCode'] !== 'S:Client' || !str_contains($diagnostics['message'], 'Rejected')
    || str_contains($diagnostics['message'], $username) || str_contains($diagnostics['message'], $password)
    || str_contains($diagnostics['message'], rawurlencode($password)) || array_key_exists('detail', $diagnostics)) {
    throw new RuntimeException('SOAP diagnostics exposed credentials or lost the error code.');
}
$plain = soapFaultDiagnostics(new SoapFault('S:Server', 'Service unavailable'), []);
if ($plain !== ['message' => 'Service unavailable', 'faultCode' => 'S:Server']) {
    throw new RuntimeException('SOAP diagnostics changed a regular error.');
}
echo "SOAP error diagnostics and credential redaction passed.\n";
