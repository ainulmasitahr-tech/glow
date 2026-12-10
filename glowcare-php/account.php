<?php
require_once 'connectdb.php';
require_once 'auth.php';

$user = require_login($conn);
$uid = (int)$user['id'];

$notice = '';
$error = '';

if (isset($_GET['payment']) && $_GET['payment'] === 'success') {
    $notice = 'Payment authorized successfully. Your order and reservations are confirmed.';
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();

    if (isset($_POST['cancel_appointment'])) {
        $appt_id = (int)($_POST['appointment_id'] ?? 0);
        if ($appt_id > 0) {
            $c_stmt = mysqli_prepare($conn, "UPDATE appointments SET status = 'Cancelled' WHERE id = ? AND user_id = ? AND status = 'Pending' AND payment_status = 'Unpaid'");
            if ($c_stmt) {
                mysqli_stmt_bind_param($c_stmt, 'ii', $appt_id, $uid);
                mysqli_stmt_execute($c_stmt);
                if (mysqli_stmt_affected_rows($c_stmt) > 0) {
                    $notice = 'Appointment cancelled successfully.';
                } else {
                    $error = 'Only pending, unpaid appointments can be cancelled here.';
                }
                mysqli_stmt_close($c_stmt);
            }
        }
    }

    if (isset($_POST['update_password'])) {
        $current_pw = (string)($_POST['current_password'] ?? '');
        $new_pw = (string)($_POST['new_password'] ?? '');
        $confirm_pw = (string)($_POST['confirm_password'] ?? '');
        $pwCheck = validate_strong_password($new_pw);

        if (!$pwCheck['valid']) {
            $error = $pwCheck['error'];
        } elseif ($new_pw !== $confirm_pw) {
            $error = 'New password confirmation does not match.';
        } else {
            $pw_stmt = mysqli_prepare($conn, 'SELECT password FROM users WHERE id = ? LIMIT 1');
            mysqli_stmt_bind_param($pw_stmt, 'i', $uid);
            mysqli_stmt_execute($pw_stmt);
            $pw_res = mysqli_stmt_get_result($pw_stmt);
            $pw_row = $pw_res ? mysqli_fetch_assoc($pw_res) : null;
            mysqli_stmt_close($pw_stmt);

            if ($pw_row && password_verify($current_pw, (string)$pw_row['password'])) {
                $new_hash = password_hash($new_pw, PASSWORD_DEFAULT);
                $up_pw = mysqli_prepare($conn, 'UPDATE users SET password = ? WHERE id = ?');
                mysqli_stmt_bind_param($up_pw, 'si', $new_hash, $uid);
                mysqli_stmt_execute($up_pw);
                mysqli_stmt_close($up_pw);
                $notice = 'Your password has been updated securely.';
            } else {
                $error = 'Current password is incorrect.';
            }
        }
    }
}

$purchases = [];
$o_stmt = mysqli_prepare($conn, 'SELECT id, total_amount, status, created_at FROM orders WHERE user_id = ? ORDER BY id DESC');
if ($o_stmt) {
    mysqli_stmt_bind_param($o_stmt, 'i', $uid);
    mysqli_stmt_execute($o_stmt);
    $o_res = mysqli_stmt_get_result($o_stmt);
    while ($row = mysqli_fetch_assoc($o_res)) {
        $purchases[] = $row;
    }
    mysqli_stmt_close($o_stmt);
}

$bookings = [];
$b_stmt = mysqli_prepare(
    $conn,
    'SELECT a.id, a.appointment_date, a.appointment_time, a.status, a.payment_status, s.service_name, s.price
     FROM appointments a
     JOIN services s ON a.service_id = s.id
     WHERE a.user_id = ?
     ORDER BY a.id DESC'
);
if ($b_stmt) {
    mysqli_stmt_bind_param($b_stmt, 'i', $uid);
    mysqli_stmt_execute($b_stmt);
    $b_res = mysqli_stmt_get_result($b_stmt);
    while ($row = mysqli_fetch_assoc($b_res)) {
        $bookings[] = $row;
    }
    mysqli_stmt_close($b_stmt);
}

$page_title = 'My Account';
include 'header.php';
?>

<div class="page-container-narrow">
    <?php if ($notice !== ''): ?>
        <div class="alert alert-success"><?php echo e($notice); ?></div>
    <?php endif; ?>
    <?php if ($error !== ''): ?>
        <div class="alert alert-error"><?php echo e($error); ?></div>
    <?php endif; ?>

    <section class="profile-banner">
        <div class="profile-identity">
            <div class="profile-avatar-lg"><?php echo e(strtoupper(substr((string)$user['name'], 0, 1))); ?></div>
            <div>
                <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 2px;">
                    <img src="icon/personalinfo.svg" alt="" style="width: 15px; height: 15px; opacity: 0.7;" onerror="this.style.display='none'">
                    <span style="font-size: 12px; color: var(--accent-teal); font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em;">
                        <?php echo e($user['role'] === 'admin' ? 'Administrator Account' : 'Client Account'); ?>
                    </span>
                </div>
                <h1 style="font-size: 26px;"><?php echo e($user['name']); ?></h1>
                <p style="font-size: 14px; color: var(--text-secondary);"><?php echo e($user['email']); ?></p>
            </div>
        </div>

        <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
            <?php if ($user['role'] === 'admin'): ?>
                <a href="dashboard.php" class="btn btn-rose btn-sm">Open Admin Console</a>
            <?php endif; ?>
            <a href="logout.php" class="btn btn-outline btn-sm">
                <img src="icon/logout.svg" alt="" class="nav-icon" onerror="this.style.display='none'">
                <span>Sign Out</span>
            </a>
        </div>
    </section>

    <section class="panel-card" style="margin-bottom: 28px;">
        <h2 style="font-size: 22px; margin-bottom: 14px;">Booking History</h2>
        <?php if (empty($bookings)): ?>
            <p style="color: var(--text-secondary); font-size: 14px;">You have not scheduled any appointments yet.</p>
        <?php else: ?>
            <div class="data-table-wrap">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Treatment</th>
                            <th>Date &amp; Time</th>
                            <th>Payment</th>
                            <th>Status</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php foreach ($bookings as $bk): ?>
                            <tr>
                                <td><strong><?php echo e($bk['service_name']); ?></strong></td>
                                <td class="tabular-nums">
                                    <?php echo e(date('d M Y', strtotime($bk['appointment_date']))); ?> &middot; <?php echo e(date('h:i A', strtotime($bk['appointment_time']))); ?>
                                </td>
                                <td>
                                    <span class="status-text <?php echo $bk['payment_status'] === 'Paid' ? 'status-paid' : 'status-unpaid'; ?>">
                                        <?php echo e($bk['payment_status']); ?>
                                    </span>
                                </td>
                                <td>
                                    <span class="status-text status-<?php echo e(strtolower($bk['status'])); ?>">
                                        <?php echo e($bk['status']); ?>
                                    </span>
                                </td>
                                <td>
                                    <?php if ($bk['status'] === 'Pending' && $bk['payment_status'] === 'Unpaid'): ?>
                                        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                                            <a href="checkout.php" class="btn btn-primary btn-sm">Pay</a>
                                            <form method="POST" action="account.php" data-confirm="Cancel your pending reservation for <?php echo e($bk['service_name']); ?>?" style="display:inline;">
                                                <?php echo csrf_field(); ?>
                                                <input type="hidden" name="appointment_id" value="<?php echo (int)$bk['id']; ?>">
                                                <button type="submit" name="cancel_appointment" value="1" class="btn btn-danger-outline btn-sm">Cancel</button>
                                            </form>
                                        </div>
                                    <?php else: ?>
                                        <span style="color: var(--text-muted); font-size: 13px;">&mdash;</span>
                                    <?php endif; ?>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                    </tbody>
                </table>
            </div>
        <?php endif; ?>
    </section>

    <section class="panel-card" style="margin-bottom: 28px;">
        <h2 style="font-size: 22px; margin-bottom: 14px;">Purchase History</h2>
        <?php if (empty($purchases)): ?>
            <p style="color: var(--text-secondary); font-size: 14px;">No completed orders recorded yet.</p>
        <?php else: ?>
            <div class="data-table-wrap">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Order ID</th>
                            <th>Date</th>
                            <th>Amount</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php foreach ($purchases as $ord): ?>
                            <tr>
                                <td class="tabular-nums"><strong>#OR-<?php echo (int)$ord['id']; ?></strong></td>
                                <td class="tabular-nums"><?php echo e(date('d M Y', strtotime($ord['created_at']))); ?></td>
                                <td class="tabular-nums">RM <?php echo number_format((float)$ord['total_amount'], 2); ?></td>
                                <td>
                                    <span class="status-text status-<?php echo e(strtolower($ord['status'])); ?>">
                                        <?php echo e($ord['status']); ?>
                                    </span>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                    </tbody>
                </table>
            </div>
        <?php endif; ?>
    </section>

    <section class="panel-card">
        <h2 style="font-size: 22px; margin-bottom: 16px;">Account Security</h2>
        <form method="POST" action="account.php" style="max-width: 440px;">
            <?php echo csrf_field(); ?>
            <div class="form-group">
                <label class="form-label" for="current_password">Current Password</label>
                <div class="pw-wrap">
                    <input id="current_password" type="password" name="current_password" class="form-control" style="padding-right: 64px;" required>
                    <button type="button" class="pw-toggle" data-toggle-password="current_password" aria-pressed="false">Show</button>
                </div>
            </div>
            <div class="form-group">
                <label class="form-label" for="password">New Strong Password</label>
                <div class="pw-wrap">
                    <input id="password" type="password" name="new_password" class="form-control" style="padding-right: 64px;" required>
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
                <label class="form-label" for="confirm_password">Confirm New Password</label>
                <input id="confirm_password" type="password" name="confirm_password" class="form-control" required>
            </div>
            <button type="submit" name="update_password" value="1" class="btn btn-outline">Update Password</button>
        </form>
    </section>
</div>

<?php include 'footer.php'; ?>
