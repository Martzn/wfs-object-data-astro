<?php
require __DIR__ . '/../api/dataset.php';
require __DIR__ . '/fixtures/DatasetSoapClient.php';
$fixture = json_decode('{"identifier":1,"showInInternet":true,"anonymizeAddress":true,"areaLocation":{"street":"private"},"internalRemarks":"internal","debugInfo":"diagnostic","information":"info","areaCustomListElements":[{"description":"custom area"}],"realEstateCustomListElements":[{"description":"custom property"}],"areaPictures":[{"showInInternet":true,"identifier":2,"content":"binary"},{"showInInternet":false,"identifier":3}],"areaCompanyContacts":[{"showInInternet":false,"name":"private"},{"showInInternet":true,"areaContactType":{"showInInternet":false},"name":"hidden contact type"}],"areaTransportCats":[{"useTransportCatInternet":false}]}');
$directory = sys_get_temp_dir() . '/objectdata-public-' . bin2hex(random_bytes(8));
$client = new DatasetSoapClient(fixtureDatasetResponses($fixture));
try {
    $provider = new SoapDataProvider(fixtureDatasetConfig(), $client, $directory);
    $public = $provider->load('areas')['records'][0];
    if ($public->internalRemarks !== 'internal' || $public->debugInfo !== 'diagnostic'
        || $public->information !== 'info'
        || $public->areaCustomListElements[0]->description !== 'custom area'
        || $public->realEstateCustomListElements[0]->description !== 'custom property'
        || isset($public->areaLocation)
        || count($public->areaPictures) !== 1 || $public->areaPictures[0]->content !== 'binary' 
        || count($public->areaCompanyContacts) !== 0 || count($public->areaTransportCats) !== 0) {
        throw new RuntimeException('Field preservation or publication filtering failed.');
    }
    echo "Field preservation and publication filtering passed.\n";

} finally {
    if (is_dir($directory)) removeFixtureDirectory($directory);
}
