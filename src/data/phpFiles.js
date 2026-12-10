import accountPhp from "../../glowcare-php/account.php?raw";
import apiCartPhp from "../../glowcare-php/api_cart.php?raw";
import apiFeedbackPhp from "../../glowcare-php/api_feedback.php?raw";
import authPhp from "../../glowcare-php/auth.php?raw";
import bookingPhp from "../../glowcare-php/booking.php?raw";
import cartPhp from "../../glowcare-php/cart.php?raw";
import checkoutPhp from "../../glowcare-php/checkout.php?raw";
import connectdbPhp from "../../glowcare-php/connectdb.php?raw";
import dashboardPhp from "../../glowcare-php/dashboard.php?raw";
import databaseSql from "../../glowcare-php/database.sql?raw";
import err403Php from "../../glowcare-php/403.php?raw";
import err404Php from "../../glowcare-php/404.php?raw";
import err500Php from "../../glowcare-php/500.php?raw";
import footerPhp from "../../glowcare-php/footer.php?raw";
import glowUiJs from "../../glowcare-php/glow-ui.js?raw";
import headerPhp from "../../glowcare-php/header.php?raw";
import homePhp from "../../glowcare-php/home.php?raw";
import indexPhp from "../../glowcare-php/index.php?raw";
import loginPhp from "../../glowcare-php/login.php?raw";
import logoutPhp from "../../glowcare-php/logout.php?raw";
import paymentPhp from "../../glowcare-php/payment.php?raw";
import progressPhp from "../../glowcare-php/progress.php?raw";
import registerPhp from "../../glowcare-php/register.php?raw";
import servicesPhp from "../../glowcare-php/services.php?raw";
import shopPhp from "../../glowcare-php/shop.php?raw";
import silkHeroJs from "../../glowcare-php/silk-hero.js?raw";
import styleCss from "../../glowcare-php/style.css?raw";
import validationPhp from "../../glowcare-php/validation.php?raw";
const PHP_PROJECT_FILES = [
  {
    name: "database.sql",
    category: "Core & DB",
    summary: "Complete beauty DB schema with 8 treatments, 7 products, 14 sample reviews, login_attempts table, and ALTER TABLE upgrade guide.",
    content: databaseSql
  },
  {
    name: "validation.php",
    category: "Core & DB",
    summary: "Strict email validation, strong password policy, review length verification, booking date window, and JSON helper.",
    content: validationPhp
  },
  {
    name: "connectdb.php",
    category: "Core & DB",
    summary: "Hardened MySQL connection (3307/3306 fallback), security headers, and centralized exception handler.",
    content: connectdbPhp
  },
  {
    name: "auth.php",
    category: "Core & DB",
    summary: "CSRF tokens, login rate-limiting, schema column checks, XSS escaping e(), safe reviewer formatting, and role guards.",
    content: authPhp
  },
  {
    name: "silk-hero.js",
    category: "Styling & JS",
    summary: "Three.js Verlet cloth physics engine powering the continuous interactive silk curtain on index.php.",
    content: silkHeroJs
  },
  {
    name: "glow-ui.js",
    category: "Styling & JS",
    summary: "Infinite review marquee, AJAX review form, slide-over cart drawer sync, comparison slider, modals, and password checklist.",
    content: glowUiJs
  },
  {
    name: "style.css",
    category: "Styling & JS",
    summary: "Warm Stone (#f5f3ee), Deep Emerald (#0b4a41), Mint (#67d5c4) & Pastel Rose (#f3b7c4) responsive luxury spa CSS.",
    content: styleCss
  },
  {
    name: "index.php",
    category: "Auth",
    summary: "Interactive Three.js silk fabric hero entrance with clean editorial styling and WebGL fallback.",
    content: indexPhp
  },
  {
    name: "home.php",
    category: "Client Portal",
    summary: "Full-width hero slider, photographic signature treatment trio, product showcase, infinite review marquee & review form.",
    content: homePhp
  },
  {
    name: "api_cart.php",
    category: "Client Portal",
    summary: "CSRF-protected JSON shopping bag endpoint with live stock validation for the slide-over drawer.",
    content: apiCartPhp
  },
  {
    name: "api_feedback.php",
    category: "Client Portal",
    summary: "AJAX review submission endpoint with duplicate prevention, verified badge lookup, and aggregate rating stats.",
    content: apiFeedbackPhp
  },
  {
    name: "services.php",
    category: "Client Portal",
    summary: "Treatment menu with live search, category filter, benefits list, ratings, and CSRF-protected evaluations.",
    content: servicesPhp
  },
  {
    name: "shop.php",
    category: "Client Portal",
    summary: "Skincare catalog with categories, search, benefits, stock tags, and AJAX Add-to-Bag slide-over drawer.",
    content: shopPhp
  },
  {
    name: "booking.php",
    category: "Client Portal",
    summary: "User-bound appointment reservations with 120-day future date rules, slot locking, and sensitivity notes.",
    content: bookingPhp
  },
  {
    name: "progress.php",
    category: "Client Portal",
    summary: "Skin progress journal with chronological specialist notes, homecare recommendations, and before/after slider.",
    content: progressPhp
  },
  {
    name: "cart.php",
    category: "Client Portal",
    summary: "POST-only bag quantity steppers, item removal, and stock-capped totals.",
    content: cartPhp
  },
  {
    name: "checkout.php",
    category: "Client Portal",
    summary: "User-scoped unpaid bookings and bag review with server-verified totals.",
    content: checkoutPhp
  },
  {
    name: "payment.php",
    category: "Client Portal",
    summary: "Server-recalculated pricing inside an atomic MySQL transaction with stock deduction.",
    content: paymentPhp
  },
  {
    name: "account.php",
    category: "Client Portal",
    summary: "Booking/order history, accessible cancel confirmation, and strong password update.",
    content: accountPhp
  },
  {
    name: "login.php",
    category: "Auth",
    summary: "Strict email validation, login rate limiting, bcrypt + MD5 upgrade, show/hide password, and role redirect.",
    content: loginPhp
  },
  {
    name: "register.php",
    category: "Auth",
    summary: "Strict email + strong password enforcement, live strength checklist, duplicate protection, and initial admin setup.",
    content: registerPhp
  },
  {
    name: "logout.php",
    category: "Auth",
    summary: "Proper session and cookie destruction before redirecting to login.php.",
    content: logoutPhp
  },
  {
    name: "header.php",
    category: "Core & DB",
    summary: "Editorial glow crest & header with CSRF meta tag, icon navigation, and live Bag drawer trigger.",
    content: headerPhp
  },
  {
    name: "footer.php",
    category: "Core & DB",
    summary: "Global slide-over shopping bag drawer and glow-ui.js bundle.",
    content: footerPhp
  },
  {
    name: "dashboard.php",
    category: "Admin Console",
    summary: "Role-protected Admin Console with asset selectors, before/after journal upload, and confirmation modals.",
    content: dashboardPhp
  },
  {
    name: "403.php",
    category: "Core & DB",
    summary: "Access Restricted error page for unauthorized requests or expired CSRF sessions.",
    content: err403Php
  },
  {
    name: "404.php",
    category: "Core & DB",
    summary: "Studio Not Found error page with safe return links.",
    content: err404Php
  },
  {
    name: "500.php",
    category: "Core & DB",
    summary: "Graceful server fallback page invoked by centralized exception handling.",
    content: err500Php
  }
];
export {
  PHP_PROJECT_FILES
};
