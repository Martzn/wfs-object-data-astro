<?php
declare(strict_types=1);

/** Expose diagnostics without copying SOAP detail payloads, traces or credentials. */
function soapFaultDiagnostics(SoapFault $error, array $config): array
{
    $credentials = array_values(array_filter([
        $config['password'] ?? null,
        $config['username'] ?? null,
    ], static fn($value) => is_string($value) && $value !== ''));
    $redact = static function (string $value) use ($credentials): string {
        $variants = [];
        foreach ($credentials as $credential) {
            $variants[] = $credential;
            $variants[] = rawurlencode($credential);
            $variants[] = htmlspecialchars($credential, ENT_QUOTES | ENT_XML1, 'UTF-8');
        }
        return str_replace($variants, '[redacted]', $value);
    };
    return [
        'message' => $redact($error->getMessage()),
        'faultCode' => $redact((string) $error->faultcode),
    ];
}
