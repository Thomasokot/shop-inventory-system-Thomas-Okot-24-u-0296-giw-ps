<?php
declare(strict_types=1);

final class Mailer
{
    public static function sendPasswordResetLink(string $email, string $name, string $url): void
    {
        $host = environment('MAIL_HOST');
        $port = filter_var(environment('MAIL_PORT', '587'), FILTER_VALIDATE_INT);
        $fromAddress = environment('MAIL_FROM_ADDRESS');
        $fromName = environment('MAIL_FROM_NAME', 'Hospital Shop');
        $encryption = strtolower(environment('MAIL_ENCRYPTION', 'tls') ?? 'tls');
        $username = environment('MAIL_USERNAME', '') ?? '';
        $password = environment('MAIL_PASSWORD', '') ?? '';

        if ($host === null || trim($host) === '' || $port === false || $port < 1 || $port > 65535
            || $fromAddress === null || !filter_var($fromAddress, FILTER_VALIDATE_EMAIL)
            || !in_array($encryption, ['tls', 'ssl', 'none'], true)
            || (($username === '') !== ($password === ''))) {
            throw new RuntimeException('Password reset email delivery is not fully configured.');
        }

        $name = trim(preg_replace('/[\r\n]+/', ' ', $name) ?? '');
        $fromName = trim(preg_replace('/[\r\n]+/', ' ', $fromName ?? '') ?? '');
        $boundary = 'hospital-shop-' . bin2hex(random_bytes(16));
        $subject = 'Reset your Hospital Shop password';
        $plain = "Hello {$name},\r\n\r\n"
            . "Use this one-time link to reset your Hospital Shop password. It expires in 30 minutes:\r\n\r\n"
            . "{$url}\r\n\r\n"
            . "If you did not request this, you can ignore this email.\r\n";
        $safeName = htmlspecialchars($name, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $safeUrl = htmlspecialchars($url, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $html = '<p>Hello ' . $safeName . ',</p><p>Use this one-time link to reset your Hospital Shop password. '
            . 'It expires in 30 minutes.</p><p><a href="' . $safeUrl . '">Reset your password</a></p>'
            . '<p>If you did not request this, you can ignore this email.</p>';
        $headers = [
            'From: =?UTF-8?B?' . base64_encode($fromName) . '?= <' . $fromAddress . '>',
            'To: <' . $email . '>',
            'Subject: ' . $subject,
            'Date: ' . gmdate('D, d M Y H:i:s') . ' +0000',
            'MIME-Version: 1.0',
            'Content-Type: multipart/alternative; boundary="' . $boundary . '"',
        ];
        $message = implode("\r\n", $headers) . "\r\n\r\n"
            . '--' . $boundary . "\r\n"
            . "Content-Type: text/plain; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: quoted-printable\r\n\r\n"
            . quoted_printable_encode($plain) . "\r\n"
            . '--' . $boundary . "\r\n"
            . "Content-Type: text/html; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: quoted-printable\r\n\r\n"
            . quoted_printable_encode($html) . "\r\n"
            . '--' . $boundary . "--\r\n";

        self::sendSmtp($host, $port, $encryption, $username, $password, $fromAddress, $email, $message);
    }

    private static function sendSmtp(
        string $host,
        int $port,
        string $encryption,
        string $username,
        string $password,
        string $from,
        string $to,
        string $message
    ): void {
        $transport = $encryption === 'ssl' ? 'ssl://' : 'tcp://';
        $context = stream_context_create([
            'ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'peer_name' => $host],
        ]);
        $socket = @stream_socket_client(
            $transport . $host . ':' . $port,
            $errorCode,
            $errorMessage,
            10,
            STREAM_CLIENT_CONNECT,
            $context
        );
        if (!is_resource($socket)) {
            throw new RuntimeException('Unable to connect to the configured email service (' . $errorCode . ').');
        }

        stream_set_timeout($socket, 10);
        try {
            self::expect($socket, [220]);
            $hello = preg_replace('/[^a-zA-Z0-9.-]/', '', gethostname() ?: 'localhost') ?: 'localhost';
            self::command($socket, 'EHLO ' . $hello, [250]);
            if ($encryption === 'tls') {
                self::command($socket, 'STARTTLS', [220]);
                if (stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT) !== true) {
                    throw new RuntimeException('Could not establish TLS with the configured email service.');
                }
                self::command($socket, 'EHLO ' . $hello, [250]);
            }
            if ($username !== '') {
                self::command($socket, 'AUTH LOGIN', [334]);
                self::command($socket, base64_encode($username), [334]);
                self::command($socket, base64_encode($password), [235]);
            }
            self::command($socket, 'MAIL FROM:<' . $from . '>', [250]);
            self::command($socket, 'RCPT TO:<' . $to . '>', [250, 251]);
            self::command($socket, 'DATA', [354]);
            $message = preg_replace('/(?m)^\./', '..', str_replace(["\r\n", "\r", "\n"], "\r\n", $message)) ?? $message;
            self::write($socket, $message . "\r\n.\r\n");
            self::expect($socket, [250]);
            self::command($socket, 'QUIT', [221]);
        } finally {
            fclose($socket);
        }
    }

    private static function command($socket, string $command, array $expected): void
    {
        self::write($socket, $command . "\r\n");
        self::expect($socket, $expected);
    }

    private static function write($socket, string $data): void
    {
        $remaining = $data;
        while ($remaining !== '') {
            $written = fwrite($socket, $remaining);
            if ($written === false || $written === 0) {
                throw new RuntimeException('The configured email service closed the connection.');
            }
            $remaining = substr($remaining, $written);
        }
    }

    private static function expect($socket, array $expected): void
    {
        $response = '';
        do {
            $line = fgets($socket, 516);
            if ($line === false) {
                throw new RuntimeException('The configured email service did not complete the request.');
            }
            $response = $line;
        } while (strlen($line) >= 4 && $line[3] === '-');

        $code = (int) substr($response, 0, 3);
        if (!in_array($code, $expected, true)) {
            throw new RuntimeException('The configured email service rejected a password reset email (SMTP ' . $code . ').');
        }
    }
}
