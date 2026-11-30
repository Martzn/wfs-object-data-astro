<?php
declare(strict_types=1);

require_once __DIR__ . '/soap-client.php';
require_once __DIR__ . '/files.php';

class SnapshotUnavailable extends RuntimeException {}

function readDatasetSnapshot(string $path, string $type): array
{
    if (!is_file($path)) throw new SnapshotUnavailable('No snapshot available.');
    try {
        $value = json_decode(file_get_contents($path), false, 512, JSON_THROW_ON_ERROR);
    } catch (Throwable $error) {
        throw new SnapshotUnavailable('Cannot read snapshot.', 0, $error);
    }
    if (!is_object($value) || ($value->schemaVersion ?? null) !== 1
        || ($value->type ?? null) !== $type || !is_array($value->records ?? null)
        || !is_string($value->generatedAt ?? null)
        || !is_object($value->lookups->districts ?? null)
        || ($value->filesVersion ?? null) !== 1) {
        throw new SnapshotUnavailable('Invalid snapshot.');
    }
    $dataset = (array) $value;
    verifyDatasetFiles($dataset);
    return $dataset;
}

function writeDatasetFile(string $path, string $json): void
{
    $temporary = tempnam(dirname($path), 'dataset-');
    if ($temporary === false) throw new RuntimeException('Cannot create dataset file.');
    try {
        if (file_put_contents($temporary, $json) === false || !rename($temporary, $path)) {
            throw new RuntimeException('Cannot publish dataset file.');
        }
    } finally {
        if (is_file($temporary)) unlink($temporary);
    }
}

/** Remove internal content and honor publication flags before exposing SOAP data. */
function publicSoapData(mixed $value): mixed
{
    if (is_array($value)) {
        return array_values(array_map('publicSoapData', array_filter($value, static function ($item) {
            if (!is_object($item)) return true;
            foreach (['showInInternet', 'useTransportCatInternet', 'useUtilizationCatInternet'] as $flag) {
                if (property_exists($item, $flag) && $item->$flag !== true) return false;
            }
            foreach (['areaContactType', 'realEstateContactType'] as $key) {
                if (isset($item->$key->showInInternet) && $item->$key->showInInternet !== true) return false;
            }
            return true;
        })));
    }
    if (!is_object($value)) return $value;
    $result = new stdClass();
    foreach (get_object_vars($value) as $key => $item) {
        if (in_array($key, ['internalRemarks', 'debugInfo', 'information', 'content', 'thumb', 'big',
            'areaCustomListElements', 'realEstateCustomListElements'], true)) continue;
        $result->$key = publicSoapData($item);
    }
    if (($value->anonymizeAddress ?? false) === true) {
        foreach (['addressStreet', 'addressZipCode', 'addressCity', 'addressDistrict', 'location', 'areaLocation'] as $key) {
            unset($result->$key);
        }
    }
    return $result;
}

/** A complete list+details snapshot, cached atomically outside the webroot. */
function loadSoapDataset(array $config, string $type): array
{
    if (!preg_match('/^[a-z]+$/D', $type)) throw new InvalidArgumentException('Invalid dataset type.');
    $mode = $config['data_mode'] ?? 'live';
    $snapshotPath = __DIR__ . '/var/snapshots/' . $type . '.json';
    if ($mode === 'snapshot') {
        return readDatasetSnapshot($snapshotPath, $type);
    }
    if ($mode !== 'live') throw new InvalidArgumentException('Invalid data mode.');
    $directory = __DIR__ . '/var/cache';
    if (!is_dir($directory) && !mkdir($directory, 0700, true) && !is_dir($directory)) {
        throw new RuntimeException('Cannot create API cache.');
    }
    $cacheConfig = $config;
    unset($cacheConfig['data_mode']);
    $key = hash('sha256', 'public-dataset-v4' . serialize($cacheConfig) . $type);
    $path = $directory . '/' . $key . '.json';
    $lock = fopen($directory . '/' . $key . '.lock', 'c');
    if ($lock === false || !flock($lock, LOCK_EX)) throw new RuntimeException('Cannot lock API cache.');
    try {
        $ttl = max(0, (int) ($config['cache_ttl_seconds'] ?? 300));
        if (is_file($path) && time() - filemtime($path) < $ttl) {
            $dataset = readDatasetSnapshot($path, $type);
            saveDatasetSnapshot($snapshotPath, $dataset);
            return $dataset;
        }
        $definition = $config['datasets'][$type] ?? null;
        if (!is_array($definition) || !isset($definition['listField'], $definition['detailOperation'], $definition['detailField'])) {
            throw new RuntimeException('Missing dataset configuration.');
        }
        $client = createSoapClient($config['wsdl'], [
            'exceptions' => true, 'trace' => false, 'connection_timeout' => 10,
            'cache_wsdl' => WSDL_CACHE_NONE, 'features' => SOAP_SINGLE_ELEMENT_ARRAYS,
        ]);
        $credentials = ['password' => $config['password'], 'userName' => $config['username']];
        $lookupResponse = $client->__soapCall('getSelectedLookup', [[
            'userInformation' => $credentials,
            'objectType' => ['COMMUNITY'],
            'communitySearch' => [[
                'queryCondition' => 'EqualInteger', 'queryValue' => [3],
                'communitySearchField' => 'LEVEL',
            ]],
        ]]);
        if (($lookupResponse->isOperationSuccessful ?? false) !== true) {
            throw new RuntimeException('SOAP community lookup failed.');
        }
        $districts = new stdClass();
        foreach ($lookupResponse->lookups ?? [] as $group) {
            if (($group->objectType ?? null) !== 'COMMUNITY') continue;
            foreach ($group->lookup ?? [] as $entry) {
                $id = (string) ($entry->identifier ?? '');
                if (preg_match('/^14[0-9]{3}$/D', $id) && is_string($entry->label ?? null)) {
                    $districts->$id = trim($entry->label);
                }
            }
        }
        if (count(get_object_vars($districts)) === 0) throw new RuntimeException('SOAP district lookup is empty.');
        $arguments = $config['arguments'][$type];
        $arguments[0]['userInformation'] = $credentials;
        $list = $client->__soapCall($config['operations'][$type], $arguments);
        if (($list->isOperationSuccessful ?? false) !== true) throw new RuntimeException('SOAP list failed.');
        $items = $list->{$definition['listField']} ?? [];
        $expected = $list->searchResultOptions->totalRecordCount ?? null;
        if ($expected !== null && count($items) !== (int) $expected) {
            throw new RuntimeException('SOAP returned an incomplete list. Use pageSize=0.');
        }
        $records = [];
        foreach ($items as $item) {
            if (($item->showInInternet ?? false) !== true) continue;
            $response = $client->__soapCall($definition['detailOperation'], [[
                'userInformation' => $credentials, 'id' => $item->identifier,
            ]]);
            $record = $response->{$definition['detailField']} ?? null;
            if (($response->isOperationSuccessful ?? false) !== true || !is_object($record)
                || ($record->identifier ?? null) !== $item->identifier) {
                throw new RuntimeException('SOAP detail failed.');
            }
            if (($record->showInInternet ?? false) !== true) continue;
            $publicRecord = publicSoapData($record);
            $publicRecord->files = collectSoapFiles($client, $credentials, $record, $type,
                max(1, (int) ($config['max_file_bytes'] ?? 20 * 1024 * 1024)));
            $records[] = $publicRecord;
        }
        $dataset = ['schemaVersion' => 1, 'filesVersion' => 1, 'type' => $type, 'generatedAt' => gmdate('c'),
            'lookups' => ['districts' => $districts], 'records' => $records];
        $json = json_encode($dataset, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        writeDatasetFile($path, $json);
        saveDatasetSnapshot($snapshotPath, $dataset);
        return $dataset;
    } finally {
        flock($lock, LOCK_UN);
        fclose($lock);
    }
}

function saveDatasetSnapshot(string $path, array $dataset): void
{
    $directory = dirname($path);
    if (!is_dir($directory) && !mkdir($directory, 0700, true) && !is_dir($directory)) {
        throw new RuntimeException('Cannot create snapshot directory.');
    }
    writeDatasetFile($path, json_encode($dataset, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
}
