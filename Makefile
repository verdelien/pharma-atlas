# Pharma Atlas: rebuild and check everything. Needs python3 (stdlib only) and node >= 18.
# Run `make` before every commit; `make check-urls` needs network and takes a few minutes.

.PHONY: all build check check-urls audit todo serve

all: build check audit

build:            ## research/data -> pipeline.js, research/prod -> prodfix.js, research/lineage.json -> both pages
	python3 research/build.py
	python3 research/build_prod.py
	python3 research/build_lineage.py

check:            ## schema check of research/data/*.json (no network)
	python3 research/check.py --offline > /dev/null

check-urls:       ## schema + every source URL (network)
	python3 research/check.py

audit:            ## page stats and en/zh parity (exit 1 if index.html and zh.html differ)
	node research/page_audit.js

todo:             ## write the next product to-do list
	node research/page_audit.js --todo research/todo_products3.json

serve:            ## local preview at http://localhost:8000
	python3 -m http.server 8000
