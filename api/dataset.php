<?php
declare(strict_types=1);

require_once __DIR__ . '/soap-client.php';
require_once __DIR__ . '/files.php';

class SnapshotUnavailable extends RuntimeException {}

final class SoapDataProvider
{
    private ?SoapClient $client;

    public function __construct(
        private readonly array $config,
        ?SoapClient $client = null,
        private readonly string $storageDirectory = __DIR__ . '/var',
    ) {
        $this->client = $client;
    }

    /** The public entry point: choose the snapshot or live data flow. */
    public function load(string $type): array
    {
        if (!preg_match('/^[a-z]+$/D', $type)) {
            throw new InvalidArgumentException('Invalid dataset type.');
        }

        $mode = $this->config['data_mode'] ?? 'live';
        if ($mode === 'snapshot') {
            return $this->readSnapshot($this->snapshotPath($type), $type);
        }
        if ($mode !== 'live') {
            throw new InvalidArgumentException('Invalid data mode.');
        }

        return $this->loadLiveData($type);
    }

    /** Keep the lock across checking, fetching and publishing a complete dataset. */
    private function loadLiveData(string $type): array
    {
        $directory = $this->storageDirectory . '/cache';
        $this->ensureDirectory($directory);

        $key = $this->cacheKey($type);
        $path = $directory . '/' . $key . '.json';

        $lock = $this->acquireCacheLock($directory . '/' . $key . '.lock');

        try {
            $soapData = $this->readValidCache($path, $type);
            if ($soapData === null) {
                $soapData = $this->fetchDataset($type);
                writeDatasetFile($path, $this->encodeDataset($soapData));
            }

            $this->saveSnapshot($type, $soapData);
            return $soapData;
        } finally {
            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }

    private function fetchDataset(string $type): array
    {
        $definition = $this->datasetDefinition($type);
        $districts = $this->loadDistrictLookup();
        $records = $this->loadPublicRecords($type, $definition);

        return [
            'schemaVersion' => 1,
            'filesVersion' => 1,
            'type' => $type,
            'generatedAt' => gmdate('c'),
            'lookups' => ['districts' => $districts],
            'records' => $records,
        ];
    }

    private function datasetDefinition(string $type): array
    {
        $definition = $this->config['datasets'][$type] ?? null;
        if (!is_array($definition)
            || !isset($definition['listField'], $definition['detailOperation'], $definition['detailField'])) {
            throw new RuntimeException('Missing dataset configuration.');
        }
        return $definition;
    }

    private function getSoapClient(): SoapClient
    {
        if ($this->client === null) {
            $this->client = createSoapClient($this->config['wsdl'], [
                'exceptions' => true,
                'trace' => false,
                'connection_timeout' => 10,
                'cache_wsdl' => WSDL_CACHE_NONE,
                'features' => SOAP_SINGLE_ELEMENT_ARRAYS,
            ]);
        }
        return $this->client;
    }

    private function credentials(): array
    {
        return ['password' => $this->config['password'], 'userName' => $this->config['username']];
    }

    private function callSoap(string $operation, array $request): object
    {
        $request['userInformation'] = $this->credentials();
        $response = $this->getSoapClient()->__soapCall($operation, [$request]);
        if (!is_object($response) || ($response->isOperationSuccessful ?? false) !== true) {
            throw new RuntimeException('SOAP operation failed: ' . $operation);
        }
        return $response;
    }

    private function loadDistrictLookup(): object
    {
        $response = $this->callSoap('getSelectedLookup', [
            'objectType' => ['COMMUNITY'],
            'communitySearch' => [[
                'queryCondition' => 'EqualInteger',
                'queryValue' => [3],
                'communitySearchField' => 'LEVEL',
            ]],
        ]);

        $districts = new stdClass();
        foreach ($response->lookups ?? [] as $group) {
            if (($group->objectType ?? null) !== 'COMMUNITY') {
                continue;
            }
            foreach ($group->lookup ?? [] as $entry) {
                $id = (string) ($entry->identifier ?? '');
                if (preg_match('/^14[0-9]{3}$/D', $id) && is_string($entry->label ?? null)) {
                    $districts->$id = trim($entry->label);
                }
            }
        }
        if (count(get_object_vars($districts)) === 0) {
            throw new RuntimeException('SOAP district lookup is empty.');
        }
        return $districts;
    }

    private function loadObjectList(string $type, array $definition): array
    {
        $response = $this->callSoap($this->config['operations'][$type], $this->config['arguments'][$type][0]);
        $items = $response->{$definition['listField']} ?? [];
        if (!is_array($items)) {
            throw new RuntimeException('SOAP object list must be an array.');
        }
        $expected = $response->searchResultOptions->totalRecordCount ?? null;
        if ($expected !== null && count($items) !== (int) $expected) {
            throw new RuntimeException('SOAP returned an incomplete list. Use pageSize=0.');
        }

        return $items;
    }

    private function loadObjectDetails(int $id, array $definition): object
    {
        $response = $this->callSoap($definition['detailOperation'], ['id' => $id]);
        $record = $response->{$definition['detailField']} ?? null;
        if (!is_object($record) || ($record->identifier ?? null) !== $id) {
            throw new RuntimeException('SOAP detail does not match the requested object.');
        }
        return $record;
    }

    private function loadPublicRecords(string $type, array $definition): array
    {
        $records = [];

        foreach ($this->loadObjectList($type, $definition) as $item) {
            if (($item->showInInternet ?? false) !== true) {
                continue;
            }
            $record = $this->loadObjectDetails($item->identifier, $definition);

            if (($record->showInInternet ?? false) !== true) {
                continue;
            }
            $publicRecord = $this->preparePublicData($record);
            $publicRecord->files = collectSoapFiles(
                $this->getSoapClient(),
                $this->credentials(),
                $record,
                $type,
                max(1, (int) ($this->config['max_file_bytes'] ?? 20 * 1024 * 1024)),
                $this->storageDirectory . '/files',
            );
            
            $records[] = $publicRecord;
        }
        return $records;
    }

    private function isPublishedRelation(mixed $item): bool
    {
        if (!is_object($item)) {
            return true;
        }
        foreach (['showInInternet', 'useTransportCatInternet', 'useUtilizationCatInternet'] as $flag) {
            if (property_exists($item, $flag) && $item->$flag !== true) {
                return false;
            }
        }
        foreach (['areaContactType', 'realEstateContactType'] as $key) {
            if (isset($item->$key->showInInternet) && $item->$key->showInInternet !== true) {
                return false;
            }
        }
        return true;
    }

    /** Preserve SOAP fields while respecting relation/address publication flags. */
    private function preparePublicData(mixed $value): mixed
    {
        if (is_array($value)) {
            $result = [];
            foreach ($value as $item) {
                if ($this->isPublishedRelation($item)) {
                    $result[] = $this->preparePublicData($item);
                }
            }
            return $result;
        }
        if (!is_object($value)) {
            return $value;
        }
        $result = new stdClass();
        foreach (get_object_vars($value) as $key => $item) {
            $result->$key = $this->preparePublicData($item);
        }
        if (($value->anonymizeAddress ?? false) === true) {
            foreach (['addressStreet', 'addressZipCode', 'addressCity', 'addressDistrict', 'location', 'areaLocation'] as $key) {
                unset($result->$key);
            }
        }
        return $result;
    }

    private function snapshotPath(string $type): string
    {
        return $this->storageDirectory . '/snapshots/' . $type . '.json';
    }

    private function readSnapshot(string $path, string $type): array
    {
        if (!is_file($path)) {
            throw new SnapshotUnavailable('No snapshot available.');
        }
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
        $soapData = (array) $value;
        verifyDatasetFiles($soapData, $this->storageDirectory . '/files');
        return $soapData;
    }

    private function saveSnapshot(string $type, array $soapData): void
    {
        $path = $this->snapshotPath($type);
        $this->ensureDirectory(dirname($path));
        writeDatasetFile($path, $this->encodeDataset($soapData));
    }

    private function cacheKey(string $type): string
    {
        $cacheConfig = $this->config;
        unset($cacheConfig['data_mode'], $cacheConfig['debug']);
        return hash('sha256', 'public-dataset-v5' . serialize($cacheConfig) . $type);
    }

    private function readValidCache(string $path, string $type): ?array
    {
        $ttl = max(0, (int) ($this->config['cache_ttl_seconds'] ?? 300));
        if (!is_file($path) || time() - filemtime($path) >= $ttl) {
            return null;
        }
        return $this->readSnapshot($path, $type);
    }

    /** @return resource */
    private function acquireCacheLock(string $path)
    {
        $lock = fopen($path, 'c');
        if ($lock === false) {
            throw new RuntimeException('Cannot open API cache lock.');
        }
        if (!flock($lock, LOCK_EX)) {
            fclose($lock);
            throw new RuntimeException('Cannot lock API cache.');
        }
        return $lock;
    }

    private function encodeDataset(array $soapData): string
    {
        return json_encode($soapData, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    private function ensureDirectory(string $path): void
    {
        if (!is_dir($path) && !mkdir($path, 0700, true) && !is_dir($path)) {
            throw new RuntimeException('Cannot create dataset directory.');
        }
    }
}
