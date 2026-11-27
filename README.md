# LibreLearn Community Courses

Welcome to the official zero-server community course directory for **[LibreLearn](https://github.com/Rubert662/LibreLearn)**!

Every course in `courses/` is pure JSON validated automatically by GitHub Actions and published to GitHub Pages:
- **Catalog Manifest:** https://rubert662.github.io/LibreLearn-Courses/index.json
- **Browse Online:** https://rubert662.github.io/LibreLearn-Courses/

---

## How Anyone Can Share a Course (No Coding Required!)

1. **Create or Export**: In LibreLearn (or using an AI agent + MCP), export your course as `my-topic.librelearn.json` and check its quality score in the **Inspector** tab.
2. **Upload via GitHub Web UI**:
   - Open `courses/` in this repo and click **Add file → Upload files**.
   - Drop your `.librelearn.json` file and click **Propose changes** to open a Pull Request.
3. **Auto-Verified & Published**:
   - Our GitHub Action automatically validates the JSON schema and anti-slop quality score (must pass with >= 75/100 and zero scripts).
   - Once merged, your course appears inside LibreLearn's **🌐 Community Hub** in seconds!

## Local Validation

```bash
node scripts/validate-and-build.mjs
```
