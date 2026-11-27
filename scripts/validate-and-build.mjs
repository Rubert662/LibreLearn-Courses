#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const coursesDir = path.join(rootDir, 'courses');
const distDir = path.join(rootDir, 'dist');
const distCoursesDir = path.join(distDir, 'courses');

const ALLOWED_TOPICS = new Set(['languages', 'fitness', 'coding', 'cooking', 'music', 'science', 'life', 'art']);
const ALLOWED_MASCOTS = new Set(['reppy', 'pip', 'byte', 'cadence', 'sprout', 'nova']);
const ALLOWED_THEMES = new Set(['navy', 'blue', 'green', 'orange', 'rose', 'purple', 'teal']);
const ALLOWED_STEPS = new Set([
  'workout_checkin',
  'multiple_choice',
  'word_bank',
  'type_answer',
  'match_pairs',
  'fill_blank',
  'reorder',
  'flashcard_concept',
  'listening',
  'dialogue',
  'checklist_lab',
  'code_predict',
]);
const SLOP_RE = /\b(todo|tbd|lorem ipsum|placeholder|insert text|example text|option [a-d])\b/i;

function auditCourse(raw, fileName) {
  const course = raw && raw.course && (raw.format === 'librelearn-pack' || raw.format === 'openlearn-pack')
    ? raw.course
    : raw;

  const errors = [];
  const warnings = [];

  if (!course || typeof course !== 'object') {
    return { ok: false, errors: ['Root must be a JSON object'], warnings: [], score: 0 };
  }
  if (course.schemaVersion !== '1.0') errors.push('schemaVersion must be "1.0"');
  if (!course.id || !/^[a-z0-9-]+$/.test(course.id)) errors.push('Invalid id (lowercase alphanumeric & hyphens only)');
  if (!course.title || typeof course.title !== 'string') errors.push('Missing title');
  if (!ALLOWED_TOPICS.has(course.topic)) errors.push(`Invalid topic "${course.topic}"`);
  if (!ALLOWED_MASCOTS.has(course.mascot)) errors.push(`Invalid mascot "${course.mascot}"`);
  if (!ALLOWED_THEMES.has(course.theme)) errors.push(`Invalid theme "${course.theme}"`);
  if (!Array.isArray(course.units) || course.units.length === 0) errors.push('Course must have at least 1 unit');

  let nodeCount = 0;
  let stepCount = 0;
  let slopHits = 0;
  const nodeIds = new Set();

  for (const unit of course.units || []) {
    for (const node of unit.nodes || []) {
      nodeCount += 1;
      if (nodeIds.has(node.id)) errors.push(`Duplicate node id "${node.id}"`);
      nodeIds.add(node.id);
      const steps = Array.isArray(node.steps) ? node.steps : [];
      if (steps.length < 3) warnings.push(`Node "${node.title}" has fewer than 3 steps`);
      for (const step of steps) {
        stepCount += 1;
        if (!ALLOWED_STEPS.has(step.type)) errors.push(`Unknown step type "${step.type}" in "${node.id}"`);
        const textCheck = `${step.prompt || ''} ${step.title || ''} ${step.explanation || ''}`;
        if (SLOP_RE.test(textCheck)) {
          slopHits += 1;
          warnings.push(`Placeholder/slop text in "${node.id}/${step.id}"`);
        }
      }
    }
  }

  let score = 100 - errors.length * 25 - warnings.length * 4 - slopHits * 8;
  score = Math.max(0, Math.min(100, score));

  if (errors.length === 0 && score < 75) {
    errors.push(`Quality score ${score}/100 is below minimum community threshold (75/100)`);
  }

  return { ok: errors.length === 0, course, nodeCount, stepCount, errors, warnings, score, fileName };
}

if (!fs.existsSync(coursesDir)) {
  console.error('Missing courses/ directory');
  process.exit(1);
}

const files = fs
  .readdirSync(coursesDir)
  .filter((f) => f.endsWith('.librelearn.json') || f.endsWith('.openlearn.json'))
  .sort();

if (files.length === 0) {
  console.error('No course files found in courses/');
  process.exit(1);
}

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distCoursesDir, { recursive: true });

const manifest = [];
let failed = false;

for (const file of files) {
  const full = path.join(coursesDir, file);
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(full, 'utf8'));
  } catch (e) {
    console.error(`FAIL ${file}: invalid JSON (${e.message})`);
    failed = true;
    continue;
  }

  const res = auditCourse(parsed, file);
  if (!res.ok) {
    failed = true;
    console.error(`FAIL ${file}: ${res.errors.join('; ')}`);
    continue;
  }

  const c = res.course;
  console.log(`PASS ${file.padEnd(36)} score=${res.score}/100  nodes=${res.nodeCount}  steps=${res.stepCount}`);
  fs.copyFileSync(full, path.join(distCoursesDir, file));

  manifest.push({
    id: c.id,
    file,
    title: c.title,
    shortTitle: c.shortTitle || c.title,
    tagline: c.tagline,
    description: c.description,
    topic: c.topic,
    icon: c.icon,
    mascot: c.mascot,
    theme: c.theme,
    level: c.level || 'Beginner',
    estMinPerNode: c.estMinPerNode || 6,
    nodeCount: res.nodeCount,
    tags: c.tags || [c.topic],
    niche: Boolean(c.niche),
    author: c.author || 'Community',
    qualityScore: res.score,
  });
}

if (failed) {
  process.exit(1);
}

fs.writeFileSync(path.join(distDir, 'index.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>LibreLearn Community Courses</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; background: #f4f7fc; color: #1e293b; padding: 32px 18px; }
    .wrap { max-width: 920px; margin: 0 auto; }
    .hero { background: #1b3b6f; color: #fff; border-radius: 20px; padding: 24px 28px; margin-bottom: 22px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: 14px; }
    .card { background: #fff; border: 2px solid #e2e8f2; border-radius: 16px; padding: 18px; }
    .btn { display: inline-block; margin-top: 10px; background: #1b3b6f; color: #fff; text-decoration: none; padding: 8px 14px; border-radius: 10px; font-weight: 700; font-size: 13px; }
    .pill { display: inline-block; background: #e8f0fe; color: #1b3b6f; padding: 3px 9px; border-radius: 99px; font-size: 12px; font-weight: 700; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="hero">
      <h1 style="margin:0 0 8px;">LibreLearn Community Courses</h1>
      <p style="margin:0; opacity:0.9;">Verified pure-JSON courses ready for 1-click import inside LibreLearn.</p>
    </div>
    <div class="grid">
      ${manifest
        .map(
          (m) => `<div class="card">
        <div style="font-size:28px;">${m.icon}</div>
        <h3 style="margin:8px 0 4px;">${m.title}</h3>
        <p style="margin:0 0 10px; color:#5b6b84; font-size:14px;">${m.tagline}</p>
        <span class="pill">${m.nodeCount} nodes</span> <span class="pill">Score ${m.qualityScore}/100</span><br/>
        <a class="btn" href="courses/${m.file}" download>Download .librelearn.json</a>
      </div>`
        )
        .join('\n')}
    </div>
  </div>
</body>
</html>`;

fs.writeFileSync(path.join(distDir, 'index.html'), html, 'utf8');
console.log(`\nBuilt dist/index.json (${manifest.length} courses) and dist/index.html cleanly!`);
