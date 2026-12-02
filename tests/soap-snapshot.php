<?php
declare(strict_types=1);
require __DIR__ . '/../api/dataset.php';

$directory = sys_get_temp_dir() . '/objectdata-snapshot-' . bin2hex(random_bytes(8));
mkdir($directory . '/snapshots', 0700, true);
$path = $directory . '/snapshots/areas.json';
$provider = new SoapDataProvider(['data_mode' => 'snapshot'], null, $directory);
try {
    try {
        $provider->load('areas');
        throw new RuntimeException('Missing snapshot was accepted.');
    } catch (SnapshotUnavailable) {}

    $dataset = ['schemaVersion' => 1, 'filesVersion' => 1, 'type' => 'areas', 'generatedAt' => '2020-01-01T00:00:00Z',
        'lookups' => (object) ['districts' => (object) ['14626' => 'Görlitz']],
        'records' => [(object) ['identifier' => 1, 'metadata' => new stdClass()]]];
    writeDatasetFile($path, json_encode($dataset, JSON_THROW_ON_ERROR));
    $actual = $provider->load('areas');
    if (json_encode($actual) !== json_encode($dataset)) throw new RuntimeException('Snapshot changed data.');
    $invalid = $dataset;
    $invalid['type'] = 'properties';
    writeDatasetFile($path, json_encode($invalid, JSON_THROW_ON_ERROR));
    try {
        $provider->load('areas');
        throw new RuntimeException('Wrong dataset type was accepted.');
    } catch (SnapshotUnavailable) {}

    file_put_contents($path, '{broken');
    try {
        $provider->load('areas');
        throw new RuntimeException('Broken snapshot was accepted.');
    } catch (SnapshotUnavailable) {}
    try {
        $provider->load('../config');
        throw new RuntimeException('Unsafe object type was accepted.');
    } catch (InvalidArgumentException) {}
    echo "Snapshot provider validation and atomic writing passed.\n";
} finally {
    if (is_file($path)) unlink($path);
    rmdir($directory . '/snapshots');
    rmdir($directory);
}
