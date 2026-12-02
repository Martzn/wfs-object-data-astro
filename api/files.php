<?php
declare(strict_types=1);

require_once __DIR__ . '/filesystem.php';

/** Save only verified browser-safe formats; SOAP hexBinary is decoded by ext-soap. */
function storeSoapFile(string $bytes, string $name, string $kind, ?string $description,
    string $type, int $objectId, int $limit, string $directory = __DIR__ . '/var/files'): object
{
    if ($bytes === '' || strlen($bytes) > $limit) throw new RuntimeException('Invalid file size.');
    $mime = (new finfo(FILEINFO_MIME_TYPE))->buffer($bytes);
    $extensions = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/gif' => 'gif',
        'image/webp' => 'webp', 'application/pdf' => 'pdf'];
    if (!isset($extensions[$mime]) || ($kind === 'image' && !str_starts_with($mime, 'image/'))
        || ($kind === 'document' && $mime !== 'application/pdf')) {
        throw new RuntimeException('Unsupported SOAP file type.');
    }
    if ($kind === 'image' && getimagesizefromstring($bytes) === false) {
        throw new RuntimeException('Invalid image.');
    }
    $hash = hash('sha256', $bytes);
    $key = $hash . '.' . $extensions[$mime];
    if (!is_dir($directory) && !mkdir($directory, 0700, true) && !is_dir($directory)) {
        throw new RuntimeException('Cannot create file directory.');
    }
    if (!is_file($directory . '/' . $key)) writeDatasetFile($directory . '/' . $key, $bytes);
    return (object) ['key' => $key, 'sha256' => $hash, 'kind' => $kind, 'mimeType' => $mime,
        'size' => strlen($bytes), 'name' => basename(str_replace('\\', '/', $name)),
        'description' => $description,
        'url' => 'file.php?' . http_build_query(['type' => $type, 'object' => $objectId, 'key' => $key])];
}

function collectSoapFiles(SoapClient $client, array $credentials, object $record,
    string $type, int $limit, string $directory = __DIR__ . '/var/files'): array
{
    $files = [];
    $isArea = $type === 'areas';
    $pictureField = $isArea ? 'areaPictures' : 'realEstatePictures';
    $pictureOperation = $isArea ? 'getAreaPicture' : 'getRealEstatePicture';
    $pictureResponseField = $isArea ? 'areaPicture' : 'realEstatePicture';
    $pictures = $record->$pictureField ?? [];
    usort($pictures, fn($a, $b) => ($a->sortOrder ?? 0) <=> ($b->sortOrder ?? 0));
    foreach ($pictures as $picture) {
        if (($picture->showInInternet ?? false) !== true || ($picture->binaryData ?? false) !== true) continue;
        $response = $client->__soapCall($pictureOperation, [['userInformation' => $credentials, 'id' => $picture->identifier]]);
        $image = $response->$pictureResponseField ?? null;
        if (($response->isOperationSuccessful ?? false) !== true || !is_object($image)
            || ($image->identifier ?? null) !== $picture->identifier) throw new RuntimeException('SOAP image failed.');
        if (($image->showInInternet ?? false) !== true) continue;
        // Prefer the large variant, then the original, then a thumbnail if that is all the service has.
        $bytes = null;
        foreach (['big', 'content', 'thumb'] as $variant) {
            if (is_string($image->$variant ?? null) && $image->$variant !== '') { $bytes = $image->$variant; break; }
        }
        if (!is_string($bytes) || $bytes === '') throw new RuntimeException('SOAP image has no data.');
        $files[] = storeSoapFile($bytes, $image->pathAndFile ?? 'image', 'image',
            trim($image->comment ?? '') ?: null, $type, $record->identifier, $limit, $directory);
    }
    if ($isArea) {
        $response = $client->__soapCall('getAreaNotesPDFs', [['userInformation' => $credentials, 'id' => $record->identifier]]);
        if (($response->isOperationSuccessful ?? false) !== true
            || ($response->areaShortInfo->areaId ?? null) !== $record->identifier) {
            throw new RuntimeException('SOAP PDF list failed.');
        }
        foreach ($response->areaNotesPDFs ?? [] as $entry) {
            if (($entry->showInInternet ?? false) !== true) continue;
            $serviceId = $entry->serviceId ?? null;
            if (!is_string($serviceId) || $serviceId === '') throw new RuntimeException('Missing PDF identifier.');
            $response = $client->__soapCall('getAreaNotePDF', [['userInformation' => $credentials, 'serviceId' => $serviceId]]);
            $entry = $response->areaNotePDF ?? null;
            if (($response->isOperationSuccessful ?? false) !== true || !is_object($entry)
                || ($entry->serviceId ?? null) !== $serviceId) throw new RuntimeException('SOAP PDF failed.');
            if (($entry->showInInternet ?? false) !== true) continue;
            $note = $entry->notes ?? null;
            if (!is_object($note) || !is_string($note->content ?? null)) throw new RuntimeException('Missing PDF data.');
            $files[] = storeSoapFile($note->content, $note->fileNameAndPath ?? 'document.pdf', 'document',
                trim($note->notes ?? '') ?: null, $type, $record->identifier, $limit, $directory);
        }
    }
    return $files;
}

function verifyDatasetFiles(array $dataset, string $directory = __DIR__ . '/var/files'): void
{
    foreach ($dataset['records'] as $record) {
        foreach ($record->files ?? [] as $file) {
            if (!preg_match('/^[a-f0-9]{64}\.(jpg|png|gif|webp|pdf)$/D', $file->key ?? '')) {
                throw new SnapshotUnavailable('Invalid snapshot file key.');
            }
            $path = $directory . '/' . $file->key;
            if (!is_file($path) || hash_file('sha256', $path) !== ($file->sha256 ?? null)) {
                throw new SnapshotUnavailable('Snapshot file is missing or damaged.');
            }
        }
    }
}
