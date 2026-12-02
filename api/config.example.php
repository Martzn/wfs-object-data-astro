<?php
declare(strict_types=1);

// Copy to config.php. This file lives outside the public webroot.
return [
    // Enable SOAP error details only for local debugging. Keep false on live servers.
    'debug' => false,
    // snapshot: read api/var/snapshots/{type}.json without contacting SOAP.
    'data_mode' => 'live',
    'wsdl' => 'https://kwisweb1.saxony.de/KWISwebDataAccess/Service?wsdl',
    // Documented public read-only account; sent in the SOAP request body.
    'username' => 'guest',
    'password' => 'guest',
    'cache_ttl_seconds' => 300,
    'max_file_bytes' => 20 * 1024 * 1024,
    'datasets' => [
        'areas' => ['listField' => 'areas', 'detailOperation' => 'getAreaById', 'detailField' => 'area'],
        'properties' => ['listField' => 'realEstates', 'detailOperation' => 'getRealEstateById', 'detailField' => 'realEstate'],
    ],
    'operations' => [
        'areas' => 'searchArea',
        'properties' => 'searchRealEstate',
    ],
    // One request argument per operation. PHP inserts userInformation.
    // Page indices start at 0; pageSize=0 requests all matching records.
    'arguments' => [
        'areas' => [[
            'pagingOptions' => ['loadAllData' => false, 'loadAllRecordCount' => true, 'pageNumber' => 0, 'pageSize' => 0],
            // FNP category 46: Potenzialfläche Tourismus (GEFAK sections 4.2.16–19).
            'searchOptions' => [
                ['queryCondition' => 'In', 'queryValue' => [46], 'areaSearchFields' => 'LAND_USE_PLAN_CATEGORY_ID'],
                ['queryCondition' => 'EqualInteger', 'queryValue' => [2], 'areaSearchFields' => 'TYPE_OF_AREA_ID'],
            ],
        ]],
        'properties' => [[
            'pagingOptions' => ['loadAllData' => false, 'loadAllRecordCount' => true, 'pageNumber' => 0, 'pageSize' => 0],
            // FNP category 46: Potenzialfläche Tourismus (GEFAK sections 4.2.16–19).
            'searchOptions' => [
                ['queryCondition' => 'EqualInteger', 'queryValue' => [46], 'realEstateSearchFields' => 'LAND_USE_PLAN_CATEGORY_ID'],
            ],
        ]],
    ],
];
