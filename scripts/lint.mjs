import fs from "node:fs";
import path from "node:path";

const projectRoot = process.cwd();
const requiredPaths = [
  "apps/api/src/app.js",
  "apps/api/src/application/action-plan-service.js",
  "apps/api/src/application/bilan-decision-guide.js",
  "apps/api/src/application/demo-workspace-service.js",
  "apps/api/src/application/onboarding-service.js",
  "apps/api/src/server.js",
  "apps/api/src/application/bilan-service.js",
  "apps/api/src/application/bilan-runtime.js",
  "apps/api/src/application/simulation-service.js",
  "apps/api/src/http/admin.js",
  "apps/api/src/http/security.js",
  "apps/api/src/http/static.js",
  "apps/api/src/infrastructure/persistence/create-persistence.js",
  "apps/api/src/infrastructure/persistence/postgres/bilan-repository.js",
  "apps/api/src/infrastructure/persistence/postgres/create-postgres-persistence.js",
  "apps/api/src/infrastructure/persistence/postgres/helpers.js",
  "apps/api/src/infrastructure/persistence/postgres/household-repository.js",
  "apps/api/src/infrastructure/persistence/postgres/migrator.js",
  "apps/api/src/infrastructure/persistence/postgres/simulation-repository.js",
  "apps/api/src/infrastructure/sqlite/simulation-repository.js",
  "apps/web/index.html",
  "apps/web/main.js",
  "apps/web/api-client.js",
  "apps/web/presenters.js",
  "apps/web/styles.css",
  "config/scoring/score-models.js",
  "config/rules/recommendation-rules.js",
  "config/simulations/scenario-catalog.js",
  "packages/calculation-engine/src/base-bilan.js",
  "packages/action-plan-engine/src/action-plan.js",
  "packages/action-plan-engine/src/trajectory-comparison.js",
  "packages/action-plan-engine/src/index.js",
  "packages/domain/src/index.js",
  "packages/overview-engine/src/global-overview.js",
  "packages/overview-engine/src/index.js",
  "packages/scoring-engine/src/score-engine.js",
  "packages/simulation-engine/src/decision-guide.js",
  "packages/rules-engine/src/recommendation-engine.js",
  "packages/simulation-engine/src/simulation-engine.js",
  "packages/shared-kernel/src/errors.js",
  ".env.production.example",
  "db/0001_foundations.sql",
  "db/postgres/migrations/README.md",
  "db/postgres/migrations/001_mvp_runtime_schema.sql",
  "db/sqlite/migrations/001_milestone1_bootstrap.sql",
  "db/sqlite/migrations/002_bilan_engine_v1.sql",
  "db/sqlite/migrations/003_scoring_and_recommendations_v1.sql",
  "db/sqlite/migrations/004_simulations_v1.sql",
  "docs/adr/0001-milestone-1-bootstrap.md",
  "docs/adr/0002-persistence-adapter.md",
  "docs/deployment-railway.md",
  "docs/product/action-plan-v1.md",
  "docs/product/bilan-v1-slice.md",
  "docs/product/global-overview-v1.md",
  "docs/product/onboarding-wizard-v1.md",
  "docs/product/scoring-recommendations-v1.md",
  "docs/product/simulations-v1.md",
  "docs/product/simulation-ui-v1.md",
  "docs/product/trajectory-comparison-v1.md",
  "tests/integration/api.households.test.js",
  "tests/integration/web.shell.test.js",
  "tests/unit/recommendation-engine.test.js",
  "tests/unit/scoring-engine.test.js",
  "tests/unit/action-plan-engine.test.js",
  "tests/unit/bilan-runtime.test.js",
  "tests/unit/global-overview-engine.test.js",
  "tests/unit/simulation-engine.test.js",
  "tests/unit/web-presenters.test.js",
  "tests/unit/persistence-provider.test.js",
  "tests/unit/profile-domain.test.js",
  "railway.toml",
];

const failures = [];
const todoMarkerPattern = new RegExp("\\bTO" + "DO\\b");

for (const requiredPath of requiredPaths) {
  const absolutePath = path.join(projectRoot, requiredPath);

  if (!fs.existsSync(absolutePath)) {
    failures.push(`Missing required path: ${requiredPath}`);
  }
}

const migrationFiles = collectFiles(path.join(projectRoot, "db", "sqlite", "migrations")).filter((filePath) =>
  filePath.endsWith(".sql"),
);

if (migrationFiles.length === 0) {
  failures.push("At least one SQLite migration file is required.");
}

const sourceFiles = collectFiles(projectRoot).filter(
  (filePath) => filePath.endsWith(".js") || filePath.endsWith(".mjs"),
);

for (const filePath of sourceFiles) {
  const relativePath = path.relative(projectRoot, filePath);
  const content = fs.readFileSync(filePath, "utf8");

  if (todoMarkerPattern.test(content)) {
    failures.push(`Remove pending task marker from ${relativePath}`);
  }
}

const packageJson = JSON.parse(fs.readFileSync(path.join(projectRoot, "package.json"), "utf8"));
const requiredScripts = ["start", "start:api", "migrate", "lint", "test", "check"];

for (const scriptName of requiredScripts) {
  if (!packageJson.scripts?.[scriptName]) {
    failures.push(`Missing npm script '${scriptName}' in package.json`);
  }
}

if (failures.length > 0) {
  for (const failure of failures) {
    console.error(failure);
  }

  process.exit(1);
}

console.log(
  `Repository checks passed on ${sourceFiles.length} source files and ${migrationFiles.length} migration file(s).`,
);

function collectFiles(directory) {
  if (!fs.existsSync(directory)) {
    return [];
  }

  const entries = fs.readdirSync(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name === "coverage" || entry.name === "data") {
      continue;
    }

    const fullPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      files.push(...collectFiles(fullPath));
      continue;
    }

    files.push(fullPath);
  }

  return files;
}
