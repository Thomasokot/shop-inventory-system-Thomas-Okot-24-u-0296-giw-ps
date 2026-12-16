<?php
declare(strict_types=1);

function loadEnvironment(): void
{
    $file = getenv('APP_ENV_FILE') ?: __DIR__ . DIRECTORY_SEPARATOR . '.env';
    if (!is_file($file)) {
        throw new RuntimeException('Backend configuration is missing. Copy backend/.env.example to backend/.env and configure it.');
    }

    foreach (file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) {
            continue;
        }
        [$key, $value] = explode('=', $line, 2);
        $key = trim($key);
        $value = trim(trim($value), "\"'");
        if ($key !== '' && getenv($key) === false) {
            putenv($key . '=' . $value);
            $_ENV[$key] = $value;
        }
    }

    date_default_timezone_set(getenv('APP_TIMEZONE') ?: 'Africa/Kampala');
}

function environment(string $key, ?string $default = null): ?string
{
    $value = getenv($key);
    return $value === false ? $default : $value;
}

loadEnvironment();
