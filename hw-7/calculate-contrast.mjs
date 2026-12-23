// Формула WCAG: https://www.w3.org/WAI/WCAG22/Understanding/relative-luminance.html
function luminance(hex) {
    const channels = hex.replace("#", "").match(/.{2}/g)
        .map((channel) => parseInt(channel, 16) / 255)
        .map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(foreground, background) {
    const first = luminance(foreground);
    const second = luminance(background);
    return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

for (const foreground of ["#828282", "#595959"]) {
    const background = "#F6F6EF";
    const ratio = contrast(foreground, background);
    console.log(`${foreground} / ${background}: ${ratio}:1; AA 1.4.3: ${ratio >= 4.5 ? "PASS" : "FAIL"}`);
}
