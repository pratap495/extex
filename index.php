<?php
declare(strict_types=1);

require_once __DIR__ . '/php-backend/private/database.php';
require_once __DIR__ . '/php-backend/private/cms.php';

try {
    $pdo = database();
    $page = cms_homepage($pdo);
    if (!$page) {
        http_response_code(503);
        exit('Homepage content is not installed yet. Run php-backend/cms-install.php from the XAMPP shell.');
    }
    if (!(int)($page['is_active'] ?? 1)) {
        http_response_code(404);
        exit('Page not found.');
    }
    header('Content-Type: text/html; charset=utf-8');
    $html = cms_render_html((string)$page['document_html'], $page, cms_pages($pdo), cms_site_settings($pdo), cms_social_links($pdo), $pdo);
    $oldAboutImage = '<img class="about-main" src="assets/why-team.webp" alt="Manufacturing engineers reviewing an aluminium profile" loading="lazy">';
    $responsiveAboutImage = '<picture class="about-main"><source media="(max-width: 600px)" srcset="assets/about-home-mobile.jpg"><source media="(max-width: 1024px)" srcset="assets/about-home-tablet.jpg"><img src="assets/about-home-desktop.jpg" alt="Extek Profiles team member inspecting aluminium profiles in the manufacturing facility" loading="lazy"></picture>';
    $html = str_replace($oldAboutImage, $responsiveAboutImage, $html);
    $heroVideo = '<video class="hero-video" autoplay muted loop playsinline preload="auto" poster="assets/home-banner_1835.webp" aria-hidden="true"><source src="assets/hero-videos/mobile.mp4?v=20261202-1" media="(max-width: 760px)" type="video/mp4"><source src="assets/hero-videos/tablet.mp4?v=20261202-1" media="(max-width: 1024px)" type="video/mp4"><source src="assets/hero-videos/desktop.mp4?v=20261202-1" type="video/mp4"></video>';
    $html = preg_replace('/<video\b[^>]*class="hero-video"[^>]*>.*?<\/video>/is', $heroVideo, $html);
    $html = preg_replace('/<img\b[^>]*class="hero-image"[^>]*>/i', $heroVideo, $html);
    $html = preg_replace('/<div\b[^>]*class="hero-actions"[^>]*>.*?<\/div>/is', '', $html);
    $html = preg_replace('/<a\b[^>]*class="back-top"[^>]*>.*?<\/a>/is', '', $html);
    // CMS documents can retain an older script URL after deployment.
    $html = preg_replace('~assets/homepage\.js(?:\?v=[^"\']*)?~', 'assets/homepage.js?v=20261202-1', $html);
    echo $html;
} catch (Throwable $exception) {
    error_log('CMS homepage failed: ' . $exception->getMessage());
    http_response_code(503);
    echo 'The homepage is temporarily unavailable.';
}
