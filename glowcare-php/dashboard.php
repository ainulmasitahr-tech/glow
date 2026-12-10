<?php
require_once 'connectdb.php';
require_once 'auth.php';

$admin = require_admin($conn);
$admin_id = (int)$admin['id'];

$allowed_tabs = ['appointments', 'orders', 'services', 'products', 'skin_logs', 'users'];
$active_tab = isset($_GET['tab']) && in_array($_GET['tab'], $allowed_tabs, true) ? $_GET['tab'] : 'appointments';

$notice = '';
$error = '';

$hasExtSrv = db_column_exists($conn, 'services', 'category');
$hasExtProd = db_column_exists($conn, 'products', 'category');
$hasExtLogs = db_column_exists($conn, 'skin_logs', 'treatment_name');

function save_validated_photo(array $fileInput): array {
    if (empty($fileInput['name']) || ($fileInput['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
        return ['ok' => true, 'filename' => '', 'error' => ''];
    }
    if (($fileInput['error'] ?? UPLOAD_ERR_OK) !== UPLOAD_ERR_OK) {
        return ['ok' => false, 'filename' => '', 'error' => 'File upload failed.'];
    }
    if ((int)($fileInput['size'] ?? 0) > 3 * 1024 * 1024) {
        return ['ok' => false, 'filename' => '', 'error' => 'Uploaded photo must be smaller than 3 MB.'];
    }
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($fileInput['tmp_name']);
    $mime_map = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    if (!isset($mime_map[$mime])) {
        return ['ok' => false, 'filename' => '', 'error' => 'Only JPG, PNG, and WebP images are permitted.'];
    }
    $upload_dir = __DIR__ . '/uploads';
    if (!is_dir($upload_dir)) {
        mkdir($upload_dir, 0755, true);
    }
    $saved_filename = bin2hex(random_bytes(12)) . '.' . $mime_map[$mime];
    if (!move_uploaded_file($fileInput['tmp_name'], $upload_dir . '/' . $saved_filename)) {
        return ['ok' => false, 'filename' => '', 'error' => 'Could not save uploaded photo.'];
    }
    return ['ok' => true, 'filename' => $saved_filename, 'error' => ''];
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();

    if (isset($_POST['update_appointment_status'])) {
        $appt_id = (int)($_POST['appointment_id'] ?? 0);
        $new_status = (string)($_POST['status'] ?? '');
        $valid_statuses = ['Pending', 'Confirmed', 'Completed', 'Cancelled'];
        if ($appt_id > 0 && in_array($new_status, $valid_statuses, true)) {
            $stmt = mysqli_prepare($conn, 'UPDATE appointments SET status = ? WHERE id = ?');
            mysqli_stmt_bind_param($stmt, 'si', $new_status, $appt_id);
            mysqli_stmt_execute($stmt);
            mysqli_stmt_close($stmt);
            $notice = 'Appointment status updated.';
        }
        $active_tab = 'appointments';
    }

    if (isset($_POST['update_order_status'])) {
        $order_id = (int)($_POST['order_id'] ?? 0);
        $new_status = (string)($_POST['status'] ?? '');
        $valid_statuses = ['Paid', 'Processing', 'Completed', 'Refunded'];
        if ($order_id > 0 && in_array($new_status, $valid_statuses, true)) {
            $stmt = mysqli_prepare($conn, 'UPDATE orders SET status = ? WHERE id = ?');
            mysqli_stmt_bind_param($stmt, 'si', $new_status, $order_id);
            mysqli_stmt_execute($stmt);
            mysqli_stmt_close($stmt);
            $notice = 'Order status updated.';
        }
        $active_tab = 'orders';
    }

    if (isset($_POST['add_service'])) {
        $sname = trim((string)($_POST['service_name'] ?? ''));
        $scat = trim((string)($_POST['category'] ?? 'Facial Therapeutics'));
        $sdesc = trim((string)($_POST['description'] ?? ''));
        $sben = trim((string)($_POST['benefits'] ?? ''));
        $sdur = max(15, (int)($_POST['duration_min'] ?? 60));
        $sprice = max(0.0, (float)($_POST['price'] ?? 0));
        $simg = safe_asset_name($_POST['image_url'] ?? 'glow-facial.jpg', [], 'glow-facial.jpg');

        if ($sname !== '' && $sprice > 0) {
            if ($hasExtSrv) {
                $stmt = mysqli_prepare($conn, 'INSERT INTO services (service_name, category, description, benefits, duration_min, price, image_url) VALUES (?, ?, ?, ?, ?, ?, ?)');
                mysqli_stmt_bind_param($stmt, 'ssssids', $sname, $scat, $sdesc, $sben, $sdur, $sprice, $simg);
            } else {
                $stmt = mysqli_prepare($conn, 'INSERT INTO services (service_name, description, duration_min, price, image_url) VALUES (?, ?, ?, ?, ?)');
                mysqli_stmt_bind_param($stmt, 'ssids', $sname, $sdesc, $sdur, $sprice, $simg);
            }
            mysqli_stmt_execute($stmt);
            mysqli_stmt_close($stmt);
            $notice = 'New service added to catalog.';
        } else {
            $error = 'Please provide a valid service name and price.';
        }
        $active_tab = 'services';
    }

    if (isset($_POST['delete_service'])) {
        $sid = (int)($_POST['service_id'] ?? 0);
        if ($sid > 0) {
            $stmt = mysqli_prepare($conn, 'DELETE FROM services WHERE id = ?');
            mysqli_stmt_bind_param($stmt, 'i', $sid);
            mysqli_stmt_execute($stmt);
            mysqli_stmt_close($stmt);
            $notice = 'Service removed.';
        }
        $active_tab = 'services';
    }

    if (isset($_POST['add_product'])) {
        $pname = trim((string)($_POST['product_name'] ?? ''));
        $pcat = trim((string)($_POST['category'] ?? 'Serums & Elixirs'));
        $pdesc = trim((string)($_POST['description'] ?? ''));
        $pben = trim((string)($_POST['benefits'] ?? ''));
        $pprice = max(0.0, (float)($_POST['price'] ?? 0));
        $pstock = max(0, (int)($_POST['stock'] ?? 0));
        $pimg = safe_asset_name($_POST['image_url'] ?? 'cleanser.png', [], 'cleanser.png');

        if ($pname !== '' && $pprice > 0) {
            if ($hasExtProd) {
                $stmt = mysqli_prepare($conn, 'INSERT INTO products (product_name, category, description, benefits, price, stock, image_url) VALUES (?, ?, ?, ?, ?, ?, ?)');
                mysqli_stmt_bind_param($stmt, 'ssssdis', $pname, $pcat, $pdesc, $pben, $pprice, $pstock, $pimg);
            } else {
                $stmt = mysqli_prepare($conn, 'INSERT INTO products (product_name, description, price, stock, image_url) VALUES (?, ?, ?, ?, ?)');
                mysqli_stmt_bind_param($stmt, 'ssdis', $pname, $pdesc, $pprice, $pstock, $pimg);
            }
            mysqli_stmt_execute($stmt);
            mysqli_stmt_close($stmt);
            $notice = 'Product added to inventory.';
        } else {
            $error = 'Please provide a valid product name and price.';
        }
        $active_tab = 'products';
    }

    if (isset($_POST['update_product_stock'])) {
        $pid = (int)($_POST['product_id'] ?? 0);
        $pstock = max(0, (int)($_POST['stock'] ?? 0));
        $pprice = max(0.01, (float)($_POST['price'] ?? 0));
        if ($pid > 0) {
            $stmt = mysqli_prepare($conn, 'UPDATE products SET stock = ?, price = ? WHERE id = ?');
            mysqli_stmt_bind_param($stmt, 'idi', $pstock, $pprice, $pid);
            mysqli_stmt_execute($stmt);
            mysqli_stmt_close($stmt);
            $notice = 'Product pricing and stock updated.';
        }
        $active_tab = 'products';
    }

    if (isset($_POST['delete_product'])) {
        $pid = (int)($_POST['product_id'] ?? 0);
        if ($pid > 0) {
            $stmt = mysqli_prepare($conn, 'DELETE FROM products WHERE id = ?');
            mysqli_stmt_bind_param($stmt, 'i', $pid);
            mysqli_stmt_execute($stmt);
            mysqli_stmt_close($stmt);
            $notice = 'Product removed.';
        }
        $active_tab = 'products';
    }

    if (isset($_POST['add_skin_log'])) {
        $target_uid = (int)($_POST['user_id'] ?? 0);
        $log_date = trim((string)($_POST['log_date'] ?? date('Y-m-d')));
        $treatment_name = trim((string)($_POST['treatment_name'] ?? 'Clinical Skin Check-In'));
        $notes = trim((string)($_POST['notes'] ?? ''));
        $recommendations = trim((string)($_POST['recommendations'] ?? ''));
        $followup = trim((string)($_POST['followup_date'] ?? ''));
        $followup_val = preg_match('/^\d{4}-\d{2}-\d{2}$/', $followup) ? $followup : null;

        if ($target_uid <= 0 || $notes === '' || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $log_date)) {
            $error = 'Please select a client, valid assessment date, and clinical notes.';
        } else {
            $afterRes = save_validated_photo($_FILES['progress_photo'] ?? []);
            $beforeRes = save_validated_photo($_FILES['before_photo'] ?? []);
            if (!$afterRes['ok']) {
                $error = $afterRes['error'];
            } elseif (!$beforeRes['ok']) {
                $error = $beforeRes['error'];
            } else {
                $afterFile = $afterRes['filename'];
                $beforeFile = $beforeRes['filename'];
                if ($hasExtLogs) {
                    $stmt = mysqli_prepare($conn, 'INSERT INTO skin_logs (user_id, log_date, treatment_name, notes, recommendations, image_path, before_image_path, followup_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
                    mysqli_stmt_bind_param($stmt, 'isssssss', $target_uid, $log_date, $treatment_name, $notes, $recommendations, $afterFile, $beforeFile, $followup_val);
                } else {
                    $stmt = mysqli_prepare($conn, 'INSERT INTO skin_logs (user_id, log_date, notes, image_path) VALUES (?, ?, ?, ?)');
                    mysqli_stmt_bind_param($stmt, 'isss', $target_uid, $log_date, $notes, $afterFile);
                }
                mysqli_stmt_execute($stmt);
                mysqli_stmt_close($stmt);
                $notice = 'Skin progress entry recorded for client.';
            }
        }
        $active_tab = 'skin_logs';
    }

    if (isset($_POST['delete_skin_log'])) {
        $lid = (int)($_POST['log_id'] ?? 0);
        if ($lid > 0) {
            $stmt = mysqli_prepare($conn, 'DELETE FROM skin_logs WHERE id = ?');
            mysqli_stmt_bind_param($stmt, 'i', $lid);
            mysqli_stmt_execute($stmt);
            mysqli_stmt_close($stmt);
            $notice = 'Skin progress entry deleted.';
        }
        $active_tab = 'skin_logs';
    }

    if (isset($_POST['update_user_role'])) {
        $target_uid = (int)($_POST['user_id'] ?? 0);
        $new_role = ($_POST['role'] ?? 'user') === 'admin' ? 'admin' : 'user';
        if ($target_uid === $admin_id) {
            $error = 'You cannot change your own administrator role.';
        } elseif ($target_uid > 0) {
            $stmt = mysqli_prepare($conn, 'UPDATE users SET role = ? WHERE id = ?');
            mysqli_stmt_bind_param($stmt, 'si', $new_role, $target_uid);
            mysqli_stmt_execute($stmt);
            mysqli_stmt_close($stmt);
            $notice = 'User role updated.';
        }
        $active_tab = 'users';
    }
}

$rev_row = mysqli_fetch_assoc(mysqli_query($conn, "SELECT COALESCE(SUM(total_amount), 0) AS total FROM orders WHERE status <> 'Refunded'"));
$appt_row = mysqli_fetch_assoc(mysqli_query($conn, "SELECT COUNT(*) AS cnt FROM appointments WHERE status <> 'Cancelled'"));
$ord_row = mysqli_fetch_assoc(mysqli_query($conn, "SELECT COUNT(*) AS cnt FROM orders"));
$cli_row = mysqli_fetch_assoc(mysqli_query($conn, "SELECT COUNT(*) AS cnt FROM users WHERE role = 'user'"));

$appointments = [];
$a_res = mysqli_query($conn, 'SELECT a.id, a.appointment_date, a.appointment_time, a.status, a.payment_status, u.name AS client_name, u.email AS client_email, s.service_name, s.price FROM appointments a LEFT JOIN users u ON a.user_id = u.id LEFT JOIN services s ON a.service_id = s.id ORDER BY a.id DESC');
if ($a_res) {
    while ($r = mysqli_fetch_assoc($a_res)) $appointments[] = $r;
}

$orders = [];
$o_res = mysqli_query($conn, 'SELECT o.id, o.total_amount, o.status, o.created_at, u.name AS client_name, u.email AS client_email FROM orders o LEFT JOIN users u ON o.user_id = u.id ORDER BY o.id DESC');
if ($o_res) {
    while ($r = mysqli_fetch_assoc($o_res)) $orders[] = $r;
}

$services = [];
$s_res = mysqli_query($conn, 'SELECT * FROM services ORDER BY id ASC');
if ($s_res) {
    while ($r = mysqli_fetch_assoc($s_res)) $services[] = $r;
}

$products = [];
$p_res = mysqli_query($conn, 'SELECT * FROM products ORDER BY id ASC');
if ($p_res) {
    while ($r = mysqli_fetch_assoc($p_res)) $products[] = $r;
}

$users = [];
$u_res = mysqli_query($conn, 'SELECT id, name, email, role, created_at FROM users ORDER BY id ASC');
if ($u_res) {
    while ($r = mysqli_fetch_assoc($u_res)) $users[] = $r;
}

$skin_logs = [];
$l_res = mysqli_query($conn, 'SELECT l.*, u.name AS client_name, u.email AS client_email FROM skin_logs l LEFT JOIN users u ON l.user_id = u.id ORDER BY l.log_date DESC, l.id DESC');
if ($l_res) {
    while ($r = mysqli_fetch_assoc($l_res)) $skin_logs[] = $r;
}

$page_title = 'Admin Console';
include 'header.php';
?>

<div class="page-container">
    <div style="display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px; margin-bottom: 28px;">
        <div>
            <div class="page-kicker">Administrator Portal</div>
            <h1 style="font-size: 32px;">Clinic Management Console</h1>
            <p style="color: var(--text-secondary);">Signed in as <?php echo e($admin['name']); ?> (<?php echo e($admin['email']); ?>)</p>
        </div>
        <a href="home.php" class="btn btn-outline btn-sm">Preview Client View</a>
    </div>

    <?php if ($notice !== ''): ?>
        <div class="alert alert-success"><?php echo e($notice); ?></div>
    <?php endif; ?>
    <?php if ($error !== ''): ?>
        <div class="alert alert-error"><?php echo e($error); ?></div>
    <?php endif; ?>

    <section class="kpi-grid">
        <div class="kpi-card">
            <div class="kpi-label">Total Revenue</div>
            <div class="kpi-value">RM <?php echo number_format((float)($rev_row['total'] ?? 0), 2); ?></div>
        </div>
        <div class="kpi-card">
            <div class="kpi-label">Active Appointments</div>
            <div class="kpi-value"><?php echo (int)($appt_row['cnt'] ?? 0); ?></div>
        </div>
        <div class="kpi-card">
            <div class="kpi-label">Total Orders</div>
            <div class="kpi-value"><?php echo (int)($ord_row['cnt'] ?? 0); ?></div>
        </div>
        <div class="kpi-card">
            <div class="kpi-label">Registered Clients</div>
            <div class="kpi-value"><?php echo (int)($cli_row['cnt'] ?? 0); ?></div>
        </div>
    </section>

    <nav class="admin-tabs" aria-label="Admin Sections">
        <a href="dashboard.php?tab=appointments" class="admin-tab <?php echo $active_tab === 'appointments' ? 'active' : ''; ?>">Appointments</a>
        <a href="dashboard.php?tab=orders" class="admin-tab <?php echo $active_tab === 'orders' ? 'active' : ''; ?>">Orders</a>
        <a href="dashboard.php?tab=services" class="admin-tab <?php echo $active_tab === 'services' ? 'active' : ''; ?>">Treatments</a>
        <a href="dashboard.php?tab=products" class="admin-tab <?php echo $active_tab === 'products' ? 'active' : ''; ?>">Products</a>
        <a href="dashboard.php?tab=skin_logs" class="admin-tab <?php echo $active_tab === 'skin_logs' ? 'active' : ''; ?>">Skin Journal Logs</a>
        <a href="dashboard.php?tab=users" class="admin-tab <?php echo $active_tab === 'users' ? 'active' : ''; ?>">Users &amp; Roles</a>
    </nav>

    <?php if ($active_tab === 'appointments'): ?>
        <section class="panel-card">
            <h2 style="font-size: 22px; margin-bottom: 14px;">Client Appointments</h2>
            <div class="data-table-wrap">
                <table class="data-table">
                    <thead>
                        <tr><th>ID</th><th>Client</th><th>Treatment</th><th>Schedule</th><th>Payment</th><th>Status</th></tr>
                    </thead>
                    <tbody>
                        <?php foreach ($appointments as $a): ?>
                            <tr>
                                <td class="tabular-nums">#AP-<?php echo (int)$a['id']; ?></td>
                                <td>
                                    <strong><?php echo e($a['client_name'] ?: 'Guest'); ?></strong>
                                    <div style="font-size: 12px; color: var(--text-muted);"><?php echo e($a['client_email']); ?></div>
                                </td>
                                <td><?php echo e($a['service_name']); ?></td>
                                <td class="tabular-nums"><?php echo e($a['appointment_date']); ?> &middot; <?php echo e(date('h:i A', strtotime($a['appointment_time']))); ?></td>
                                <td><span class="status-text <?php echo $a['payment_status'] === 'Paid' ? 'status-paid' : 'status-unpaid'; ?>"><?php echo e($a['payment_status']); ?></span></td>
                                <td>
                                    <form method="POST" action="dashboard.php?tab=appointments" style="display: flex; gap: 6px; align-items: center;">
                                        <?php echo csrf_field(); ?>
                                        <input type="hidden" name="appointment_id" value="<?php echo (int)$a['id']; ?>">
                                        <select name="status" class="form-control" style="padding: 6px 8px; width: auto;">
                                            <?php foreach (['Pending', 'Confirmed', 'Completed', 'Cancelled'] as $st): ?>
                                                <option value="<?php echo e($st); ?>" <?php echo $a['status'] === $st ? 'selected' : ''; ?>><?php echo e($st); ?></option>
                                            <?php endforeach; ?>
                                        </select>
                                        <button type="submit" name="update_appointment_status" value="1" class="btn btn-outline btn-sm">Save</button>
                                    </form>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                    </tbody>
                </table>
            </div>
        </section>

    <?php elseif ($active_tab === 'orders'): ?>
        <section class="panel-card">
            <h2 style="font-size: 22px; margin-bottom: 14px;">Customer Orders</h2>
            <div class="data-table-wrap">
                <table class="data-table">
                    <thead>
                        <tr><th>Order ID</th><th>Client</th><th>Date</th><th>Amount</th><th>Status</th></tr>
                    </thead>
                    <tbody>
                        <?php foreach ($orders as $o): ?>
                            <tr>
                                <td class="tabular-nums"><strong>#OR-<?php echo (int)$o['id']; ?></strong></td>
                                <td>
                                    <strong><?php echo e($o['client_name']); ?></strong>
                                    <div style="font-size: 12px; color: var(--text-muted);"><?php echo e($o['client_email']); ?></div>
                                </td>
                                <td class="tabular-nums"><?php echo e(date('d M Y', strtotime($o['created_at']))); ?></td>
                                <td class="tabular-nums">RM <?php echo number_format((float)$o['total_amount'], 2); ?></td>
                                <td>
                                    <form method="POST" action="dashboard.php?tab=orders" style="display: flex; gap: 6px; align-items: center;">
                                        <?php echo csrf_field(); ?>
                                        <input type="hidden" name="order_id" value="<?php echo (int)$o['id']; ?>">
                                        <select name="status" class="form-control" style="padding: 6px 8px; width: auto;">
                                            <?php foreach (['Paid', 'Processing', 'Completed', 'Refunded'] as $st): ?>
                                                <option value="<?php echo e($st); ?>" <?php echo $o['status'] === $st ? 'selected' : ''; ?>><?php echo e($st); ?></option>
                                            <?php endforeach; ?>
                                        </select>
                                        <button type="submit" name="update_order_status" value="1" class="btn btn-outline btn-sm">Save</button>
                                    </form>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                    </tbody>
                </table>
            </div>
        </section>

    <?php elseif ($active_tab === 'services'): ?>
        <section class="panel-card" style="margin-bottom: 24px;">
            <h2 style="font-size: 22px; margin-bottom: 16px;">Add New Treatment Service</h2>
            <form method="POST" action="dashboard.php?tab=services" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 14px;">
                <?php echo csrf_field(); ?>
                <div>
                    <label class="form-label">Service Name</label>
                    <input type="text" name="service_name" class="form-control" placeholder="e.g. Oxygen Hydro Facial" required>
                </div>
                <div>
                    <label class="form-label">Category</label>
                    <input type="text" name="category" class="form-control" value="Facial Therapeutics">
                </div>
                <div>
                    <label class="form-label">Duration (Min)</label>
                    <input type="number" name="duration_min" class="form-control" value="60" min="15" required>
                </div>
                <div>
                    <label class="form-label">Price (RM)</label>
                    <input type="number" step="0.01" name="price" class="form-control" placeholder="180.00" required>
                </div>
                <div>
                    <label class="form-label">Image File (in img/)</label>
                    <select name="image_url" class="form-control">
                        <option value="glow-facial.jpg">glow-facial.jpg</option>
                        <option value="lift-define.jpg">lift-define.jpg</option>
                        <option value="reset-ritual.jpg">reset-ritual.jpg</option>
                        <option value="skin-ritual.jpg">skin-ritual.jpg</option>
                        <option value="facial.png">facial.png</option>
                        <option value="antiaging.png">antiaging.png</option>
                        <option value="hairspa.png">hairspa.png</option>
                        <option value="bridalmakeup.png">bridalmakeup.png</option>
                    </select>
                </div>
                <div style="grid-column: 1 / -1;">
                    <label class="form-label">Description</label>
                    <input type="text" name="description" class="form-control" placeholder="Concise clinical treatment overview">
                </div>
                <div style="grid-column: 1 / -1;">
                    <label class="form-label">Key Benefits (separate items with | )</label>
                    <input type="text" name="benefits" class="form-control" placeholder="Deep pore clarity|Barrier hydration|Zero downtime">
                </div>
                <div style="grid-column: 1 / -1;">
                    <button type="submit" name="add_service" value="1" class="btn btn-primary">Add Treatment</button>
                </div>
            </form>
        </section>

        <section class="panel-card">
            <h2 style="font-size: 22px; margin-bottom: 14px;">Current Treatments</h2>
            <div class="data-table-wrap">
                <table class="data-table">
                    <thead>
                        <tr><th>Treatment</th><th>Duration</th><th>Price</th><th>Image</th><th>Action</th></tr>
                    </thead>
                    <tbody>
                        <?php foreach ($services as $s): ?>
                            <tr>
                                <td><strong><?php echo e($s['service_name']); ?></strong></td>
                                <td class="tabular-nums"><?php echo (int)$s['duration_min']; ?> min</td>
                                <td class="tabular-nums">RM <?php echo number_format((float)$s['price'], 2); ?></td>
                                <td><?php echo e($s['image_url']); ?></td>
                                <td>
                                    <form method="POST" action="dashboard.php?tab=services" data-confirm="Remove <?php echo e($s['service_name']); ?> from treatment catalog?" style="display:inline;">
                                        <?php echo csrf_field(); ?>
                                        <input type="hidden" name="service_id" value="<?php echo (int)$s['id']; ?>">
                                        <button type="submit" name="delete_service" value="1" class="btn btn-danger-outline btn-sm">Delete</button>
                                    </form>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                    </tbody>
                </table>
            </div>
        </section>

    <?php elseif ($active_tab === 'products'): ?>
        <section class="panel-card" style="margin-bottom: 24px;">
            <h2 style="font-size: 22px; margin-bottom: 16px;">Add New Product</h2>
            <form method="POST" action="dashboard.php?tab=products" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 14px;">
                <?php echo csrf_field(); ?>
                <div>
                    <label class="form-label">Product Name</label>
                    <input type="text" name="product_name" class="form-control" placeholder="e.g. Barrier Recovery Cream" required>
                </div>
                <div>
                    <label class="form-label">Category</label>
                    <input type="text" name="category" class="form-control" value="Serums &amp; Elixirs">
                </div>
                <div>
                    <label class="form-label">Price (RM)</label>
                    <input type="number" step="0.01" name="price" class="form-control" placeholder="85.00" required>
                </div>
                <div>
                    <label class="form-label">Initial Stock</label>
                    <input type="number" name="stock" class="form-control" value="25" min="0" required>
                </div>
                <div>
                    <label class="form-label">Image File (in img/)</label>
                    <select name="image_url" class="form-control">
                        <option value="cleanser.png">cleanser.png</option>
                        <option value="vitcserum.png">vitcserum.png</option>
                        <option value="barrier-cream.jpg">barrier-cream.jpg</option>
                        <option value="botanical-mist.jpg">botanical-mist.jpg</option>
                        <option value="eye-elixir.jpg">eye-elixir.jpg</option>
                        <option value="pastel-collection.jpg">pastel-collection.jpg</option>
                        <option value="clinic-portrait.jpg">clinic-portrait.jpg</option>
                    </select>
                </div>
                <div style="grid-column: 1 / -1;">
                    <label class="form-label">Description</label>
                    <input type="text" name="description" class="form-control" placeholder="Formulation highlights and skin compatibility">
                </div>
                <div style="grid-column: 1 / -1;">
                    <label class="form-label">Key Benefits (separate with | )</label>
                    <input type="text" name="benefits" class="form-control" placeholder="Locks hydration|Calms sensitivity|Fragrance-free">
                </div>
                <div style="grid-column: 1 / -1;">
                    <button type="submit" name="add_product" value="1" class="btn btn-primary">Add Product</button>
                </div>
            </form>
        </section>

        <section class="panel-card">
            <h2 style="font-size: 22px; margin-bottom: 14px;">Inventory Catalog</h2>
            <div class="data-table-wrap">
                <table class="data-table">
                    <thead>
                        <tr><th>Product</th><th>Price &amp; Stock</th><th>Action</th></tr>
                    </thead>
                    <tbody>
                        <?php foreach ($products as $p): ?>
                            <tr>
                                <td><strong><?php echo e($p['product_name']); ?></strong></td>
                                <td>
                                    <form method="POST" action="dashboard.php?tab=products" style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
                                        <?php echo csrf_field(); ?>
                                        <input type="hidden" name="product_id" value="<?php echo (int)$p['id']; ?>">
                                        <label style="font-size: 12px;">RM</label>
                                        <input type="number" step="0.01" name="price" value="<?php echo e((string)$p['price']); ?>" class="form-control" style="width: 100px; padding: 6px 8px;">
                                        <label style="font-size: 12px;">Stock</label>
                                        <input type="number" name="stock" value="<?php echo (int)$p['stock']; ?>" class="form-control" style="width: 80px; padding: 6px 8px;">
                                        <button type="submit" name="update_product_stock" value="1" class="btn btn-outline btn-sm">Update</button>
                                    </form>
                                </td>
                                <td>
                                    <form method="POST" action="dashboard.php?tab=products" data-confirm="Remove <?php echo e($p['product_name']); ?> from shop inventory?" style="display:inline;">
                                        <?php echo csrf_field(); ?>
                                        <input type="hidden" name="product_id" value="<?php echo (int)$p['id']; ?>">
                                        <button type="submit" name="delete_product" value="1" class="btn btn-danger-outline btn-sm">Delete</button>
                                    </form>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                    </tbody>
                </table>
            </div>
        </section>

    <?php elseif ($active_tab === 'skin_logs'): ?>
        <section class="panel-card" style="margin-bottom: 24px;">
            <h2 style="font-size: 22px; margin-bottom: 16px;">Record Client Skin Progress Entry</h2>
            <form method="POST" action="dashboard.php?tab=skin_logs" enctype="multipart/form-data">
                <?php echo csrf_field(); ?>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin-bottom: 14px;">
                    <div>
                        <label class="form-label">Client</label>
                        <select name="user_id" class="form-control" required>
                            <option value="">Select client...</option>
                            <?php foreach ($users as $u): if ($u['role'] !== 'user') continue; ?>
                                <option value="<?php echo (int)$u['id']; ?>"><?php echo e($u['name']); ?> (<?php echo e($u['email']); ?>)</option>
                            <?php endforeach; ?>
                        </select>
                    </div>
                    <div>
                        <label class="form-label">Assessment Date</label>
                        <input type="date" name="log_date" class="form-control" value="<?php echo e(date('Y-m-d')); ?>" required>
                    </div>
                    <div>
                        <label class="form-label">Treatment Performed</label>
                        <input type="text" name="treatment_name" class="form-control" placeholder="e.g. The Glow Facial" value="The Glow Facial">
                    </div>
                    <div>
                        <label class="form-label">Recommended Follow-Up Date</label>
                        <input type="date" name="followup_date" class="form-control">
                    </div>
                    <div>
                        <label class="form-label">Before Photo (Optional, max 3MB)</label>
                        <input type="file" name="before_photo" class="form-control" accept="image/jpeg,image/png,image/webp">
                    </div>
                    <div>
                        <label class="form-label">After / Progress Photo (Optional, max 3MB)</label>
                        <input type="file" name="progress_photo" class="form-control" accept="image/jpeg,image/png,image/webp">
                    </div>
                </div>
                <div class="form-group">
                    <label class="form-label">Specialist Clinical Notes</label>
                    <textarea name="notes" class="form-control" placeholder="Record hydration level, barrier improvement, and visual response..." required></textarea>
                </div>
                <div class="form-group">
                    <label class="form-label">Homecare Recommendations</label>
                    <input type="text" name="recommendations" class="form-control" placeholder="e.g. Apply Ceramide Barrier Recovery Cream PM + SPF 50 morning">
                </div>
                <button type="submit" name="add_skin_log" value="1" class="btn btn-primary">Save Progress Entry</button>
            </form>
        </section>

        <section class="panel-card">
            <h2 style="font-size: 22px; margin-bottom: 14px;">Recorded Progress Entries</h2>
            <div class="data-table-wrap">
                <table class="data-table">
                    <thead>
                        <tr><th>Date</th><th>Client</th><th>Treatment &amp; Notes</th><th>Action</th></tr>
                    </thead>
                    <tbody>
                        <?php foreach ($skin_logs as $l): ?>
                            <tr>
                                <td class="tabular-nums"><?php echo e($l['log_date']); ?></td>
                                <td><strong><?php echo e($l['client_name']); ?></strong></td>
                                <td>
                                    <div style="font-weight:600; font-size:13px; color:var(--accent-teal);"><?php echo e($l['treatment_name'] ?? 'Clinical Assessment'); ?></div>
                                    <div><?php echo e($l['notes']); ?></div>
                                </td>
                                <td>
                                    <form method="POST" action="dashboard.php?tab=skin_logs" data-confirm="Delete this skin progress entry permanently?" style="display:inline;">
                                        <?php echo csrf_field(); ?>
                                        <input type="hidden" name="log_id" value="<?php echo (int)$l['id']; ?>">
                                        <button type="submit" name="delete_skin_log" value="1" class="btn btn-danger-outline btn-sm">Delete</button>
                                    </form>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                    </tbody>
                </table>
            </div>
        </section>

    <?php elseif ($active_tab === 'users'): ?>
        <section class="panel-card">
            <h2 style="font-size: 22px; margin-bottom: 14px;">Registered Users &amp; Roles</h2>
            <div class="data-table-wrap">
                <table class="data-table">
                    <thead>
                        <tr><th>ID</th><th>Name</th><th>Email</th><th>Role</th></tr>
                    </thead>
                    <tbody>
                        <?php foreach ($users as $u): ?>
                            <tr>
                                <td class="tabular-nums">#<?php echo (int)$u['id']; ?></td>
                                <td><strong><?php echo e($u['name']); ?></strong></td>
                                <td><?php echo e($u['email']); ?></td>
                                <td>
                                    <?php if ((int)$u['id'] === $admin_id): ?>
                                        <span class="status-text status-paid">Admin (You)</span>
                                    <?php else: ?>
                                        <form method="POST" action="dashboard.php?tab=users" style="display: flex; gap: 8px; align-items: center;">
                                            <?php echo csrf_field(); ?>
                                            <input type="hidden" name="user_id" value="<?php echo (int)$u['id']; ?>">
                                            <select name="role" class="form-control" style="padding: 6px 8px; width: auto;">
                                                <option value="user" <?php echo $u['role'] === 'user' ? 'selected' : ''; ?>>user</option>
                                                <option value="admin" <?php echo $u['role'] === 'admin' ? 'selected' : ''; ?>>admin</option>
                                            </select>
                                            <button type="submit" name="update_user_role" value="1" class="btn btn-outline btn-sm">Update</button>
                                        </form>
                                    <?php endif; ?>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                    </tbody>
                </table>
            </div>
        </section>
    <?php endif; ?>
</div>

<?php include 'footer.php'; ?>
