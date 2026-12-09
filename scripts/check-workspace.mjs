import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = new Set(process.argv.slice(2));
const isWindows = process.platform === 'win32';
const pnpmCmd = isWindows ? 'pnpm.cmd' : 'pnpm';

const runFixSync = args.has('--fix-sync');
const runSync = runFixSync || args.has('--sync') || args.size === 0;
const runLint = args.has('--lint');
const runBuild = args.has('--build');
const runSubmodules = args.has('--submodules');

const JS_REPOS = ['bookaria-backend', 'bookaria-studio', 'bookaria-viewer'];
const failures = [];

function run(command, commandArgs, cwd = root, capture = false) {
    return spawnSync(command, commandArgs, {
        cwd,
        encoding: 'utf8',
        stdio: capture ? 'pipe' : 'inherit',
        shell: isWindows && command.endsWith('.cmd'),
    });
}

function step(label, fn) {
    process.stdout.write(`\n▸ ${label}\n`);
    try {
        fn();
        console.log(`  ✓ ${label}`);
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`  ✗ ${label}: ${message}`);
        failures.push({ label, message });
    }
}

function runPnpm(repo, scriptArgs, hint) {
    const repoDir = path.join(root, repo);
    if (!existsSync(path.join(repoDir, 'node_modules'))) {
        throw new Error(`Chưa cài dependencies trong ${repo}. Chạy: pnpm --dir ${repo} install`);
    }
    const result = run(pnpmCmd, scriptArgs, repoDir, true);
    if (result.status !== 0) {
        const details = [result.stdout, result.stderr].filter(Boolean).join('\n').trim();
        throw new Error(
            [details || `Lệnh pnpm ${scriptArgs.join(' ')} thất bại.`, hint]
                .filter(Boolean)
                .join('\n  → '),
        );
    }
}

function checkOpenApiDrift() {
    const backendDir = path.join(root, 'bookaria-backend');
    if (!existsSync(path.join(backendDir, 'node_modules'))) {
        throw new Error('Chưa cài dependencies trong bookaria-backend.');
    }
    const script = `
        import { readFileSync } from 'node:fs';
        import { buildOpenApi } from './src/schema/openapi';
        const expected = JSON.stringify(JSON.parse(JSON.stringify(buildOpenApi())));
        const actual = JSON.stringify(JSON.parse(readFileSync('postman/specs/bookaria-api.openapi.json', 'utf8')));
        if (expected !== actual) {
            console.error('OpenAPI spec lệch với src/schema/openapi.ts');
            process.exit(1);
        }
    `;
    const result = run(pnpmCmd, ['exec', 'tsx', '-e', script], backendDir, true);
    if (result.status !== 0) {
        const details = [result.stderr, result.stdout].filter(Boolean).join('\n').trim();
        throw new Error(
            `${details || 'OpenAPI spec bị lệch.'}\n  → Chạy: pnpm run sync (hoặc pnpm --dir bookaria-backend run contract:sync)`,
        );
    }
}

function checkSharedSceneParity() {
    const studioDir = path.join(root, 'bookaria-studio/src/shared/scene');
    const viewerDir = path.join(root, 'bookaria-viewer/src/shared/scene');
    const studioFiles = new Set(readdirSync(studioDir).filter((f) => f.endsWith('.ts')));
    const viewerFiles = new Set(readdirSync(viewerDir).filter((f) => f.endsWith('.ts')));
    const shared = [...studioFiles].filter((f) => viewerFiles.has(f)).sort();
    const drifted = [];
    for (const file of shared) {
        const a = readFileSync(path.join(studioDir, file), 'utf8').replace(/\r\n/g, '\n');
        const b = readFileSync(path.join(viewerDir, file), 'utf8').replace(/\r\n/g, '\n');
        if (a !== b) drifted.push(file);
    }
    const studioLoading = readFileSync(
        path.join(root, 'bookaria-studio/src/shared/ui/loading-completion.ts'),
        'utf8',
    ).replace(/\r\n/g, '\n');
    const viewerLoading = readFileSync(
        path.join(root, 'bookaria-viewer/src/loading-completion.ts'),
        'utf8',
    ).replace(/\r\n/g, '\n');
    if (studioLoading !== viewerLoading) drifted.push('loading-completion.ts');
    if (drifted.length > 0) {
        throw new Error(
            `Tệp dùng chung bị lệch giữa Studio và Viewer: ${drifted.join(', ')}`,
        );
    }
}

function checkPinnedDependencyVersions() {
    const readPkg = (repo) =>
        JSON.parse(readFileSync(path.join(root, repo, 'package.json'), 'utf8'));
    const pkgs = Object.fromEntries(JS_REPOS.map((repo) => [repo, readPkg(repo)]));
    for (const dep of ['zod', 'three']) {
        const versions = new Map();
        for (const repo of JS_REPOS) {
            const v = pkgs[repo].dependencies?.[dep] ?? pkgs[repo].devDependencies?.[dep];
            if (v) versions.set(repo, v);
        }
        const unique = new Set(versions.values());
        if (unique.size > 1) {
            const summary = [...versions.entries()].map(([r, v]) => `${r}=${v}`).join(', ');
            throw new Error(`Phiên bản ${dep} không đồng nhất giữa các repo: ${summary}`);
        }
    }
}

function checkSubmodulesState() {
    const issues = [];
    for (const repo of JS_REPOS) {
        const repoDir = path.join(root, repo);
        const dirty = run('git', ['status', '--porcelain', '--untracked-files=no'], repoDir, true);
        if (dirty.status === 0 && dirty.stdout.trim()) {
            const files = dirty.stdout
                .trim()
                .split(/\r?\n/)
                .map((line) => line.trim())
                .join(', ');
            issues.push(`${repo} đang có thay đổi tracked chưa commit (${files})`);
        }
        const head = run('git', ['rev-parse', 'HEAD'], repoDir, true);
        const pointer = run('git', ['rev-parse', `HEAD:${repo}`], root, true);
        if (
            head.status === 0 &&
            pointer.status === 0 &&
            head.stdout.trim() !== pointer.stdout.trim()
        ) {
            issues.push(
                `${repo} có commit mới (${head.stdout.trim().slice(0, 7)}) chưa cập nhật vào repo cha (${pointer.stdout.trim().slice(0, 7)})`,
            );
        }
    }
    if (issues.length > 0) {
        throw new Error(issues.join('; '));
    }
}

if (runFixSync) {
    console.log('=== Đồng bộ tự động contract, OpenAPI và preview runtime ===');
    for (const [repo, script] of [
        ['bookaria-backend', 'contract:sync'],
        ['bookaria-studio', 'contract:sync'],
        ['bookaria-viewer', 'contract:sync'],
        ['bookaria-studio', 'preview:sync'],
    ]) {
        step(`Đồng bộ ${repo} (${script})`, () => runPnpm(repo, ['run', script]));
    }
}

if (runSync) {
    console.log('=== Kiểm tra đồng bộ liên repo (Contract, OpenAPI, Runtime, Vendor) ===');
    step('Backend OpenAPI spec khớp src/schema', checkOpenApiDrift);
    step('Studio contract khớp Backend', () => {
        runPnpm('bookaria-studio', ['run', 'contract:check'], 'Chạy: pnpm run sync');
        runPnpm('bookaria-studio', ['run', 'contract:verify'], 'Chạy: pnpm run sync');
    });
    step('Viewer contract khớp Backend', () => {
        runPnpm('bookaria-viewer', ['run', 'contract:check'], 'Chạy: pnpm run sync');
        runPnpm('bookaria-viewer', ['run', 'contract:verify'], 'Chạy: pnpm run sync');
    });
    step('Studio ↔ Viewer preview runtime đồng bộ', () => {
        runPnpm('bookaria-studio', ['run', 'preview:check'], 'Chạy: pnpm run sync');
    });
    step('Studio ↔ Viewer src/shared/scene/ đồng bộ', checkSharedSceneParity);
    step('Viewer vendor hashes (MindAR & Draco)', () => {
        runPnpm('bookaria-viewer', ['run', 'vendor:verify']);
    });
    step('Phiên bản zod & three đồng nhất giữa các repo', checkPinnedDependencyVersions);
}

if (runLint) {
    console.log('\n=== Kiểm tra lint & typecheck toàn workspace ===');
    step('Backend Biome + Typecheck', () => {
        runPnpm('bookaria-backend', ['exec', 'biome', 'check', 'src/', 'postman/specs/']);
        runPnpm('bookaria-backend', ['run', 'typecheck']);
    });
    step('Studio Biome + Typecheck', () => {
        runPnpm('bookaria-studio', ['run', 'check']);
    });
    step('Viewer Vendor + Biome + Typecheck', () => {
        runPnpm('bookaria-viewer', ['run', 'check']);
    });
}

if (runBuild) {
    console.log('\n=== Kiểm tra build toàn workspace ===');
    for (const repo of JS_REPOS) {
        step(`Build ${repo}`, () => runPnpm(repo, ['run', 'build']));
    }
}

if (runSubmodules) {
    console.log('\n=== Kiểm tra trạng thái submodule ===');
    step('Submodule sạch và khớp con trỏ repo cha', checkSubmodulesState);
}

if (failures.length > 0) {
    console.error(`\n✖ Có ${failures.length} mục kiểm tra không đạt.`);
    process.exit(1);
}

console.log('\n✓ Tất cả kiểm tra liên repo đều đạt.');
