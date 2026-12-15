#!/usr/bin/env bash

# Exit immediately if any command exits with a non-zero status.
set -e

# ------------------------------------------------------------------------------
# Configuration & defaults
# ------------------------------------------------------------------------------
# ENV_FILE: Optional mounted .env file used as a fallback for variables not
#           already provided via container environment (e.g. YAML environment:).
# NEXT_DIST_DIR: Compiled Next.js output directory where build-time placeholders
#                (_KEY_) are replaced with runtime values.
# TEMPLATE_ENV_FILE: Manifest of build-time template keys. The Dockerfile moves
#                    .docker/.env.template to /app/.env during build, so check
#                    /app/.env first and fall back to .docker/.env.template.
ENV_FILE="${ENV_FILE:-/config/.env}"
NEXT_DIST_DIR="${NEXT_DIST_DIR:-/app/dist}"
TEMPLATE_ENV_FILE="${TEMPLATE_ENV_FILE:-/app/.env}"
if [ ! -f "${TEMPLATE_ENV_FILE}" ] && [ -f "/app/.docker/.env.template" ]; then
    TEMPLATE_ENV_FILE="/app/.docker/.env.template"
fi

# Environment variables that must be non-empty before starting the frontend.
MANDATORY_ENV_VARS=(
    NEXT_PUBLIC_BACKEND_BASE_URL
)

# ------------------------------------------------------------------------------
# String helpers
# ------------------------------------------------------------------------------
# Remove a matching pair of leading and trailing single- or double quotes.
strip_quotes () {
    local value="$1"

    if [[ "${value}" == \'*\' ]]; then
        value="${value#\'}"
        value="${value%\'}"
    elif [[ "${value}" == \"*\" ]]; then
        value="${value#\"}"
        value="${value%\"}"
    fi

    printf '%s' "${value}"
}

# Prepare a value for safe use as the replacement string in sed (s/old/new/g).
sedify () {
    local value
    value="$(strip_quotes "$1")"

    # Escape backslashes first, then forward slashes (our delimiter) and '&'
    # (which sed would otherwise expand to the matched placeholder).
    value="${value//\\/\\\\}"
    value="${value//\//\\/}"
    value="${value//&/\\&}"

    printf '%s' "${value}"
}

# ------------------------------------------------------------------------------
# Environment loading & validation
# ------------------------------------------------------------------------------
# Load KEY=VALUE pairs from ENV_FILE if it exists.
# Precedence: container environment: variables always win over ENV_FILE.
load_env_file () {
    if [ ! -f "${ENV_FILE}" ]; then
        return 0
    fi

    # Read line-by-line without stripping backslashes; handle final lines that
    # do not end with a newline.
    while IFS= read -r LINE || [ -n "${LINE}" ]; do
        # Strip trailing CR (for Windows CRLF files) and leading whitespace.
        LINE="${LINE%$'\r'}"
        LINE="${LINE#"${LINE%%[![:space:]]*}"}"

        # Skip blank lines and comment lines.
        if [ -z "${LINE}" ] || [[ "${LINE}" == \#* ]]; then
            continue
        fi

        # Support optional leading "export " syntax.
        LINE="${LINE#export }"

        # Ignore malformed lines that do not contain '='.
        if [[ "${LINE}" != *=* ]]; then
            continue
        fi

        # Split on the first '=' so values containing '=' (e.g. base64/URLs)
        # remain intact, and trim any trailing whitespace from the key name.
        KEY="${LINE%%=*}"
        KEY="${KEY%"${KEY##*[![:space:]]}"}"
        VALUE="$(strip_quotes "${LINE#*=}")"

        # Export only if not already set in the container environment (even if
        # explicitly set to an empty string), so YAML environment: wins.
        if [[ ! -v "${KEY}" ]]; then
            export "${KEY}=${VALUE}"
        fi
    done < "${ENV_FILE}"
}

# Verify that all mandatory variables have non-empty values after merging
# container environment: variables and ENV_FILE.
check_env () {
    for v in "${MANDATORY_ENV_VARS[@]}"; do
        if [ -z "${!v}" ]; then
            echo "Missing mandatory environment variable '${v}' in container environment or ${ENV_FILE}; aborting." >&2
            return 1
        fi
    done
}

# ------------------------------------------------------------------------------
# Next.js runtime placeholder substitution
# ------------------------------------------------------------------------------
# Replace build-time _KEY_ placeholders in NEXT_DIST_DIR with the resolved
# runtime values from the merged environment.
# Largely inspired by https://www.abgeo.dev/blog/dynamic-environment-variables-dockerized-nextjs/
replace_template_env_vars () {
    if [ ! -f "${TEMPLATE_ENV_FILE}" ]; then
        echo "Missing template environment file at ${TEMPLATE_ENV_FILE}, aborting." >&2
        return 1
    fi

    while IFS= read -r LINE || [ -n "${LINE}" ]; do
        # Normalize line endings and skip comments, blank lines, or non-pairs.
        LINE="${LINE%$'\r'}"
        LINE="${LINE#"${LINE%%[![:space:]]*}"}"

        if [ -z "${LINE}" ] || [[ "${LINE}" == \#* ]] || [[ "${LINE}" != *=* ]]; then
            continue
        fi

        # Extract the template variable name.
        KEY="${LINE%%=*}"
        KEY="${KEY%"${KEY##*[![:space:]]}"}"

        # Export an empty string for unset optional keys so Next.js does not
        # fall back to the literal _KEY_ placeholder in /app/.env at runtime,
        # and so optional service checks treat them as disabled.
        if [[ ! -v "${KEY}" ]]; then
            export "${KEY}="
        fi

        # Escape the resolved value and substitute _KEY_ across the built files.
        VALUE="$(sedify "${!KEY}")"

        echo "find ${NEXT_DIST_DIR} -type f -exec sed -i \"s/_${KEY}_/${VALUE}/g\" {} +"
        find "${NEXT_DIST_DIR}" -type f -exec sed -i "s/_${KEY}_/${VALUE}/g" {} +
    done < "${TEMPLATE_ENV_FILE}"
}

# ------------------------------------------------------------------------------
# Startup sequence
# ------------------------------------------------------------------------------
load_env_file
check_env
replace_template_env_vars

# Hand off PID 1 to the Next.js server.
exec npm start