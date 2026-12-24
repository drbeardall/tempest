#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [[ "${SITES_ENV_READY:-}" != "1" ]]; then
  exec "${script_dir}/sites-env.sh" -- "$0" "$@"
fi

# Portable prerequisites: the supported Node/npm toolchain, Bash and curl.
# The Node runner provides process deadlines and a cooperative project lock.
for dependency in node npm curl; do
  command -v "${dependency}" >/dev/null || {
    echo "install-ci.sh requires ${dependency}." >&2
    exit 69
  }
done

runtime_root="${SITES_RUNTIME_ROOT:-${SITES_PROJECT_ROOT}/.sites-runtime}"
expected_cache="$(node -p 'require("node:path").resolve(process.argv[1])' "${runtime_root}/npm-cache")"

if [[ "${SITES_INSTALL_LOCKED:-}" != "1" ]]; then
  export SITES_INSTALL_LOCKED=1
  exec node "${script_dir}/build-runner.mjs" \
    --timeout "${SITES_INSTALL_TIMEOUT:-8m}" \
    --kill-after "${SITES_INSTALL_KILL_AFTER:-15s}" \
    --lock "${runtime_root}/install.helper.lock" \
    -- bash "$0" "$@"
fi

echo "[sites] validating writable install cache"
actual_cache="$(npm config get cache)"
if [[ "${actual_cache}" != "${expected_cache}" ]]; then
  echo "Expected npm cache ${expected_cache}, got ${actual_cache}." >&2
  exit 78
fi
mkdir -p "${expected_cache}"
touch "${expected_cache}/.sites-write-test"
rm -f "${expected_cache}/.sites-write-test"
echo "[sites] environment passed; the user's HOME is unchanged"

# Helper invocations share the portable lock above. An npm ci launched manually
# outside this helper is not discoverable portably; do not run installs in parallel.
lockfile_sha256="$(node --input-type=module - "${SITES_PROJECT_ROOT}/package-lock.json" <<'NODE'
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
console.log(createHash("sha256").update(await readFile(process.argv[2])).digest("hex"));
NODE
)"
use_seeded_cache=0
seed_cache="${SITES_NPM_CACHE_SEED:-}"
if [[ -n "${seed_cache}" && -d "${seed_cache}" ]]; then
  seed_lockfile_sha256="$(cat "${seed_cache}/.sites-lockfile-sha256" 2>/dev/null || true)"
  if [[ "${seed_lockfile_sha256}" == "${lockfile_sha256}" ]]; then
    echo "[sites] restoring image-seeded npm cache"
    node --input-type=module - "${seed_cache}" "${expected_cache}" <<'NODE'
import { cp } from "node:fs/promises";
await cp(process.argv[2], process.argv[3], { recursive: true, force: true });
NODE
    use_seeded_cache=1
    echo "[sites] image cache seed matched; registry fallback remains available"
  else
    echo "[sites] image cache seed does not match this lockfile; using the network path"
  fi
fi

locked_vinext_output="$({ node --input-type=module - "${SITES_PROJECT_ROOT}/package-lock.json" <<'NODE'
import { readFile } from "node:fs/promises";

const lock = JSON.parse(await readFile(process.argv[2], "utf8"));
const vinext = lock.packages?.["node_modules/vinext"];
if (!vinext?.resolved || !vinext?.integrity) {
  throw new Error("package-lock.json does not contain a resolved, integrity-pinned vinext tarball");
}
console.log(vinext.resolved);
console.log(vinext.integrity);
NODE
} 2>/dev/null)" || {
  echo "Could not read the integrity-pinned vinext tarball from package-lock.json." >&2
  exit 65
}
if [[ "${locked_vinext_output}" != *$'\n'* ]]; then
  echo "Expected exactly one Vinext URL and integrity value from package-lock.json." >&2
  exit 65
fi
locked_tarball="${locked_vinext_output%%$'\n'*}"
locked_integrity="${locked_vinext_output#*$'\n'}"
if [[ -z "${locked_tarball}" || -z "${locked_integrity}" || "${locked_integrity}" == *$'\n'* ]]; then
  echo "Invalid locked Vinext URL/integrity output." >&2
  exit 65
fi

if [[ "${use_seeded_cache}" == "0" ]]; then
  registry="$(npm config get registry)"
  preflight_url="$({ node --input-type=module - "${locked_tarball}" "${registry}" <<'NODE'
const locked = new URL(process.argv[2]);
const registry = new URL(process.argv[3]);
if (locked.hostname === "registry.npmjs.org") {
  locked.protocol = registry.protocol;
  locked.host = registry.host;
  locked.pathname = `${registry.pathname.replace(/\/$/, "")}${locked.pathname}`;
}
process.stdout.write(locked.href);
NODE
} 2>/dev/null)" || {
  echo "Could not construct the locked-tarball preflight URL." >&2
  exit 65
  }

  preflight_dir="${runtime_root}/preflight"
  preflight_tarball="${preflight_dir}/vinext.tgz"
  mkdir -p "${preflight_dir}"

  echo "[sites] downloading the complete locked vinext tarball"
  curl \
    --fail \
    --location \
    --silent \
    --show-error \
    --retry 0 \
    --connect-timeout 15 \
    --max-time 120 \
    --output "${preflight_tarball}" \
    "${preflight_url}"

  echo "[sites] verifying locked vinext tarball integrity"
  node --input-type=module - "${preflight_tarball}" "${locked_integrity}" <<'NODE'
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const [algorithm, expected] = process.argv[3].split("-", 2);
if (!algorithm || !expected) {
  throw new Error(`unsupported integrity value: ${process.argv[3]}`);
}
const actual = createHash(algorithm)
  .update(await readFile(process.argv[2]))
  .digest("base64");
if (actual !== expected) {
  throw new Error(`vinext tarball integrity mismatch for ${algorithm}`);
}
NODE
  echo "[sites] network and integrity preflight passed"
fi

echo "[sites] running npm ci inside the bounded, project-locked helper"
export NPM_CONFIG_MAXSOCKETS=1
export NPM_CONFIG_FETCH_RETRIES=0
export NPM_CONFIG_FETCH_TIMEOUT=30000
npm_ci_args=(ci --cache "${expected_cache}")
if [[ "${use_seeded_cache}" == "1" ]]; then
  npm_ci_args+=(--prefer-offline)
fi
npm "${npm_ci_args[@]}"

vinext="${SITES_PROJECT_ROOT}/node_modules/.bin/vinext"
if [[ ! -x "${vinext}" ]]; then
  echo "npm ci exited successfully but node_modules/.bin/vinext is unavailable." >&2
  exit 69
fi

node --input-type=module - "${SITES_PROJECT_ROOT}/node_modules/.sites-install.json" "${lockfile_sha256}" <<'NODE'
import { writeFile } from "node:fs/promises";

await writeFile(
  process.argv[2],
  `${JSON.stringify({
    lockfile_sha256: process.argv[3],
    node: process.version,
    platform: `${process.platform}-${process.arch}`,
  }, null, 2)}\n`,
);
NODE
echo "[sites] npm ci passed and vinext is available"
