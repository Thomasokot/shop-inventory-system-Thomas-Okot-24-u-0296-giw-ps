<?php
declare(strict_types=1);

require_once dirname(__DIR__) . DIRECTORY_SEPARATOR . 'config.php';
require_once dirname(__DIR__) . DIRECTORY_SEPARATOR . 'src' . DIRECTORY_SEPARATOR . 'Database.php';

$db = Database::connection();
$db->exec(
    'CREATE TABLE IF NOT EXISTS schema_migrations (
        migration VARCHAR(120) PRIMARY KEY,
        checksum CHAR(64) NOT NULL,
        applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB'
);

$files = glob(dirname(__DIR__) . DIRECTORY_SEPARATOR . 'migrations' . DIRECTORY_SEPARATOR . '*.sql');
if ($files === false || $files === []) {
    fwrite(STDERR, "No migration files were found.\n");
    exit(1);
}
sort($files, SORT_STRING);

foreach ($files as $file) {
    $name = basename($file);
    $contents = file_get_contents($file);
    if (!is_string($contents)) {
        fwrite(STDERR, "Unable to read migration: {$name}\n");
        exit(1);
    }
    $checksum = hash('sha256', $contents);
    $query = $db->prepare('SELECT checksum FROM schema_migrations WHERE migration = :migration');
    $query->execute(['migration' => $name]);
    $appliedChecksum = $query->fetchColumn();
    if ($appliedChecksum !== false) {
        if (!hash_equals((string) $appliedChecksum, $checksum)) {
            fwrite(STDERR, "Applied migration {$name} was edited. Add a new migration instead.\n");
            exit(1);
        }
        echo "Already applied: {$name}\n";
        continue;
    }

    echo "Applying: {$name}\n";
    foreach (explode(';', $contents) as $statement) {
        $statement = trim($statement);
        if ($statement !== '') {
            $db->exec($statement);
        }
    }
    $insert = $db->prepare('INSERT INTO schema_migrations (migration, checksum) VALUES (:migration, :checksum)');
    $insert->execute(['migration' => $name, 'checksum' => $checksum]);
}

echo "Database migrations are up to date.\n";
