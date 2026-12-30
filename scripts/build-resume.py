"""Compatibility entry point for the tagged resume builder.

Requires npm ci and Playwright Chromium (npx playwright install chromium).
Run: python3 scripts/build-resume.py or node scripts/build-resume.cjs
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH may select an installed Chromium.
"""
from pathlib import Path
import subprocess

subprocess.run(["node", str(Path(__file__).with_suffix(".cjs"))], check=True)
