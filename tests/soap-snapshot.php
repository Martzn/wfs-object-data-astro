<?php
declare(strict_types=1);
require __DIR__ . '/../api/dataset.php';

$directory = sys_get_temp_dir() . '/objectdata-snapshot-' . bin2hex(random_bytes(8));
mkdir($directory, 0700);
$path = $directory . '/areas.json';
try {
    try {
        readDatasetSnapshot($path, 'areas');
        throw new RuntimeException('Missing snapshot was accepted.');
    } catch (SnapshotUnavailable) {}

    $dataset = ['schemaVersion' => 1, 'filesVersion' => 1, 'type' => 'areas', 'generatedAt' => '2020-01-01T00:00:00Z',
        'lookups' => (object) ['districts' => (object) ['14626' => 'Görlitz']],
        'records' => [(object) ['identifier' => 1, 'metadata' => new stdClass()]]];
    saveDatasetSnapshot($path, $dataset);
    $actual = readDatasetSnapshot($path, 'areas');
    if (json_encode($actual) !== json_encode($dataset)) throw new RuntimeException('Snapshot changed data.');
    try {
        readDatasetSnapshot($path, 'properties');
        throw new RuntimeException('Wrong dataset type was accepted.');
    } catch (SnapshotUnavailable) {}

    file_put_contents($path, '{broken');
    try {
        readDatasetSnapshot($path, 'areas');
        throw new RuntimeException('Broken snapshot was accepted.');
    } catch (SnapshotUnavailable) {}
    echo "Snapshot validation and atomic writing passed.\n";
} finally {
    if (is_file($path)) unlink($path);
    rmdir($directory);
}
