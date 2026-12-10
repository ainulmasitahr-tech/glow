<?php
declare(strict_types=1);




function validate_strict_email(string $rawEmail): array {
    $email = strtolower(trim($rawEmail));

    if ($email === '') {
        return ['valid' => false, 'normalized' => '', 'error' => 'Please enter your email address.'];
    }
    if (strlen($email) > 160) {
        return ['valid' => false, 'normalized' => $email, 'error' => 'Email address cannot exceed 160 characters.'];
    }
    if (preg_match('/\s/', $email) || str_contains($email, '..')) {
        return ['valid' => false, 'normalized' => $email, 'error' => 'Email address contains invalid spaces or consecutive dots.'];
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        return ['valid' => false, 'normalized' => $email, 'error' => 'Please enter a valid email address (for example, name@domain.com).'];
    }

    $parts = explode('@', $email);
    if (count($parts) !== 2) {
        return ['valid' => false, 'normalized' => $email, 'error' => 'Please enter a valid email address.'];
    }

    [$local, $domain] = $parts;
    if ($local === '' || $domain === '' || !str_contains($domain, '.')) {
        return ['valid' => false, 'normalized' => $email, 'error' => 'Email domain must include a valid extension (such as .com or .my).'];
    }

    if (!preg_match('/^[a-z0-9._+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i', $email)) {
        return ['valid' => false, 'normalized' => $email, 'error' => 'Please enter a valid email address with a complete domain suffix.'];
    }

    return ['valid' => true, 'normalized' => $email, 'error' => ''];
}


function validate_strong_password(string $password): array {
    $missing = [];
    $len_ok = strlen($password) >= 8;
    $upper_ok = (bool)preg_match('/[A-Z]/', $password);
    $lower_ok = (bool)preg_match('/[a-z]/', $password);
    $digit_ok = (bool)preg_match('/[0-9]/', $password);

    if (!$len_ok) {
        $missing[] = 'at least 8 characters';
    }
    if (!$upper_ok) {
        $missing[] = 'one uppercase letter';
    }
    if (!$lower_ok) {
        $missing[] = 'one lowercase letter';
    }
    if (!$digit_ok) {
        $missing[] = 'one number';
    }

    $score = (int)$len_ok + (int)$upper_ok + (int)$lower_ok + (int)$digit_ok;
    if (!empty($missing)) {
        return [
            'valid' => false,
            'score' => $score,
            'missing' => $missing,
            'error' => 'Password must include ' . implode(', ', $missing) . '.',
        ];
    }

    if (strlen($password) > 128) {
        return [
            'valid' => false,
            'score' => 4,
            'missing' => [],
            'error' => 'Password cannot exceed 128 characters.',
        ];
    }

    return ['valid' => true, 'score' => $score, 'missing' => [], 'error' => ''];
}


function validate_person_name(string $rawName): array {
    $name = trim(preg_replace('/\s+/', ' ', $rawName) ?? '');
    if (strlen($name) < 2 || strlen($name) > 120) {
        return ['valid' => false, 'normalized' => $name, 'error' => 'Please enter your full name (2 to 120 characters).'];
    }
    if (!preg_match("/^[\p{L}0-9 .,'-]+$/u", $name)) {
        return ['valid' => false, 'normalized' => $name, 'error' => 'Name contains unsupported symbols.'];
    }
    return ['valid' => true, 'normalized' => $name, 'error' => ''];
}


function validate_review_submission(int $rating, string $rawText): array {
    $text = trim(preg_replace('/\s+/', ' ', $rawText) ?? '');
    if ($rating < 1 || $rating > 5) {
        return ['valid' => false, 'rating' => $rating, 'text' => $text, 'error' => 'Please select a star rating between 1 and 5.'];
    }
    if (mb_strlen($text) < 8) {
        return ['valid' => false, 'rating' => $rating, 'text' => $text, 'error' => 'Please share at least 8 characters describing your experience.'];
    }
    if (mb_strlen($text) > 500) {
        return ['valid' => false, 'rating' => $rating, 'text' => $text, 'error' => 'Reviews must be 500 characters or fewer.'];
    }
    return ['valid' => true, 'rating' => $rating, 'text' => $text, 'error' => ''];
}


function validate_future_booking_date(string $dateStr): bool {
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateStr)) {
        return false;
    }
    $dt = DateTimeImmutable::createFromFormat('!Y-m-d', $dateStr);
    if (!$dt || $dt->format('Y-m-d') !== $dateStr) {
        return false;
    }
    $today = new DateTimeImmutable('today');
    $maxDate = $today->modify('+120 days');
    return $dt >= $today && $dt <= $maxDate;
}


function json_response(array $payload, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=UTF-8');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit();
}
