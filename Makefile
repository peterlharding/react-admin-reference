.PHONY: install dev check test build

install:
	npm install

# The app on APP_HOST:APP_PORT (.env), with the sample API unless API_URL is set.
dev:
	npm run dev

# Everything that must pass before a change is done.
check:
	bin/release check
	npm run typecheck
	npm run lint
	npm run unused
	npm run test
	npm run build

test:
	npm run test

build:
	npm run build
