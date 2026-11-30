<?php
declare(strict_types=1);
require __DIR__ . '/../api/dataset.php';

final class FileFixtureClient extends SoapClient {
    public array $calls = [];
    public function __construct() {}
    public function __soapCall(string $name, array $args, ?array $options = null, mixed $inputHeaders = null, &$outputHeaders = null): mixed {
        $this->calls[] = $name;
        if ($name === 'getAreaNotesPDFs') return (object) ['isOperationSuccessful' => true,
            'areaShortInfo' => (object) ['areaId' => 123],
            'areaNotesPDFs' => [(object) ['serviceId' => 'pdf-test', 'showInInternet' => true], (object) ['serviceId' => 'hidden', 'showInInternet' => false]]];
        if ($name === 'getAreaNotePDF') return (object) ['isOperationSuccessful' => true,
            'areaNotePDF' => (object) ['serviceId' => 'pdf-test', 'showInInternet' => true,
                'notes' => (object) ['fileNameAndPath' => '../plan.pdf', 'notes' => 'Plan',
                    'content' => "%PDF-1.4\n% fixture " . bin2hex(random_bytes(8)) . "\n%%EOF"]]];
        throw new RuntimeException('Unexpected SOAP operation.');
    }
}
$client = new FileFixtureClient();
$files = [];
try {
    $files = collectSoapFiles($client, [], (object) ['identifier' => 123, 'areaPictures' => []], 'areas', 1024);
    if (count($files) !== 1 || $files[0]->kind !== 'document' || $files[0]->mimeType !== 'application/pdf'
        || $files[0]->name !== 'plan.pdf' || $client->calls !== ['getAreaNotesPDFs', 'getAreaNotePDF']) {
        throw new RuntimeException('PDF mapping or publication check failed.');
    }
    verifyDatasetFiles(['records' => [(object) ['files' => $files]]]);
    file_put_contents(__DIR__ . '/../api/var/files/' . $files[0]->key, 'damaged');
    try { verifyDatasetFiles(['records' => [(object) ['files' => $files]]]); throw new RuntimeException('Damaged file accepted.'); }
    catch (SnapshotUnavailable) {}
    foreach (['<svg xmlns="http://www.w3.org/2000/svg"></svg>', '<html>error</html>'] as $bytes) {
        try { storeSoapFile($bytes, 'image.jpg', 'image', null, 'areas', 123, 1024); throw new LogicException('Unsafe format accepted.'); }
        catch (RuntimeException) {}
    }
    try { storeSoapFile(str_repeat('x', 100), 'large.pdf', 'document', null, 'areas', 123, 10); throw new LogicException('Oversized file accepted.'); }
    catch (RuntimeException) {}
    echo "PDF retrieval, publication, MIME, size and integrity checks passed.\n";
} finally {
    foreach ($files as $file) { $path = __DIR__ . '/../api/var/files/' . $file->key; if (is_file($path)) unlink($path); }
}
