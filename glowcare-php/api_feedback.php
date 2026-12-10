<?php
require_once 'connectdb.php';
require_once 'auth.php';


function fetch_review_stats(mysqli $conn): array {
    $total = 0;
    $sum = 0;
    $dist = [5 => 0, 4 => 0, 3 => 0, 2 => 0, 1 => 0];

    $res = mysqli_query($conn, 'SELECT rating FROM service_feedback');
    if ($res) {
        while ($r = mysqli_fetch_assoc($res)) {
            $star = max(1, min(5, (int)$r['rating']));
            $total++;
            $sum += $star;
            $dist[$star]++;
        }
    }

    $avg = $total > 0 ? round($sum / $total, 1) : 0.0;
    return [
        'total_reviews' => $total,
        'average_rating' => $avg,
        'distribution' => $dist,
    ];
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $hasExtended = db_column_exists($conn, 'service_feedback', 'is_sample');
    $sql = $hasExtended
        ? 'SELECT f.id, f.service_id, f.product_id, f.item_title, f.username, f.rating, f.feedback_text, f.is_verified, f.is_sample, COALESCE(f.review_date, DATE(f.created_at)) AS display_date, s.service_name, p.product_name
           FROM service_feedback f
           LEFT JOIN services s ON f.service_id = s.id
           LEFT JOIN products p ON f.product_id = p.id
           ORDER BY f.id DESC'
        : 'SELECT f.id, f.service_id, f.username, f.rating, f.feedback_text, DATE(f.created_at) AS display_date, s.service_name
           FROM service_feedback f
           LEFT JOIN services s ON f.service_id = s.id
           ORDER BY f.id DESC';

    $reviews = [];
    $res = mysqli_query($conn, $sql);
    if ($res) {
        while ($row = mysqli_fetch_assoc($res)) {
            $itemName = $row['item_title'] ?? $row['service_name'] ?? $row['product_name'] ?? 'GlowCare Studio';
            $reviews[] = [
                'id' => (int)$row['id'],
                'reviewer' => safe_reviewer_label($row['username']),
                'rating' => max(1, min(5, (int)$row['rating'])),
                'text' => $row['feedback_text'],
                'item_title' => $itemName,
                'is_verified' => isset($row['is_verified']) ? ((int)$row['is_verified'] === 1) : true,
                'is_sample' => isset($row['is_sample']) ? ((int)$row['is_sample'] === 1) : false,
                'review_date' => $row['display_date'] ?: date('Y-m-d'),
            ];
        }
    }

    json_response([
        'ok' => true,
        'stats' => fetch_review_stats($conn),
        'reviews' => $reviews,
    ]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $user = current_user($conn);
    if (!$user) {
        json_response(['ok' => false, 'error' => 'Please sign in before submitting a client reflection.'], 401);
    }

    verify_csrf(true);

    $raw = file_get_contents('php://input');
    $input = json_decode($raw ?: '{}', true);
    if (!is_array($input) || empty($input)) {
        $input = $_POST;
    }

    $targetRaw = trim((string)($input['target_item'] ?? 'service:1'));
    $rating = (int)($input['rating'] ?? 0);
    $feedbackRaw = (string)($input['feedback_text'] ?? '');

    $check = validate_review_submission($rating, $feedbackRaw);
    if (!$check['valid']) {
        json_response(['ok' => false, 'error' => $check['error']], 422);
    }

    $serviceId = null;
    $productId = null;
    $itemTitle = 'GlowCare Studio';

    if (str_starts_with($targetRaw, 'product:')) {
        $pid = (int)substr($targetRaw, 8);
        $ps = mysqli_prepare($conn, 'SELECT id, product_name FROM products WHERE id = ? LIMIT 1');
        mysqli_stmt_bind_param($ps, 'i', $pid);
        mysqli_stmt_execute($ps);
        $pr = mysqli_stmt_get_result($ps);
        $prow = $pr ? mysqli_fetch_assoc($pr) : null;
        mysqli_stmt_close($ps);
        if (!$prow) {
            json_response(['ok' => false, 'error' => 'Selected skincare product was not found.'], 404);
        }
        $productId = (int)$prow['id'];
        $itemTitle = $prow['product_name'];
    } else {
        $sid = str_starts_with($targetRaw, 'service:') ? (int)substr($targetRaw, 8) : (int)$targetRaw;
        if ($sid <= 0) {
            $sid = (int)($input['service_id'] ?? 0);
        }
        $ss = mysqli_prepare($conn, 'SELECT id, service_name FROM services WHERE id = ? LIMIT 1');
        mysqli_stmt_bind_param($ss, 'i', $sid);
        mysqli_stmt_execute($ss);
        $sr = mysqli_stmt_get_result($ss);
        $srow = $sr ? mysqli_fetch_assoc($sr) : null;
        mysqli_stmt_close($ss);
        if (!$srow) {
            json_response(['ok' => false, 'error' => 'Selected treatment was not found.'], 404);
        }
        $serviceId = (int)$srow['id'];
        $itemTitle = $srow['service_name'];
    }

    $uid = (int)$user['id'];
    $reviewerName = safe_reviewer_label($user['name'] ?: $user['username']);

    
    $dup = mysqli_prepare($conn, 'SELECT id FROM service_feedback WHERE user_id = ? AND feedback_text = ? AND DATE(created_at) = CURDATE() LIMIT 1');
    if ($dup) {
        mysqli_stmt_bind_param($dup, 'is', $uid, $check['text']);
        mysqli_stmt_execute($dup);
        mysqli_stmt_store_result($dup);
        $isDup = mysqli_stmt_num_rows($dup) > 0;
        mysqli_stmt_close($dup);
        if ($isDup) {
            json_response(['ok' => false, 'error' => 'You already submitted this reflection today.'], 409);
        }
    }

    
    $hasPurchaseOrVisit = false;
    $vStmt = mysqli_prepare(
        $conn,
        "SELECT (SELECT COUNT(*) FROM appointments WHERE user_id = ? AND payment_status = 'Paid') +
                (SELECT COUNT(*) FROM orders WHERE user_id = ? AND status <> 'Refunded') AS total_activity"
    );
    if ($vStmt) {
        mysqli_stmt_bind_param($vStmt, 'ii', $uid, $uid);
        mysqli_stmt_execute($vStmt);
        $vr = mysqli_stmt_get_result($vStmt);
        $vRow = $vr ? mysqli_fetch_assoc($vr) : null;
        mysqli_stmt_close($vStmt);
        $hasPurchaseOrVisit = ((int)($vRow['total_activity'] ?? 0)) > 0;
    }

    $hasExtended = db_column_exists($conn, 'service_feedback', 'is_sample');
    $reviewDate = date('Y-m-d');
    $isVerifiedInt = $hasPurchaseOrVisit ? 1 : 0;
    $isSampleInt = 0;

    if ($hasExtended) {
        $ins = mysqli_prepare(
            $conn,
            'INSERT INTO service_feedback (service_id, product_id, item_title, user_id, username, rating, feedback_text, is_verified, is_sample, review_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        mysqli_stmt_bind_param(
            $ins,
            'iisisisiis',
            $serviceId,
            $productId,
            $itemTitle,
            $uid,
            $reviewerName,
            $check['rating'],
            $check['text'],
            $isVerifiedInt,
            $isSampleInt,
            $reviewDate
        );
    } else {
        $fallbackServiceId = $serviceId ?: 1;
        $ins = mysqli_prepare(
            $conn,
            'INSERT INTO service_feedback (service_id, user_id, username, rating, feedback_text) VALUES (?, ?, ?, ?, ?)'
        );
        mysqli_stmt_bind_param($ins, 'iisis', $fallbackServiceId, $uid, $reviewerName, $check['rating'], $check['text']);
    }

    if (!$ins || !mysqli_stmt_execute($ins)) {
        json_response(['ok' => false, 'error' => 'Could not save your reflection right now.'], 500);
    }
    $newId = (int)mysqli_insert_id($conn);
    mysqli_stmt_close($ins);

    json_response([
        'ok' => true,
        'message' => 'Thank you — your review is now live.',
        'review' => [
            'id' => $newId,
            'reviewer' => $reviewerName,
            'rating' => $check['rating'],
            'text' => $check['text'],
            'item_title' => $itemTitle,
            'is_verified' => $hasPurchaseOrVisit,
            'is_sample' => false,
            'review_date' => $reviewDate,
        ],
        'stats' => fetch_review_stats($conn),
    ], 201);
}

json_response(['ok' => false, 'error' => 'Method not allowed.'], 405);
