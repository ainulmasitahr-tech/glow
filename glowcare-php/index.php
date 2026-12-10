<?php
require_once 'connectdb.php';
require_once 'auth.php';

$user = current_user($conn);
$is_logged_in = ($user !== null);
$is_admin = ($is_logged_in && ($user['role'] ?? 'user') === 'admin');
$enter_url = $is_logged_in ? ($is_admin ? 'dashboard.php' : 'home.php') : 'login.php';
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>glow — Come As You Are</title>
    <link rel="stylesheet" href="style.css">
    <script type="importmap">
    {
        "imports": {
            "three": "https://unpkg.com/three@0.170.0/build/three.module.js"
        }
    }
    </script>
</head>
<body class="silk-entry-body">


<main class="silk-underlying" id="silk-underlying" aria-hidden="true">
    <div class="silk-underlying-inner">
        <div class="silk-underlying-nav">
            <a href="<?php echo e($enter_url); ?>" class="brand-link" aria-label="glow Home">
                <span class="glow-brand-mark" aria-hidden="true">
                    <svg width="26" height="26" viewBox="0 0 28 28" fill="none">
                        <path d="M19.5 6.8A9 9 0 1 0 22 14.5h-6.5" stroke="#0b4a41" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M19.5 14.5v5.5a3 3 0 0 0 2.5 2.5" stroke="#0b4a41" stroke-width="1.35" stroke-linecap="round"/>
                    </svg>
                </span>
                <span class="glow-brand-word">glow</span>
            </a>
            <a href="<?php echo e($enter_url); ?>" class="btn btn-primary btn-sm">
                <?php echo $is_logged_in ? 'Enter Studio' : 'Sign In'; ?> &rarr;
            </a>
        </div>

        <section class="silk-reveal-card">
            <div class="silk-reveal-media">
                <img src="img/glow-facial.jpg" alt="The Glow Facial suite">
            </div>
            <div class="silk-reveal-copy">
                <div class="page-kicker">Welcome Inside GlowCare</div>
                <h1>Come as you are.<br>Leave <em>glowing.</em></h1>
                <p>
                    Explore dermatologist-led skin protocols, reserve bespoke facials, shop clinical formulations,
                    and track your chronological skin journal inside the client sanctuary.
                </p>
                <div style="display:flex; gap:12px; flex-wrap:wrap; margin-top:22px;">
                    <a id="silk-enter-direct" href="<?php echo e($enter_url); ?>" class="btn btn-primary">
                        <?php echo $is_logged_in ? ($is_admin ? 'Open Admin Console' : 'Enter Studio Home') : 'Sign In to Enter'; ?> &rarr;
                    </a>
                    <?php if (!$is_logged_in): ?>
                        <a href="register.php" class="btn btn-outline">Create Client Account</a>
                    <?php endif; ?>
                </div>
            </div>
        </section>
    </div>
</main>


<section
    id="silk-stage"
    class="silk-stage"
    data-enter-url="<?php echo e($enter_url); ?>"
    data-hero-img="img/glow-hero.png"
    aria-label="Interactive Silk Hero Entrance"
>
    
    <a id="silk-fallback" href="<?php echo e($enter_url); ?>" class="splash-stage silk-fallback-stage" style="background-image: url('img/glow-hero.png');" hidden>
        <div class="splash-scrim">
            <header class="splash-header">
                <span class="brand-link brand-link-light">
                    <span class="glow-brand-word glow-brand-word-light">glow</span>
                </span>
            </header>
            <div class="splash-copy">
                <div class="splash-kicker">
                    <span class="splash-kicker-line" aria-hidden="true"></span>
                    <span>MODERN BEAUTY, THOUGHTFULLY DONE</span>
                </div>
                <h1>Come as you are.<br>Leave <em>glowing.</em></h1>
                <p>High-performance skin rituals in a space designed to make time slow down.</p>
                <p style="margin-top:14px; font-size:13px; color:#f3b7c4; font-weight:500;">Slide to reveal &rarr;</p>
            </div>
        </div>
    </a>
</section>

<script type="module" src="silk-hero.js"></script>
</body>
</html>
