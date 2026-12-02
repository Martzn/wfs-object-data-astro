<?php
declare(strict_types=1);

/** Used by both dataset storage and binary file storage. */
function writeDatasetFile(string $path, string $contents): void
{
    $temporary = tempnam(dirname($path), 'dataset-');
    if ($temporary === false) {
        throw new RuntimeException('Cannot create dataset file.');
    }

    try {
        if (file_put_contents($temporary, $contents) === false || !rename($temporary, $path)) {
            throw new RuntimeException('Cannot publish dataset file.');
        }
    } finally {
        if (is_file($temporary)) {
            unlink($temporary);
        }
    }
}
