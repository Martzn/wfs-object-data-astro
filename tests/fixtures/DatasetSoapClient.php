<?php
declare(strict_types=1);

final class DatasetSoapClient extends SoapClient
{
    public array $calls = [];

    public function __construct(private array $responses) {}

    public function __soapCall(string $name, array $args, ?array $options = null, mixed $inputHeaders = null, &$outputHeaders = null): mixed
    {
        $this->calls[] = ['operation' => $name, 'arguments' => $args];
        if (!array_key_exists($name, $this->responses)) {
            throw new RuntimeException('Unexpected SOAP operation: ' . $name);
        }
        $response = $this->responses[$name];
        return $response instanceof Closure ? $response($args) : $response;
    }
}

function fixtureDatasetConfig(): array
{
    return [
        'data_mode' => 'live', 'wsdl' => 'https://invalid.invalid/no-network',
        'username' => 'fixture-user', 'password' => 'fixture-password', 'cache_ttl_seconds' => 300,
        'operations' => ['areas' => 'searchArea'],
        'arguments' => ['areas' => [[]]],
        'datasets' => ['areas' => ['listField' => 'areas', 'detailOperation' => 'getAreaById', 'detailField' => 'area']],
    ];
}

function fixtureDatasetResponses(object $record): array
{
    return [
        'getSelectedLookup' => (object) ['isOperationSuccessful' => true, 'lookups' => [
            (object) ['objectType' => 'COMMUNITY', 'lookup' => [(object) ['identifier' => '14626', 'label' => 'Görlitz']]],
        ]],
        'searchArea' => (object) ['isOperationSuccessful' => true, 'areas' => [
            (object) ['identifier' => $record->identifier, 'showInInternet' => true],
        ], 'searchResultOptions' => (object) ['totalRecordCount' => 1]],
        'getAreaById' => (object) ['isOperationSuccessful' => true, 'area' => $record],
        'getAreaNotesPDFs' => (object) ['isOperationSuccessful' => true,
            'areaShortInfo' => (object) ['areaId' => $record->identifier]],
    ];
}

function removeFixtureDirectory(string $path): void
{
    foreach (new FilesystemIterator($path) as $entry) {
        if ($entry->isDir()) removeFixtureDirectory($entry->getPathname());
        else unlink($entry->getPathname());
    }
    rmdir($path);
}
