<?php
require_once 'connectdb.php';
require_once 'auth.php';

if (current_user($conn)) {
    header('Location: home.php');
    exit();
}

$error = '';
$has_admin = admin_exists($conn);
$is_admin_setup = (!$has_admin && isset($_GET['setup']) && $_GET['setup'] === 'admin');

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['register'])) {
    verify_csrf();

    $nameCheck = validate_person_name((string)($_POST['name'] ?? ''));
    $emailCheck = validate_strict_email((string)($_POST['email'] ?? ''));
    $password = (string)($_POST['password'] ?? '');
    $confirm_password = (string)($_POST['confirm_password'] ?? '');
    $pwCheck = validate_strong_password($password);

    
    $requested_setup = (!$has_admin && isset($_POST['setup_admin']) && $_POST['setup_admin'] === '1');
    $assigned_role = $requested_setup ? 'admin' : 'user';

    if (!$nameCheck['valid']) {
        $error = $nameCheck['error'];
    } elseif (!$emailCheck['valid']) {
        $error = $emailCheck['error'];
    } elseif (!$pwCheck['valid']) {
        $error = $pwCheck['error'];
    } elseif ($password !== $confirm_password) {
        $error = 'Password confirmation does not match.';
    } else {
        $name = $nameCheck['normalized'];
        $email = $emailCheck['normalized'];

        $chk = mysqli_prepare($conn, 'SELECT id FROM users WHERE email = ? LIMIT 1');
        if ($chk) {
            mysqli_stmt_bind_param($chk, 's', $email);
            mysqli_stmt_execute($chk);
            mysqli_stmt_store_result($chk);
            $exists = mysqli_stmt_num_rows($chk) > 0;
            mysqli_stmt_close($chk);

            if ($exists) {
                $error = 'An account with this email address already exists.';
            } else {
                $hashed = password_hash($password, PASSWORD_DEFAULT);
                $username = strtolower(preg_replace('/[^a-zA-Z0-9._-]/', '', explode('@', $email)[0]) ?? 'member');

                $ins = mysqli_prepare($conn, 'INSERT INTO users (name, username, email, password, role) VALUES (?, ?, ?, ?, ?)');
                if ($ins) {
                    mysqli_stmt_bind_param($ins, 'sssss', $name, $username, $email, $hashed, $assigned_role);
                    if (mysqli_stmt_execute($ins)) {
                        mysqli_stmt_close($ins);
                        header('Location: login.php?registered=1');
                        exit();
                    }
                    mysqli_stmt_close($ins);
                }
                $error = 'Unable to create your account right now. Please try again.';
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
    <title><?php echo $is_admin_setup ? 'Initial Admin Setup' : 'Create Account'; ?> — glow</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
<div class="auth-page">
    <div class="auth-card">
        <div class="auth-brand">
            <img src="img/logo.png" alt="GlowCare Logo" onerror="this.style.display='none'">
            <h1><?php echo $is_admin_setup ? 'Initial Admin Setup' : 'Create Account'; ?></h1>
            <p>
                <?php echo $is_admin_setup
                    ? 'Register the primary administrator account for GlowCare.'
                    : 'Begin your personalized skincare and salon wellness journey.'; ?>
            </p>
        </div>

        <?php if ($error !== ''): ?>
            <div class="alert alert-error"><?php echo e($error); ?></div>
        <?php endif; ?>

        <form method="POST" action="register.php<?php echo $is_admin_setup ? '?setup=admin' : ''; ?>" novalidate>
            <?php echo csrf_field(); ?>
            <?php if ($is_admin_setup): ?>
                <input type="hidden" name="setup_admin" value="1">
            <?php endif; ?>

            <div class="form-group">
                <label class="form-label" for="name">Full Name</label>
                <input id="name" type="text" name="name" class="form-control" autocomplete="name" placeholder="e.g. Aisha Maisarah" value="<?php echo e($_POST['name'] ?? ''); ?>" required>
            </div>

            <div class="form-group">
                <label class="form-label" for="email">Email Address</label>
                <input id="email" type="email" name="email" class="form-control" autocomplete="email" placeholder="name@domain.com" value="<?php echo e($_POST['email'] ?? ''); ?>" required>
            </div>

            <div class="form-group">
                <label class="form-label" for="password">Strong Password</label>
                <div class="pw-wrap">
                    <input id="password" type="password" name="password" class="form-control" autocomplete="new-password" placeholder="Min. 8 chars, upper, lower &amp; number" style="padding-right: 64px;" required>
                    <button type="button" class="pw-toggle" data-toggle-password="password" aria-pressed="false">Show</button>
                </div>
                <div class="pw-strength-track" aria-hidden="true">
                    <div id="pw-strength-bar" class="pw-strength-bar" data-score="0"></div>
                </div>
                <ul id="pw-checklist" class="pw-checklist">
                    <li data-rule="len">8+ characters</li>
                    <li data-rule="upper">1 uppercase letter</li>
                    <li data-rule="lower">1 lowercase letter</li>
                    <li data-rule="digit">1 number</li>
                </ul>
            </div>

            <div class="form-group">
                <label class="form-label" for="confirm_password">Confirm Password</label>
                <div class="pw-wrap">
                    <input id="confirm_password" type="password" name="confirm_password" class="form-control" autocomplete="new-password" placeholder="Re-enter your password" style="padding-right: 64px;" required>
                    <button type="button" class="pw-toggle" data-toggle-password="confirm_password" aria-pressed="false">Show</button>
                </div>
            </div>

            <button type="submit" name="register" value="1" class="btn btn-primary btn-full">
                <?php echo $is_admin_setup ? 'Create Admin Account' : 'Register Account'; ?>
            </button>
        </form>

        <div class="auth-footer">
            Already registered? <a href="login.php">Sign in</a>
            <div style="margin-top: 8px;"><a href="index.php" style="color: var(--text-muted); font-weight: 500;">&larr; Back to Welcome</a></div>
        </div>
    </div>
</div>
<script defer src="glow-ui.js"></script>
</body>
</html>
