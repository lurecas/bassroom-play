# Keep the practice commands usable without npm or node_modules.
.PHONY: help doctor start setup lint test coverage test-browser check require-node

help:
	@printf '%s\n' \
	  'Bassroom' \
	  '  make doctor        Check this computer and show any missing tools' \
	  '  make start         Serve locally on port 4531 (override with PORT=4532)' \
	  '' \
	  'Development' \
	  '  make test          Run the Node.js tests, no install needed' \
	  '  make setup         Install locked development dependencies with npm ci' \
	  '  make lint          Check JavaScript for likely mistakes' \
	  '  make coverage      Test music, scoring and storage against coverage limits' \
	  '  make test-browser  Run independent browser tests in Chrome' \
	  '  make check         Run the same checks as GitHub Actions'

require-node:
	@command -v node >/dev/null 2>&1 || { \
	  echo 'Install Node.js LTS from https://nodejs.org/en/download and reopen your terminal.' >&2; exit 1; \
	}

doctor: require-node
	@node scripts/doctor.cjs

start: require-node
	@node server.cjs

setup: require-node
	@command -v npm >/dev/null 2>&1 || { echo 'Install npm with Node.js LTS to set up browser tests.' >&2; exit 1; }
	npm ci --include=dev --ignore-scripts --no-audit --no-fund

test: require-node
	node --test tests/*.test.cjs

lint: require-node
	npm run lint

coverage: require-node
	npm run coverage

test-browser: require-node
	npm run test:browser

check: require-node
	npm run check
