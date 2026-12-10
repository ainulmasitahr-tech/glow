<?php
http_response_code(404);
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>404 Page Not Found — glow</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
<div class="auth-page">
    <div class="auth-card" style="text-align: center; max-width: 480px;">
        <div class="page-kicker" style="margin-bottom: 10px;">404 &middot; Missing Suite</div>
        <h1 style="font-size: 36px; margin-bottom: 12px;">We couldn&rsquo;t find that page.</h1>
        <p style="color: var(--text-secondary); margin-bottom: 26px; font-size: 14.5px; line-height: 1.7;">
            The treatment room or link you requested has moved or is no longer available.
        </p>
        <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
            <a href="home.php" class="btn btn-primary">Explore Studio Home</a>
            <a href="services.php" class="btn btn-outline">Treatment Menu</a>
        </div>
    </div>
</div>
</body>
</html>
