<?php
declare(strict_types=1);

final class Auth
{
    private static bool $sessionStarted = false;
    private static ?array $cachedUser = null;
    private static ?int $tokenId = null;

    public static function csrfToken(): string
    {
        self::startSession();
        if (!isset($_SESSION['csrf_token'])) {
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        }

        return $_SESSION['csrf_token'];
    }

    public static function verifyCsrf(): void
    {
        if (self::bearerToken() !== null) {
            return;
        }
        self::startSession();
        $supplied = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        $expected = $_SESSION['csrf_token'] ?? '';
        if (!is_string($supplied) || $expected === '' || !hash_equals($expected, $supplied)) {
            throw new HttpException(419, 'csrf_failed', 'Your session expired. Refresh the page and try again.');
        }
    }

    public static function login(PDO $db, array $body): array
    {
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = $body['password'] ?? null;
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || !is_string($password) || $password === '') {
            throw new HttpException(422, 'validation_failed', 'Enter a valid email address and password.');
        }

        $mobile = strtolower((string) ($_SERVER['HTTP_X_CLIENT_TYPE'] ?? '')) === 'mobile';
        if (!$mobile) {
            self::verifyCsrf();
        }
        $fingerprint = hash_hmac(
            'sha256',
            (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown') . '|' . $email,
            environment('APP_KEY', 'local-development-key')
        );
        self::assertLoginAllowed($db, $fingerprint);

        $statement = $db->prepare(
            'SELECT u.id, u.full_name, u.email, u.password_hash, u.password_changed_at,
                    u.role_id, u.is_active, r.name AS role_name
             FROM users u JOIN roles r ON r.id = u.role_id WHERE u.email = :email LIMIT 1'
        );
        $statement->execute(['email' => $email]);
        $user = $statement->fetch();
        $valid = $user !== false && (bool) $user['is_active']
            && password_verify($password, (string) $user['password_hash']);
        if (!$valid) {
            self::recordFailedLogin($db, $fingerprint);
            throw new HttpException(401, 'invalid_credentials', 'The email or password is incorrect.');
        }

        $db->prepare('DELETE FROM login_attempts WHERE fingerprint = :fingerprint')
            ->execute(['fingerprint' => $fingerprint]);
        $userId = (int) $user['id'];
        $response = ['user' => self::publicUser($db, $userId)];

        if ($mobile) {
            $token = bin2hex(random_bytes(32));
            $insert = $db->prepare(
                'INSERT INTO auth_tokens (user_id, token_hash, device_name, expires_at)
                 VALUES (:user_id, :token_hash, :device_name, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 DAY))'
            );
            $insert->execute([
                'user_id' => $userId,
                'token_hash' => hash('sha256', $token),
                'device_name' => substr(trim((string) ($body['device_name'] ?? 'Mobile app')) ?: 'Mobile app', 0, 120),
            ]);
            $response['token'] = $token;
            $response['expiresIn'] = 2592000;
        } else {
            self::startSession();
            session_regenerate_id(true);
            $_SESSION['user_id'] = $userId;
            $_SESSION['password_changed_at'] = $user['password_changed_at'];
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
            $response['csrfToken'] = $_SESSION['csrf_token'];
        }

        Audit::record(
            $db,
            (string) ($GLOBALS['request_id'] ?? ''),
            $userId,
            'auth.login',
            'user',
            $userId
        );
        return $response;
    }

    public static function user(PDO $db): array
    {
        if (self::$cachedUser !== null) {
            return self::$cachedUser;
        }

        $token = self::bearerToken();
        if ($token !== null) {
            $statement = $db->prepare(
                'SELECT u.id, u.full_name, u.email, u.role_id, u.is_active, r.name AS role_name, t.id AS token_id
                 FROM auth_tokens t
                 JOIN users u ON u.id = t.user_id
                 JOIN roles r ON r.id = u.role_id
                 WHERE t.token_hash = :token_hash AND t.revoked_at IS NULL
                   AND t.expires_at > UTC_TIMESTAMP() AND u.is_active = 1
                 LIMIT 1'
            );
            $statement->execute(['token_hash' => hash('sha256', $token)]);
            $user = $statement->fetch();
            if ($user === false) {
                throw new HttpException(401, 'unauthenticated', 'Your sign-in has expired. Please sign in again.');
            }
            self::$tokenId = (int) $user['token_id'];
            $db->prepare('UPDATE auth_tokens SET last_used_at = UTC_TIMESTAMP() WHERE id = :id')
                ->execute(['id' => self::$tokenId]);
            unset($user['token_id']);
        } else {
            self::startSession();
            $userId = (int) ($_SESSION['user_id'] ?? 0);
            if ($userId < 1) {
                throw new HttpException(401, 'unauthenticated', 'Please sign in to continue.');
            }
            $statement = $db->prepare(
                'SELECT u.id, u.full_name, u.email, u.role_id, u.is_active,
                        u.password_changed_at, r.name AS role_name
                 FROM users u JOIN roles r ON r.id = u.role_id
                 WHERE u.id = :id AND u.is_active = 1 LIMIT 1'
            );
            $statement->execute(['id' => $userId]);
            $user = $statement->fetch();
            if ($user === false) {
                throw new HttpException(401, 'unauthenticated', 'Please sign in to continue.');
            }
            if (!isset($_SESSION['password_changed_at'])
                || !hash_equals((string) $user['password_changed_at'], (string) $_SESSION['password_changed_at'])) {
                self::logout($db, ['auth_token_id' => null]);
                throw new HttpException(401, 'unauthenticated', 'Your password changed. Please sign in again.');
            }
        }

        $permissionQuery = $db->prepare(
            'SELECT permission_key FROM role_permissions WHERE role_id = :role_id ORDER BY permission_key'
        );
        $permissionQuery->execute(['role_id' => $user['role_id']]);
        $user['permissions'] = array_column($permissionQuery->fetchAll(), 'permission_key');
        $user['id'] = (int) $user['id'];
        $user['role_id'] = (int) $user['role_id'];
        $user['auth_token_id'] = self::$tokenId;
        self::$cachedUser = $user;
        return $user;
    }

    public static function requirePermission(PDO $db, string $permission): array
    {
        $user = self::user($db);
        if (!in_array($permission, $user['permissions'], true)) {
            throw new HttpException(403, 'forbidden', 'You do not have permission to perform this action.');
        }
        return $user;
    }

    public static function logout(PDO $db, array $user): void
    {
        if ($user['auth_token_id'] !== null) {
            $db->prepare(
                'UPDATE auth_tokens SET revoked_at = UTC_TIMESTAMP()
                 WHERE id = :id AND revoked_at IS NULL'
            )->execute(['id' => $user['auth_token_id']]);
        } else {
            self::startSession();
            $_SESSION = [];
            if (ini_get('session.use_cookies')) {
                $params = session_get_cookie_params();
                setcookie(session_name(), '', [
                    'expires' => time() - 42000,
                    'path' => $params['path'],
                    'domain' => $params['domain'],
                    'secure' => $params['secure'],
                    'httponly' => $params['httponly'],
                    'samesite' => 'Lax',
                ]);
            }
            session_destroy();
        }

        $requestId = (string) ($GLOBALS['request_id'] ?? '');
        Audit::record(
            $db,
            $requestId,
            (int) $user['id'],
            'auth.logout',
            'user',
            (int) $user['id']
        );
    }

    public static function rotateMobileToken(PDO $db, array $user): ?string
    {
        if ($user['auth_token_id'] === null) {
            return null;
        }
        $token = bin2hex(random_bytes(32));
        $db->prepare(
            'UPDATE auth_tokens SET token_hash = :token_hash,
                expires_at = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 DAY),
                last_used_at = UTC_TIMESTAMP()
             WHERE id = :id AND revoked_at IS NULL'
        )->execute([
            'token_hash' => hash('sha256', $token),
            'id' => $user['auth_token_id'],
        ]);
        return $token;
    }

    private static function publicUser(PDO $db, int $userId): array
    {
        $statement = $db->prepare(
            'SELECT u.id, u.full_name, u.email, r.name AS role_name, r.id AS role_id
             FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = :id'
        );
        $statement->execute(['id' => $userId]);
        $user = $statement->fetch();
        if ($user === false) {
            throw new RuntimeException('Authenticated user disappeared during login.');
        }
        $permissions = $db->prepare('SELECT permission_key FROM role_permissions WHERE role_id = :role_id');
        $permissions->execute(['role_id' => $user['role_id']]);
        return [
            'id' => (int) $user['id'],
            'fullName' => $user['full_name'],
            'email' => $user['email'],
            'role' => $user['role_name'],
            'permissions' => array_column($permissions->fetchAll(), 'permission_key'),
        ];
    }

    private static function assertLoginAllowed(PDO $db, string $fingerprint): void
    {
        $query = $db->prepare(
            'SELECT attempt_count, window_started_at, locked_until
             FROM login_attempts WHERE fingerprint = :fingerprint LIMIT 1'
        );
        $query->execute(['fingerprint' => $fingerprint]);
        $attempt = $query->fetch();
        if ($attempt !== false && $attempt['locked_until'] !== null
            && strtotime((string) $attempt['locked_until']) > time()) {
            throw new HttpException(429, 'login_throttled', 'Too many sign-in attempts. Please wait before trying again.');
        }
    }

    private static function recordFailedLogin(PDO $db, string $fingerprint): void
    {
        $db->exec('START TRANSACTION');
        try {
            $db->prepare(
                'INSERT INTO login_attempts (fingerprint, attempt_count, window_started_at)
                 VALUES (:fingerprint, 0, UTC_TIMESTAMP())
                 ON DUPLICATE KEY UPDATE fingerprint = VALUES(fingerprint)'
            )->execute(['fingerprint' => $fingerprint]);
            $query = $db->prepare(
                'SELECT attempt_count, window_started_at FROM login_attempts
                 WHERE fingerprint = :fingerprint FOR UPDATE'
            );
            $query->execute(['fingerprint' => $fingerprint]);
            $attempt = $query->fetch();
            $expired = $attempt === false || strtotime((string) $attempt['window_started_at']) < time() - 900;
            $count = $expired ? 1 : (int) $attempt['attempt_count'] + 1;
            $lockedUntil = $count >= 10 ? gmdate('Y-m-d H:i:s', time() + 900) : null;
            $db->prepare(
                'UPDATE login_attempts SET attempt_count = :count,
                    window_started_at = :window_started_at, locked_until = :locked_until
                 WHERE fingerprint = :fingerprint'
            )->execute([
                'count' => $count,
                'window_started_at' => $expired ? gmdate('Y-m-d H:i:s') : $attempt['window_started_at'],
                'locked_until' => $lockedUntil,
                'fingerprint' => $fingerprint,
            ]);
            $db->commit();
        } catch (Throwable $exception) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }
            throw $exception;
        }
    }

    private static function bearerToken(): ?string
    {
        $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
        if (preg_match('/^Bearer\s+([a-f0-9]{64})$/i', $header, $matches) === 1) {
            return strtolower($matches[1]);
        }
        return null;
    }

    private static function startSession(): void
    {
        if (self::$sessionStarted || session_status() === PHP_SESSION_ACTIVE) {
            self::$sessionStarted = true;
            return;
        }
        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');
        ini_set('session.cookie_httponly', '1');
        ini_set('session.gc_maxlifetime', '28800');
        session_name('hospital_shop_session');
        session_set_cookie_params([
            'lifetime' => 0,
            'path' => '/',
            'secure' => (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off'),
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        if (!session_start()) {
            throw new RuntimeException('Unable to start the authentication session.');
        }
        self::$sessionStarted = true;
    }
}
