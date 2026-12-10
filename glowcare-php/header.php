<?php
$cart_count = 0;
if (isset($conn, $_SESSION['user_id'])) {
    $cart_count = cart_count($conn, (int)$_SESSION['user_id']);
}

$current_page = basename($_SERVER['PHP_SELF'] ?? 'home.php');
$is_admin = (($_SESSION['role'] ?? 'user') === 'admin');
$page_title = $page_title ?? 'glow — Modern Beauty & Skin Studio';
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="csrf-token" content="<?php echo e(csrf_token()); ?>">
    <title><?php echo e($page_title); ?> — glow</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>

<header class="site-header">
    <div class="header-inner">
        <a href="<?php echo $is_admin ? 'dashboard.php' : 'home.php'; ?>" class="brand-link" aria-label="glow Home">
            <span class="glow-brand-mark" aria-hidden="true">
                <svg width="26" height="26" viewBox="0 0 28 28" fill="none">
                    <path d="M19.5 6.8A9 9 0 1 0 22 14.5h-6.5" stroke="#0b4a41" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M19.5 14.5v5.5a3 3 0 0 0 2.5 2.5" stroke="#f3b7c4" stroke-width="1.35" stroke-linecap="round"/>
                </svg>
            </span>
            <span class="glow-brand-word">glow</span>
        </a>

        <nav class="nav-links" aria-label="Primary Navigation">
            <a href="home.php" class="<?php echo $current_page === 'home.php' ? 'active' : ''; ?>">
                <img src="icon/home.svg" alt="" class="nav-icon" onerror="this.style.display='none'">
                <span>Home</span>
            </a>
            <a href="services.php" class="<?php echo $current_page === 'services.php' ? 'active' : ''; ?>">
                <img src="icon/calendar.svg" alt="" class="nav-icon" onerror="this.style.display='none'">
                <span>Treatments</span>
            </a>
            <a href="shop.php" class="<?php echo $current_page === 'shop.php' ? 'active' : ''; ?>">
                <img src="icon/shop.svg" alt="" class="nav-icon" onerror="this.style.display='none'">
                <span>Product</span>
            </a>
            <a href="progress.php" class="<?php echo $current_page === 'progress.php' ? 'active' : ''; ?>">
                <img src="icon/skinjourney.svg" alt="" class="nav-icon" onerror="this.style.display='none'">
                <span>Journal</span>
            </a>
            <?php if ($is_admin): ?>
                <a href="dashboard.php" class="<?php echo $current_page === 'dashboard.php' ? 'active' : ''; ?>">
                    <span>Admin Console</span>
                </a>
            <?php endif; ?>
        </nav>

        <div class="nav-actions">
            <a href="cart.php" data-open-cart class="nav-cart-link <?php echo $current_page === 'cart.php' ? 'active' : ''; ?>">
                <img src="icon/cart.svg" alt="Cart" class="nav-icon" onerror="this.style.display='none'">
                <span class="tabular-nums" data-bag-count>Bag (<?php echo (int)$cart_count; ?>)</span>
            </a>
            <a href="account.php" class="nav-account-link <?php echo $current_page === 'account.php' ? 'active' : ''; ?>">
                <img src="icon/account.svg" alt="Account" class="nav-icon" onerror="this.style.display='none'">
                <span>Account</span>
            </a>
            <a href="logout.php" class="nav-logout-link" title="Sign Out">
                <img src="icon/logout.svg" alt="Logout" class="nav-icon" onerror="this.style.display='none'">
            </a>
        </div>
    </div>
</header>

<main class="page-main">
