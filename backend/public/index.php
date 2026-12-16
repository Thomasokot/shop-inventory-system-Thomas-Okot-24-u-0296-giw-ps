<?php
declare(strict_types=1);

$requestId = bin2hex(random_bytes(16));
try {
    require_once dirname(__DIR__) . DIRECTORY_SEPARATOR . 'config.php';
    require_once dirname(__DIR__) . DIRECTORY_SEPARATOR . 'src' . DIRECTORY_SEPARATOR . 'Database.php';
    require_once dirname(__DIR__) . DIRECTORY_SEPARATOR . 'src' . DIRECTORY_SEPARATOR . 'HttpException.php';
    require_once dirname(__DIR__) . DIRECTORY_SEPARATOR . 'src' . DIRECTORY_SEPARATOR . 'Audit.php';
    require_once dirname(__DIR__) . DIRECTORY_SEPARATOR . 'src' . DIRECTORY_SEPARATOR . 'Mailer.php';
    require_once dirname(__DIR__) . DIRECTORY_SEPARATOR . 'src' . DIRECTORY_SEPARATOR . 'Auth.php';
    require_once dirname(__DIR__) . DIRECTORY_SEPARATOR . 'src' . DIRECTORY_SEPARATOR . 'Api.php';
    (new Api())->run();
} catch (Throwable $exception) {
    error_log(sprintf('[%s] %s: %s', $requestId, get_class($exception), $exception->getMessage()));
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Request-ID: ' . $requestId);
    echo json_encode([
        'ok' => false,
        'error' => [
            'code' => 'service_unavailable',
            'message' => 'The service is not configured or available. Share the reference ID with an administrator.',
            'details' => [],
        ],
        'meta' => ['requestId' => $requestId],
    ], JSON_UNESCAPED_SLASHES);
}
