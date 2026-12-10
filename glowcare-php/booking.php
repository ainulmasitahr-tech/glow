<?php
require_once 'connectdb.php';
require_once 'auth.php';

$user = require_login($conn);
$uid = (int)$user['id'];

$allowed_times = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'];
$today = date('Y-m-d');
$max_date = date('Y-m-d', strtotime('+120 days'));

$services = [];
$s_res = mysqli_query($conn, 'SELECT id, service_name, duration_min, price FROM services ORDER BY id ASC');
if ($s_res) {
    while ($row = mysqli_fetch_assoc($s_res)) {
        $services[(int)$row['id']] = $row;
    }
}

$selected_service_id = isset($_REQUEST['service_id']) ? (int)$_REQUEST['service_id'] : 0;
if ($selected_service_id <= 0 && !empty($services)) {
    $selected_service_id = (int)array_key_first($services);
}

$rawDate = (string)($_REQUEST['booking_date'] ?? $today);
$selected_date = validate_future_booking_date($rawDate) ? $rawDate : $today;

$status_type = '';
$status_message = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['book_appointment'])) {
    verify_csrf();

    $service_id = (int)($_POST['service_id'] ?? 0);
    $booking_date = trim((string)($_POST['booking_date'] ?? ''));
    $booking_time = trim((string)($_POST['booking_time'] ?? ''));
    $notes = trim(mb_substr((string)($_POST['notes'] ?? ''), 0, 255));

    if (!isset($services[$service_id])) {
        $status_type = 'error';
        $status_message = 'Please select a valid treatment service.';
    } elseif (!validate_future_booking_date($booking_date)) {
        $status_type = 'error';
        $status_message = 'Please choose a valid appointment date between today and the next 120 days.';
    } elseif (!in_array($booking_time, $allowed_times, true)) {
        $status_type = 'error';
        $status_message = 'Please choose an available clinic timeslot.';
    } else {
        $dup = mysqli_prepare($conn, "SELECT id FROM appointments WHERE service_id = ? AND appointment_date = ? AND appointment_time = ? AND status <> 'Cancelled' LIMIT 1");
        mysqli_stmt_bind_param($dup, 'iss', $service_id, $booking_date, $booking_time);
        mysqli_stmt_execute($dup);
        mysqli_stmt_store_result($dup);
        $slot_taken = mysqli_stmt_num_rows($dup) > 0;
        mysqli_stmt_close($dup);

        if ($slot_taken) {
            $status_type = 'error';
            $status_message = 'That timeslot has just been reserved. Please choose another available time.';
        } else {
            $hasNotesCol = db_column_exists($conn, 'appointments', 'notes');
            if ($hasNotesCol) {
                $ins = mysqli_prepare($conn, "INSERT INTO appointments (user_id, service_id, appointment_date, appointment_time, notes, status, payment_status) VALUES (?, ?, ?, ?, ?, 'Pending', 'Unpaid')");
                mysqli_stmt_bind_param($ins, 'iisss', $uid, $service_id, $booking_date, $booking_time, $notes);
            } else {
                $ins = mysqli_prepare($conn, "INSERT INTO appointments (user_id, service_id, appointment_date, appointment_time, status, payment_status) VALUES (?, ?, ?, ?, 'Pending', 'Unpaid')");
                mysqli_stmt_bind_param($ins, 'iiss', $uid, $service_id, $booking_date, $booking_time);
            }

            if ($ins && mysqli_stmt_execute($ins)) {
                $status_type = 'success';
                $status_message = 'Appointment reserved for ' . date('d M Y', strtotime($booking_date)) . ' at ' . date('h:i A', strtotime($booking_time)) . '. Proceed to checkout to complete payment.';
            } else {
                $status_type = 'error';
                $status_message = 'Unable to save your booking right now. Please try again.';
            }
            if ($ins) mysqli_stmt_close($ins);
        }
    }
}

$taken_slots = [];
if ($selected_service_id > 0) {
    $slot_stmt = mysqli_prepare($conn, "SELECT appointment_time FROM appointments WHERE service_id = ? AND appointment_date = ? AND status <> 'Cancelled'");
    if ($slot_stmt) {
        mysqli_stmt_bind_param($slot_stmt, 'is', $selected_service_id, $selected_date);
        mysqli_stmt_execute($slot_stmt);
        $slot_res = mysqli_stmt_get_result($slot_stmt);
        while ($row = mysqli_fetch_assoc($slot_res)) {
            $taken_slots[] = substr((string)$row['appointment_time'], 0, 5);
        }
        mysqli_stmt_close($slot_stmt);
    }
}

$active_service = $services[$selected_service_id] ?? null;
$page_title = 'Schedule Appointment';
include 'header.php';
?>

<div class="page-container-narrow">
    <div class="page-intro">
        <div class="page-kicker">Private Reservation</div>
        <h1>Schedule Appointment</h1>
        <p>Select your treatment, clinic day, and preferred hour below.</p>
    </div>

    <div class="panel-card">
        <?php if ($status_message !== ''): ?>
            <div class="alert <?php echo $status_type === 'success' ? 'alert-success' : 'alert-error'; ?>">
                <?php echo e($status_message); ?>
                <?php if ($status_type === 'success'): ?>
                    <div style="margin-top: 12px; display: flex; gap: 10px; flex-wrap: wrap;">
                        <a href="checkout.php" class="btn btn-primary btn-sm">Proceed to Checkout</a>
                        <a href="account.php" class="btn btn-outline btn-sm">View My Bookings</a>
                    </div>
                <?php endif; ?>
            </div>
        <?php endif; ?>

        <?php if (!$active_service): ?>
            <div class="alert alert-error">No treatments are currently configured. Please check back soon.</div>
        <?php else: ?>
            <form method="GET" action="booking.php" style="margin-bottom: 22px;">
                <div class="form-group" style="margin-bottom: 12px;">
                    <label class="form-label" for="service_switch">Treatment Session</label>
                    <select id="service_switch" name="service_id" class="form-control" onchange="this.form.submit()">
                        <?php foreach ($services as $sid => $srv): ?>
                            <option value="<?php echo (int)$sid; ?>" <?php echo $sid === $selected_service_id ? 'selected' : ''; ?>>
                                <?php echo e($srv['service_name']); ?> (<?php echo (int)$srv['duration_min']; ?> min &mdash; RM <?php echo number_format((float)$srv['price'], 2); ?>)
                            </option>
                        <?php endforeach; ?>
                    </select>
                </div>
                <div class="form-group" style="margin-bottom: 0;">
                    <label class="form-label" for="date_check">Check Availability for Date</label>
                    <div style="display: flex; gap: 10px;">
                        <input id="date_check" type="date" name="booking_date" class="form-control" min="<?php echo e($today); ?>" max="<?php echo e($max_date); ?>" value="<?php echo e($selected_date); ?>" onchange="this.form.submit()">
                        <button type="submit" class="btn btn-outline btn-sm">Check Slots</button>
                    </div>
                </div>
            </form>

            <div class="selected-service-bar">
                <span><?php echo e($active_service['service_name']); ?></span>
                <span class="tabular-nums">RM <?php echo number_format((float)$active_service['price'], 2); ?></span>
            </div>

            <form method="POST" action="booking.php?service_id=<?php echo (int)$selected_service_id; ?>&booking_date=<?php echo e($selected_date); ?>">
                <?php echo csrf_field(); ?>
                <input type="hidden" name="service_id" value="<?php echo (int)$selected_service_id; ?>">
                <input type="hidden" name="booking_date" value="<?php echo e($selected_date); ?>">

                <label class="form-label">Select Available Time (<?php echo date('d M Y', strtotime($selected_date)); ?>)</label>
                <div class="time-slot-grid">
                    <?php foreach ($allowed_times as $idx => $t):
                        $is_taken = in_array($t, $taken_slots, true);
                    ?>
                        <div>
                            <input type="radio" id="slot_<?php echo $idx; ?>" name="booking_time" value="<?php echo e($t); ?>" class="slot-radio" <?php echo $is_taken ? 'disabled' : 'required'; ?>>
                            <label for="slot_<?php echo $idx; ?>" class="slot-label">
                                <?php echo date('h:i A', strtotime($t)); ?><?php echo $is_taken ? ' (Taken)' : ''; ?>
                            </label>
                        </div>
                    <?php endforeach; ?>
                </div>

                <div class="form-group">
                    <label class="form-label" for="booking_notes">Skin Sensitivity or Therapist Preferences (Optional)</label>
                    <input id="booking_notes" type="text" name="notes" class="form-control" maxlength="255" placeholder="e.g. Fragrance-free preference or event prep">
                </div>

                <button type="submit" name="book_appointment" value="1" class="btn btn-primary btn-full">Confirm Reservation</button>
            </form>
        <?php endif; ?>
    </div>
</div>

<?php include 'footer.php'; ?>
