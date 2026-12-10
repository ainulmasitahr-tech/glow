<?php

declare(strict_types=1);

if (!headers_sent()) {
    header('X-Frame-Options: SAMEORIGIN');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: strict-origin-when-cross-origin');
}


set_exception_handler(function (Throwable $ex): void {
    error_log(sprintf('[GlowCare Exception] %s in %s:%d', $ex->getMessage(), $ex->getFile(), $ex->getLine()));
    if (!headers_sent()) {
        $wantsJson = isset($_SERVER['HTTP_ACCEPT']) && str_contains((string)$_SERVER['HTTP_ACCEPT'], 'application/json');
        http_response_code(500);
        if ($wantsJson) {
            header('Content-Type: application/json; charset=UTF-8');
            echo json_encode(['ok' => false, 'error' => 'A temporary server issue occurred. Please try again shortly.']);
            exit();
        }
    }
    if (file_exists(__DIR__ . '/500.php')) {
        include __DIR__ . '/500.php';
    } else {
        echo 'A temporary server issue occurred. Please refresh or return to the studio home page.';
    }
    exit();
});

if (session_status() === PHP_SESSION_NONE) {
    $is_https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (isset($_SERVER['SERVER_PORT']) && (int)$_SERVER['SERVER_PORT'] === 443);

    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'domain' => '',
        'secure' => $is_https,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    ini_set('session.use_strict_mode', '1');
    session_start();
}

$db_host = getenv('DB_HOST') ?: '127.0.0.1';
$db_port = (int)(getenv('DB_PORT') ?: 3307);
$db_user = getenv('DB_USER') ?: 'root';
$db_pass = getenv('DB_PASS') !== false ? getenv('DB_PASS') : '';
$db_name = getenv('DB_NAME') ?: 'beauty';

mysqli_report(MYSQLI_REPORT_OFF);
$conn = @mysqli_connect($db_host, $db_user, $db_pass, $db_name, $db_port);


if (!$conn && $db_port === 3307) {
    $conn = @mysqli_connect($db_host, $db_user, $db_pass, $db_name, 3306);
}

if (!$conn) {
    error_log('Database connection failed: ' . mysqli_connect_error());
    http_response_code(500);
    if (file_exists(__DIR__ . '/500.php')) {
        $error_context_message = 'Unable to reach the GlowCare database. Please verify MySQL is running in XAMPP and the "beauty" schema is imported.';
        include __DIR__ . '/500.php';
    } else {
        echo 'Unable to connect to the GlowCare database. Please ensure MySQL is running in XAMPP.';
    }
    exit();
}

mysqli_set_charset($conn, 'utf8mb4');
