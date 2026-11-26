<?php
declare(strict_types=1);

/** Load KWIS's schema inside wsdl:types so ext-soap resolves request elements. */
function createSoapClient(string $wsdl, array $options): SoapClient
{
    $document = new DOMDocument();
    $previous = libxml_use_internal_errors(true);
    try {
        if (!$document->load($wsdl, LIBXML_NONET)) {
            throw new RuntimeException('Unable to load SOAP WSDL.');
        }
    } finally {
        libxml_clear_errors();
        libxml_use_internal_errors($previous);
    }

    $xpath = new DOMXPath($document);
    $xpath->registerNamespace('wsdl', 'http://schemas.xmlsoap.org/wsdl/');
    $xpath->registerNamespace('xsd', 'http://www.w3.org/2001/XMLSchema');
    $schemas = $xpath->query('/wsdl:definitions/xsd:schema');
    if ($schemas->length === 0) {
        return new SoapClient($wsdl, $options);
    }

    $types = $document->createElementNS('http://schemas.xmlsoap.org/wsdl/', 'types');
    $document->documentElement->insertBefore($types, $schemas->item(0));
    foreach ($schemas as $schema) {
        $types->appendChild($schema);
    }

    // Imported KWIS schemas use absolute URLs, so a temporary WSDL is sufficient.
    $path = tempnam(sys_get_temp_dir(), 'objectdata-wsdl-');
    if ($path === false) {
        throw new RuntimeException('Unable to create temporary WSDL.');
    }
    try {
        if ($document->save($path) === false) {
            throw new RuntimeException('Unable to save temporary WSDL.');
        }
        return new SoapClient($path, $options);
    } finally {
        unlink($path);
    }
}
