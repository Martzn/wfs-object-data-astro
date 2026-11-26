<?php
require __DIR__ . '/../api/dataset.php';
$fixture = json_decode('{"identifier":1,"showInInternet":true,"anonymizeAddress":true,"areaLocation":{"street":"private"},"internalRemarks":"internal","areaPictures":[{"showInInternet":true,"identifier":2,"content":"binary"},{"showInInternet":false,"identifier":3}],"areaCompanyContacts":[{"showInInternet":false,"name":"private"},{"showInInternet":true,"areaContactType":{"showInInternet":false},"name":"hidden contact type"}],"areaTransportCats":[{"useTransportCatInternet":false}]}');
$public = publicSoapData($fixture);
if (isset($public->internalRemarks) || isset($public->areaLocation)
    || count($public->areaPictures) !== 1 || isset($public->areaPictures[0]->content)
    || count($public->areaCompanyContacts) !== 0 || count($public->areaTransportCats) !== 0) {
    throw new RuntimeException('Publication filtering failed.');
}
echo "Publication filtering passed.\n";
