/**
 * Compiles the Brightlife SHG modular HTML views and scripts into a single
 * standalone static HTML application at the root `index.html` for GitHub Pages deployment
 * and local preview.
 */

const fs = require("fs");
const path = require("path");

const rootDir = path.join(__dirname, "..");
const viewsDir = path.join(rootDir, "src", "client", "views");
const scriptsDir = path.join(rootDir, "src", "client", "scripts");

const indexHtmlPath = path.join(viewsDir, "Index.html");
let indexContent = fs.readFileSync(indexHtmlPath, "utf8");

function resolveInclude(match, includeName) {
  const cleanName = includeName.trim().replace(/['"]/g, "");

  // Candidate paths
  const candidates = [
    path.join(scriptsDir, cleanName + ".html"),
    path.join(scriptsDir, cleanName),
    path.join(viewsDir, cleanName + ".html"),
    path.join(viewsDir, cleanName)
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      let content = fs.readFileSync(candidate, "utf8");
      // Recursively resolve nested includes if any
      content = content.replace(/<\?!=\s*include\(([^)]+)\);\s*\?>/g, resolveInclude);
      return content;
    }
  }

  console.warn("Could not find partial for include:", cleanName);
  return `<!-- Missing include: ${cleanName} -->`;
}

// Replace all <?!= include('...'); ?> tags
const compiledHtml = indexContent.replace(/<\?!=\s*include\(([^)]+)\);\s*\?>/g, resolveInclude);

// 1. Output directly to root index.html (Main production portal)
const rootIndexPath = path.join(rootDir, "index.html");
fs.writeFileSync(rootIndexPath, compiledHtml, "utf8");

// 2. Output backward-compatible redirect at dashboard/index.html
const dashboardDir = path.join(rootDir, "dashboard");
if (!fs.existsSync(dashboardDir)) {
  fs.mkdirSync(dashboardDir, { recursive: true });
}
const dashboardRedirectHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="refresh" content="0; url=../">
  <title>Redirecting to Brightlife Portal...</title>
  <script>window.location.replace("../");</script>
</head>
<body style="background:#0F2A44;color:#f8fafc;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;">
  <p>Redirecting to Brightlife Portal... <a href="../" style="color:#38bdf8;">Click here if not redirected</a></p>
</body>
</html>
`;
fs.writeFileSync(path.join(dashboardDir, "index.html"), dashboardRedirectHtml, "utf8");

// 3. Ensure .nojekyll exists in root to bypass Jekyll on GitHub Pages
const nojekyllPath = path.join(rootDir, ".nojekyll");
if (!fs.existsSync(nojekyllPath)) {
  fs.writeFileSync(nojekyllPath, "", "utf8");
}

console.log(`[BUILD SUCCESS] Static portal compiled successfully!`);
console.log(`  - Root Portal: ${rootIndexPath} (${(compiledHtml.length / 1024).toFixed(1)} KB)`);
console.log(`  - Dashboard Bookmark Redirect: ${path.join(dashboardDir, "index.html")}`);
