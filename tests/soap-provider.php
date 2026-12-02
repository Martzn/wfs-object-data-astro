<?php
declare(strict_types=1);
require __DIR__ . '/../api/dataset.php';
require __DIR__ . '/fixtures/DatasetSoapClient.php';

$directory = sys_get_temp_dir() . '/objectdata-provider-' . bin2hex(random_bytes(8));
$config = fixtureDatasetConfig();
$record = (object) ['identifier' => 101, 'showInInternet' => true, 'areaName' => 'Fixture area'];
$responses = fixtureDatasetResponses($record);
$responses['searchArea']->areas[] = (object) ['identifier' => 102, 'showInInternet' => false];
$responses['searchArea']->searchResultOptions->totalRecordCount = 2;
$client = new DatasetSoapClient($responses);
try {
    $provider = new SoapDataProvider($config, $client, $directory);
    $first = $provider->load('areas');
    if (count($first['records']) !== 1 || $first['records'][0]->identifier !== 101) {
        throw new RuntimeException('Publication filtering failed.');
    }
    if (array_column($client->calls, 'operation') !== ['getSelectedLookup', 'searchArea', 'getAreaById', 'getAreaNotesPDFs']) {
        throw new RuntimeException('Unexpected SOAP calls; unpublished objects must not load details.');
    }
    if ($client->calls[2]['arguments'][0]['userInformation']['userName'] !== $config['username']) {
        throw new RuntimeException('Request credentials were not inserted.');
    }

    $offlineClient = new DatasetSoapClient([]);
    $debugConfig = $config;
    $debugConfig['debug'] = true;
    $cached = (new SoapDataProvider($debugConfig, $offlineClient, $directory))->load('areas');
    if (json_encode($first) !== json_encode($cached) || $offlineClient->calls !== []) {
        throw new RuntimeException('A valid cache or debug change triggered SOAP calls.');
    }
    $snapshotPath = $directory . '/snapshots/areas.json';
    touch($snapshotPath, 946684800);
    $offline = (new SoapDataProvider(['data_mode' => 'snapshot'], $offlineClient, $directory))->load('areas');
    if (json_encode($first) !== json_encode($offline) || $offlineClient->calls !== []) {
        throw new RuntimeException('Snapshot mode changed data or called SOAP.');
    }

    $cachePath = glob($directory . '/cache/*.json')[0];
    $before = file_get_contents($cachePath);
    touch($cachePath, 946684800);
    clearstatcache();
    $responses['getAreaById'] = (object) ['isOperationSuccessful' => false];
    try {
        (new SoapDataProvider($config, new DatasetSoapClient($responses), $directory))->load('areas');
        throw new LogicException('Failed detail request was accepted.');
    } catch (RuntimeException) {}
    if (file_get_contents($cachePath) !== $before || json_encode($first) !== json_encode(
        (new SoapDataProvider(['data_mode' => 'snapshot'], $offlineClient, $directory))->load('areas'))) {
        throw new RuntimeException('A failed refresh overwrote the last complete dataset.');
    }
    $lock = fopen(glob($directory . '/cache/*.lock')[0], 'c');
    if (!flock($lock, LOCK_EX | LOCK_NB)) throw new RuntimeException('Cache lock was not released.');
    flock($lock, LOCK_UN);
    fclose($lock);
    echo "Provider live flow, cache, offline snapshots and failed refresh handling passed.\n";
} finally {
    if (is_dir($directory)) removeFixtureDirectory($directory);
}
