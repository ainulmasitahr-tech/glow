<?php
require_once 'connectdb.php';
require_once 'auth.php';

if (current_user($conn)) {
    $dest = (($_SESSION['role'] ?? 'user') === 'admin') ? 'dashboard.php' : 'home.php';
    header('Location: ' . $dest);
    exit();
}

$error = '';
$notice = '';

if (isset($_GET['registered'])) {
    $notice = 'Account created successfully. Please sign in to continue.';
} elseif (isset($_GET['logged_out'])) {
    $notice = 'You have been signed out safely.';
}

$allowedNextPages = ['home.php', 'services.php', 'booking.php', 'shop.php', 'cart.php', 'checkout.php', 'progress.php', 'account.php', 'dashboard.php'];
$nextParam = isset($_GET['next']) && in_array((string)$_GET['next'], $allowedNextPages, true) ? (string)$_GET['next'] : '';

$has_admin = admin_exists($conn);

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['login'])) {
    verify_csrf();

    $rawEmail = (string)($_POST['email'] ?? '');
    $password = (string)($_POST['password'] ?? '');
    $emailCheck = validate_strict_email($rawEmail);

    if (!$emailCheck['valid']) {
        $error = $emailCheck['error'];
    } elseif ($password === '') {
        $error = 'Please enter your password.';
    } else {
        $email = $emailCheck['normalized'];
        $rate = check_login_rate_limit($conn, $email);
        if (!$rate['allowed']) {
            $error = $rate['message'];
        } else {
            $stmt = mysqli_prepare($conn, 'SELECT id, name, username, email, password, role FROM users WHERE email = ? LIMIT 1');
            if ($stmt) {
                mysqli_stmt_bind_param($stmt, 's', $email);
                mysqli_stmt_execute($stmt);
                $res = mysqli_stmt_get_result($stmt);
                $user = $res ? mysqli_fetch_assoc($res) : null;
                mysqli_stmt_close($stmt);

                $valid = false;
                $needs_rehash = false;

                if ($user) {
                    $stored_hash = (string)$user['password'];
                    if (password_verify($password, $stored_hash)) {
                        $valid = true;
                        $needs_rehash = password_needs_rehash($stored_hash, PASSWORD_DEFAULT);
                    } elseif (strlen($stored_hash) === 32 && ctype_xdigit($stored_hash) && hash_equals($stored_hash, md5($password))) {
                        $valid = true;
                        $needs_rehash = true;
                    }
                }

                if ($valid && $user) {
                    clear_login_attempts($conn, $email);
                    if ($needs_rehash) {
                        $new_hash = password_hash($password, PASSWORD_DEFAULT);
                        $up = mysqli_prepare($conn, 'UPDATE users SET password = ? WHERE id = ?');
                        if ($up) {
                            $uid = (int)$user['id'];
                            mysqli_stmt_bind_param($up, 'si', $new_hash, $uid);
                            mysqli_stmt_execute($up);
                            mysqli_stmt_close($up);
                        }
                    }

                    session_regenerate_id(true);
                    $_SESSION['user_id'] = (int)$user['id'];
                    $_SESSION['user'] = $user['email'];
                    $_SESSION['user_name'] = $user['name'];
                    $_SESSION['role'] = $user['role'] ?: 'user';

                    $roleDefault = ($_SESSION['role'] === 'admin') ? 'dashboard.php' : 'home.php';
                    $redirect = ($nextParam !== '' && !($nextParam === 'dashboard.php' && $_SESSION['role'] !== 'admin')) ? $nextParam : $roleDefault;
                    header('Location: ' . $redirect);
                    exit();
                } else {
                    record_failed_login($conn, $email);
                    $error = 'Invalid email or password. Please check your credentials and try again.';
                }
            } else {
                $error = 'Unable to process sign-in right now.';
            }
        }
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Sign In — glow</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
<div class="auth-page">
    <div class="auth-card">
        <div class="auth-brand">
            <img src="img/logo.png" alt="GlowCare Logo" onerror="this.style.display='none'">
            <h1>Welcome Back</h1>
            <p>Sign in to your GlowCare client or specialist portal.</p>
        </div>

        <?php if ($notice !== ''): ?>
            <div class="alert alert-success"><?php echo e($notice); ?></div>
        <?php endif; ?>

        <?php if ($error !== ''): ?>
            <div class="alert alert-error"><?php echo e($error); ?></div>
        <?php endif; ?>

        <?php if (!$has_admin): ?>
            <div class="alert alert-success">
                First-time setup: No administrator account exists yet.
                <a href="register.php?setup=admin" style="text-decoration: underline; font-weight: 600;">Create the initial Admin account</a>.
            </div>
        <?php endif; ?>

        <form method="POST" action="login.php<?php echo $nextParam !== '' ? '?next=' . urlencode($nextParam) : ''; ?>" novalidate>
            <?php echo csrf_field(); ?>

            <div class="form-group">
                <label class="form-label" for="email">Email Address</label>
                <input id="email" type="email" name="email" class="form-control" autocomplete="email" placeholder="name@domain.com" value="<?php echo e($_POST['email'] ?? ''); ?>" required>
            </div>

            <div class="form-group">
                <label class="form-label" for="login_password">Password</label>
                <div class="pw-wrap">
                    <input id="login_password" type="password" name="password" class="form-control" autocomplete="current-password" placeholder="Enter your password" style="padding-right: 64px;" required>
                    <button type="button" class="pw-toggle" data-toggle-password="login_password" aria-pressed="false">Show</button>
                </div>
            </div>

            <button type="submit" name="login" value="1" class="btn btn-primary btn-full">Sign In</button>
        </form>

        <div class="auth-footer">
            New to GlowCare? <a href="register.php">Create an account</a>
            <div style="margin-top: 8px;"><a href="index.php" style="color: var(--text-muted); font-weight: 500;">&larr; Back to Welcome</a></div>
        </div>
    </div>
</div>
<script defer src="glow-ui.js"></script>
</body>
</html>
