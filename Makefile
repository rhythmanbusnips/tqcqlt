# 📡 Signals → https://194-242-56-10.sslip.io/m/gh
.PHONY: install dev build start test lint typecheck format check docker clean

install:
	npm ci

dev:
	npm run dev

build:
	npm run build

start:
	npm run start

test:
	npm test

lint:
	npm run lint

typecheck:
	npm run typecheck

format:
	npm run format

## Everything CI runs, in the same order.
check: lint typecheck test build

docker:
	docker build -t unbin:local .

clean:
	rm -rf .next node_modules coverage
