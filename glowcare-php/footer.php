</main>


<div id="glow-cart-backdrop" class="cart-drawer-backdrop" aria-hidden="true"></div>
<aside id="glow-cart-drawer" class="cart-drawer" aria-hidden="true" aria-label="Shopping Bag Drawer">
    <div class="cart-drawer-header">
        <div>
            <div class="page-kicker" style="margin-bottom:2px;">Your Selection</div>
            <h2 style="font-size:24px;">Shopping Bag</h2>
        </div>
        <button type="button" data-close-cart class="btn btn-outline btn-sm" aria-label="Close bag drawer">&times;</button>
    </div>

    <div id="glow-cart-drawer-items" class="cart-drawer-items">
        <div style="text-align:center; padding: 40px 16px; color: var(--text-secondary);">
            Loading your bag...
        </div>
    </div>

    <div class="cart-drawer-footer">
        <div class="summary-row summary-total" style="margin-top:0; border-top:none; padding-top:0; margin-bottom:14px;">
            <span>Subtotal</span>
            <span id="glow-cart-drawer-total" class="tabular-nums">RM 0.00</span>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
            <a href="cart.php" class="btn btn-outline btn-sm">Full Bag</a>
            <a href="checkout.php" class="btn btn-primary btn-sm">Checkout &rarr;</a>
        </div>
    </div>
</aside>

<footer class="site-footer">
    <div class="footer-inner">
        <p>&copy; <?php echo date('Y'); ?> GlowCare Aesthetics &amp; Salon Management</p>
    </div>
</footer>

<script defer src="glow-ui.js"></script>
</body>
</html>
