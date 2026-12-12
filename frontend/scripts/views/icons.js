/* 饭事有谱 · 定制视觉插画（砂锅揭盖开屏绘本 + 料理书实物量具手绘） */
/* 常规操作图标全部复用开源 Vant 4 原生图标库 */

/*
 * 绘制开屏主题插画：温润手绘砂锅、可掀起锅盖与三缕柔和炊烟
 * 返回带分组动画类名的 SVG 字符串
 */
function renderPotSteamSplashSvg() {
  var parts = [];
  parts.push('<svg width="176" height="152" viewBox="0 0 176 152" fill="none" aria-hidden="true">');
  parts.push('<ellipse cx="88" cy="134" rx="54" ry="8" fill="#E3D5C3" fill-opacity="0.72"/>');
  parts.push('<path class="splash-steam-1" d="M68 68 C62 56, 74 48, 68 34" stroke="#B64928" stroke-opacity="0.45" stroke-width="2.2" stroke-linecap="round"/>');
  parts.push('<path class="splash-steam-2" d="M88 64 C95 50, 81 42, 88 26" stroke="#C27E2A" stroke-opacity="0.52" stroke-width="2.4" stroke-linecap="round"/>');
  parts.push('<path class="splash-steam-3" d="M108 68 C103 57, 113 49, 107 36" stroke="#B64928" stroke-opacity="0.4" stroke-width="2" stroke-linecap="round"/>');
  parts.push('<ellipse cx="88" cy="84" rx="44" ry="8" fill="#C27E2A" fill-opacity="0.22"/>');
  parts.push('<path d="M34 86 C34 117, 52 130, 88 130 C124 130, 142 117, 142 86 Z" fill="#B64928" fill-opacity="0.16" stroke="#3C2A1E" stroke-width="2.2" stroke-linejoin="round"/>');
  parts.push('<path d="M40 86 H136" stroke="#3C2A1E" stroke-width="2.2" stroke-linecap="round"/>');
  parts.push('<path d="M35 94 C24 94, 24 106, 36 106" stroke="#3C2A1E" stroke-width="2.2" stroke-linecap="round"/>');
  parts.push('<path d="M141 94 C152 94, 152 106, 140 106" stroke="#3C2A1E" stroke-width="2.2" stroke-linecap="round"/>');
  parts.push('<path d="M52 112 Q88 122 124 112" stroke="#B64928" stroke-opacity="0.48" stroke-width="2" stroke-linecap="round"/>');
  parts.push('<g class="splash-pot-lid">');
  parts.push('<path d="M38 82 C44 56, 66 48, 88 48 C110 48, 132 56, 138 82 Z" fill="#B64928" fill-opacity="0.72" stroke="#3C2A1E" stroke-width="2.2" stroke-linejoin="round"/>');
  parts.push('<path d="M62 62 Q88 54 114 62" stroke="#FAF5EC" stroke-opacity="0.55" stroke-width="2" stroke-linecap="round"/>');
  parts.push('<rect x="81" y="39" width="14" height="9" rx="4" fill="#FAF5EC" stroke="#3C2A1E" stroke-width="2"/>');
  parts.push("</g>");
  parts.push("</svg>");
  return parts.join("");
}

/*
 * 绘制料理书风格的实物量具双色线稿插画
 * 参数 utensilType 为量具类型，fillRatio 为填充比例（0.25-1.0）
 * 返回 SVG 字符串
 */
function renderUtensilIllustration(utensilType, fillRatio) {
  var safeRatio = fillRatio;
  if (safeRatio > 1) {
    safeRatio = 1;
  }
  if (safeRatio < 0.25) {
    safeRatio = 0.25;
  }

  if (utensilType === "teaspoon") {
    var moundHeight = Math.round(5 + safeRatio * 7);
    var peakY = 23 - moundHeight;
    return (
      '<svg width="42" height="32" viewBox="0 0 42 32" fill="none" aria-hidden="true">' +
      '<path d="M8 21 C10 ' + peakY + ', 20 ' + peakY + ', 22 21 Z" fill="#C27E2A" fill-opacity="0.62"/>' +
      '<path d="M6 21 C6 26.5, 24 26.5, 24 21 Z" stroke="#3C2A1E" stroke-width="1.6" fill="#FFFDF9"/>' +
      '<path d="M24 21 L38 18" stroke="#3C2A1E" stroke-width="1.9" stroke-linecap="round"/>' +
      "</svg>"
    );
  }

  if (utensilType === "tablespoon") {
    var liquidY = Math.round(23 - safeRatio * 5);
    return (
      '<svg width="42" height="32" viewBox="0 0 42 32" fill="none" aria-hidden="true">' +
      '<path d="M6 19 C6 26.5, 25 26.5, 25 19 L25 18 L6 18 Z" stroke="#3C2A1E" stroke-width="1.6" fill="#FFFDF9"/>' +
      '<path d="M8 ' + liquidY + ' Q15.5 ' + (liquidY - 1) + ' 23 ' + liquidY + ' C22 24, 9 24, 8 ' + liquidY + ' Z" fill="#B64928" fill-opacity="0.64"/>' +
      '<path d="M25 18 L38 12.5" stroke="#3C2A1E" stroke-width="2" stroke-linecap="round"/>' +
      "</svg>"
    );
  }

  if (utensilType === "palm") {
    return (
      '<svg width="40" height="32" viewBox="0 0 40 32" fill="none" aria-hidden="true">' +
      '<rect x="11" y="13" width="16" height="14" rx="3" fill="#B64928" fill-opacity="0.14" stroke="#3C2A1E" stroke-width="1.6"/>' +
      '<path d="M13 13 V7 M17 12 V5 M21 12 V6 M25 13 V8 M11 19 L7 16" stroke="#3C2A1E" stroke-width="1.6" stroke-linecap="round"/>' +
      "</svg>"
    );
  }

  if (utensilType === "fist") {
    return (
      '<svg width="40" height="32" viewBox="0 0 40 32" fill="none" aria-hidden="true">' +
      '<rect x="9" y="8" width="20" height="17" rx="4" fill="#2E7852" fill-opacity="0.15" stroke="#3C2A1E" stroke-width="1.6"/>' +
      '<path d="M14 8 V15 M19 8 V15 M24 8 V15" stroke="#2E7852" stroke-width="1.6" stroke-linecap="round"/>' +
      "</svg>"
    );
  }

  if (utensilType === "fish") {
    return (
      '<svg width="42" height="32" viewBox="0 0 42 32" fill="none" aria-hidden="true">' +
      '<path d="M6 16 C12 8.5, 24 8.5, 30 16 C24 23.5, 12 23.5, 6 16 Z" fill="#B64928" fill-opacity="0.14" stroke="#3C2A1E" stroke-width="1.6"/>' +
      '<path d="M30 16 L37 11 L37 21 Z" fill="#B64928" fill-opacity="0.72"/>' +
      '<circle cx="12" cy="15" r="1.4" fill="#3C2A1E"/>' +
      "</svg>"
    );
  }

  return (
    '<svg width="40" height="32" viewBox="0 0 40 32" fill="none" aria-hidden="true">' +
    '<circle cx="20" cy="18" r="8.5" fill="#C27E2A" fill-opacity="0.18" stroke="#3C2A1E" stroke-width="1.6"/>' +
    '<path d="M20 9.5 L23 5.5" stroke="#2E7852" stroke-width="1.8" stroke-linecap="round"/>' +
    "</svg>"
  );
}
