<?php
declare(strict_types=1);

require_once dirname(__DIR__) . DIRECTORY_SEPARATOR . 'config.php';
require_once dirname(__DIR__) . DIRECTORY_SEPARATOR . 'src' . DIRECTORY_SEPARATOR . 'Database.php';

if (PHP_SAPI !== 'cli') {
    fwrite(STDERR, "This command can only run from the command line.\n");
    exit(1);
}

$db = Database::connection();
$adminRole = $db->query("SELECT id FROM roles WHERE name = 'administrator'")->fetchColumn();
if (!$adminRole) {
    fwrite(STDERR, "Run the database migrations before creating the first administrator.\n");
    exit(1);
}
$existing = $db->prepare(
    'SELECT COUNT(*) FROM users WHERE role_id = :role_id AND is_active = 1'
);
$existing->execute(['role_id' => $adminRole]);
if ((int) $existing->fetchColumn() > 0) {
    fwrite(STDERR, "An active administrator already exists. Ask an administrator to create additional accounts.\n");
    exit(1);
}

$fullName = trim((string) readline('Administrator full name: '));
$email = strtolower(trim((string) readline('Administrator email: ')));
if ($fullName === '' || strlen($fullName) > 160 || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190) {
    fwrite(STDERR, "Enter a valid name and email address.\n");
    exit(1);
}
$password = bin2hex(random_bytes(18));
$insert = $db->prepare(
    'INSERT INTO users (full_name, email, password_hash, role_id)
     VALUES (:full_name, :email, :password_hash, :role_id)'
);
try {
    $insert->execute([
        'full_name' => $fullName,
        'email' => $email,
        'password_hash' => password_hash($password, PASSWORD_DEFAULT),
        'role_id' => $adminRole,
    ]);
} catch (PDOException $exception) {
    if ($exception->getCode() === '23000') {
        fwrite(STDERR, "A user with that email address already exists.\n");
        exit(1);
    }
    throw $exception;
}

fwrite(STDOUT, "Administrator created.\nTemporary password (shown once): {$password}\nChange it immediately after signing in.\n");
